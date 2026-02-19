#!/usr/bin/env tsx

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { join, dirname, basename } from 'path'

// ============================================================================
// TYPES
// ============================================================================

interface Changeset {
  commit: string
  date: string
  message: string
  author?: string
  files: string[]
  impact_score: number
  additions?: number
  deletions?: number
}

interface ChangesetInput {
  repo_path: string
  has_changes: boolean
  summary: {
    commits_count: number
    files_changed: number
    additions: number
    deletions: number
  }
  changesets: Changeset[]
  generated_at: string
}

interface FeatureConfig {
  name: string
  keywords: string[]
  paths: string[]
  tasks: string[]
  monday_item_id: string | null
}

interface FeatureMap {
  features: Record<string, FeatureConfig>
}

interface MatchResult {
  featureId: string
  confidence: number
  matchedBy: 'keyword' | 'path' | 'both'
}

interface FeatureAffected {
  feature_id: string
  feature_name: string
  status: 'not_started' | 'in_progress' | 'completed' | 'blocked'
  progress_delta: number
  evidence: {
    commits: number
    files_changed: number
    key_commits: string[]
  }
  tasks?: {
    task_id: string
    estimated_completion: number
    last_activity?: string
  }[]
}

interface UnmatchedChange {
  commit: string
  reason: string
  suggestion?: string
}

interface AnalysisOutput {
  repo: string
  analysis_date: string
  features_affected: FeatureAffected[]
  unmatched_changes: UnmatchedChange[]
}

// ============================================================================
// INTERPRETER CLASS
// ============================================================================

class Interpreter {
  private changesetInput: ChangesetInput
  private featureMap: FeatureMap
  private outputDir: string

  constructor(changesetPath: string, featureMapPath: string) {
    // Cargar changeset
    if (!existsSync(changesetPath)) {
      throw new Error(`Changeset no encontrado: ${changesetPath}`)
    }
    this.changesetInput = JSON.parse(readFileSync(changesetPath, 'utf-8'))

    // Cargar feature map
    if (!existsSync(featureMapPath)) {
      throw new Error(`Feature map no encontrado: ${featureMapPath}`)
    }
    this.featureMap = JSON.parse(readFileSync(featureMapPath, 'utf-8'))

    // Output dir es el mismo donde está el changeset
    this.outputDir = dirname(changesetPath)
  }

  /**
   * Extrae el tipo y scope de un commit convencional
   * Ejemplo: "feat(auth): add login" -> { type: "feat", scope: "auth" }
   */
  private parseConventionalCommit(message: string): { type: string | null; scope: string | null } {
    const match = message.match(/^(\w+)(?:\(([^)]+)\))?:/)
    if (match) {
      return {
        type: match[1],
        scope: match[2] || null,
      }
    }
    return { type: null, scope: null }
  }

  /**
   * Busca matches de un commit con todas las features
   * Retorna array de matches ordenados por confianza
   */
  private matchCommitToFeatures(changeset: Changeset): MatchResult[] {
    const results: MatchResult[] = []
    const messageLower = changeset.message.toLowerCase()
    const { scope } = this.parseConventionalCommit(changeset.message)

    for (const [featureId, feature] of Object.entries(this.featureMap.features)) {
      let keywordMatch = false
      let pathMatch = false

      // 1. Match por keywords en mensaje
      for (const keyword of feature.keywords) {
        if (messageLower.includes(keyword.toLowerCase())) {
          keywordMatch = true
          break
        }
      }

      // 1b. Match por scope de conventional commit
      if (scope && feature.keywords.some((k) => k.toLowerCase() === scope.toLowerCase())) {
        keywordMatch = true
      }

      // 2. Match por paths en archivos
      for (const file of changeset.files) {
        for (const path of feature.paths) {
          // Normalizar paths (sin trailing slash para comparación flexible)
          const normalizedPath = path.replace(/\/$/, '')
          if (file.startsWith(normalizedPath) || file.includes(`/${normalizedPath}/`)) {
            pathMatch = true
            break
          }
        }
        if (pathMatch) break
      }

      // Calcular confianza y registrar match
      if (keywordMatch || pathMatch) {
        let confidence: number
        let matchedBy: 'keyword' | 'path' | 'both'

        if (keywordMatch && pathMatch) {
          confidence = 0.95
          matchedBy = 'both'
        } else if (pathMatch) {
          confidence = 0.85 // Path es más confiable
          matchedBy = 'path'
        } else {
          confidence = 0.65 // Solo keyword es menos confiable
          matchedBy = 'keyword'
        }

        results.push({ featureId, confidence, matchedBy })
      }
    }

    // Ordenar por confianza descendente
    return results.sort((a, b) => b.confidence - a.confidence)
  }

  /**
   * Genera sugerencia para cambios no mapeados
   */
  private generateSuggestion(changeset: Changeset): string {
    const { type } = this.parseConventionalCommit(changeset.message)
    const message = changeset.message.toLowerCase()

    // Detectar patrones comunes
    if (type === 'fix' || message.includes('fix') || message.includes('bug')) {
      return 'Possible bug fix - consider adding to tech-debt feature'
    }
    if (type === 'refactor' || message.includes('refactor')) {
      return 'Refactoring work - consider tracking as tech-debt'
    }
    if (type === 'chore' || message.includes('config') || message.includes('update dep')) {
      return 'Infrastructure/config change - may not need feature tracking'
    }
    if (type === 'docs' || message.includes('readme') || message.includes('documentation')) {
      return 'Documentation update - may not need feature tracking'
    }
    if (type === 'test' || message.includes('test')) {
      return 'Test changes - associate with related feature if applicable'
    }

    // Analizar archivos para sugerir
    const files = changeset.files
    if (files.some((f) => f.includes('component') || f.includes('ui/'))) {
      return 'UI changes detected - consider creating a UI feature'
    }
    if (files.some((f) => f.includes('api/') || f.includes('service'))) {
      return 'API/service changes - may be part of a backend feature'
    }

    return 'Consider mapping to existing feature or creating a new one'
  }

  /**
   * Calcula el progress_delta basado en commits de una feature
   * Heurística: impacto normalizado sobre máximo teórico
   */
  private calculateProgressDelta(commits: Changeset[]): number {
    if (commits.length === 0) return 0

    // Sumar impact scores
    const totalImpact = commits.reduce((sum, c) => sum + c.impact_score, 0)

    // Normalizar:
    // - 1 commit con score 10 = 0.1 delta
    // - 10 commits con score promedio 5 = 0.5 delta
    // Fórmula: totalImpact / 100, capped a 1.0
    const delta = Math.min(totalImpact / 100, 1.0)

    // Redondear a 2 decimales
    return Math.round(delta * 100) / 100
  }

  /**
   * Calcula estimated_completion para una tarea
   * Heurística simple basada en actividad
   */
  private calculateTaskCompletion(
    taskId: string,
    featureCommits: Changeset[],
    totalTasks: number
  ): { estimated_completion: number; last_activity?: string } {
    // Si hay commits, asumimos que está en progreso
    // Distribuir progreso entre tasks de la feature
    if (featureCommits.length === 0) {
      return { estimated_completion: 0 }
    }

    // Calcular progreso base por feature (usando progress_delta)
    const progressDelta = this.calculateProgressDelta(featureCommits)

    // Distribuir entre tasks (simplificación: igual para todas)
    // En realidad podrías tener heurísticas más sofisticadas
    const baseCompletion = Math.min(progressDelta / totalTasks + 0.1, 0.9)

    // Encontrar última actividad
    const sortedCommits = [...featureCommits].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    )

    return {
      estimated_completion: Math.round(baseCompletion * 100) / 100,
      last_activity: sortedCommits[0]?.date,
    }
  }

  /**
   * Determina el status de una feature basado en su progreso
   */
  private determineStatus(
    progressDelta: number,
    commits: number
  ): 'not_started' | 'in_progress' | 'completed' | 'blocked' {
    if (commits === 0) return 'not_started'
    if (progressDelta >= 0.9) return 'completed'
    return 'in_progress'
  }

  /**
   * Ejecuta el análisis completo
   */
  public analyze(): AnalysisOutput {
    console.log(`🔍 Analizando changeset de: ${this.changesetInput.repo_path}`)

    if (!this.changesetInput.has_changes) {
      console.log('✅ No hay cambios para analizar')
      return {
        repo: this.extractRepoName(),
        analysis_date: new Date().toISOString(),
        features_affected: [],
        unmatched_changes: [],
      }
    }

    // Estructuras para acumular resultados
    const featureCommits = new Map<string, Changeset[]>()
    const featureFiles = new Map<string, Set<string>>()
    const unmatchedChanges: UnmatchedChange[] = []

    // Inicializar maps para cada feature
    for (const featureId of Object.keys(this.featureMap.features)) {
      featureCommits.set(featureId, [])
      featureFiles.set(featureId, new Set())
    }

    // Procesar cada changeset
    console.log(`📊 Procesando ${this.changesetInput.changesets.length} commits...`)

    for (const changeset of this.changesetInput.changesets) {
      const matches = this.matchCommitToFeatures(changeset)

      if (matches.length === 0) {
        // Commit no mapeado
        unmatchedChanges.push({
          commit: changeset.commit.substring(0, 7),
          reason: 'No matching feature found',
          suggestion: this.generateSuggestion(changeset),
        })
        continue
      }

      // Registrar commit en las features que matchean (pueden ser varias)
      // Solo usamos matches con confianza >= 0.6
      const validMatches = matches.filter((m) => m.confidence >= 0.6)

      if (validMatches.length === 0) {
        unmatchedChanges.push({
          commit: changeset.commit.substring(0, 7),
          reason: 'Low confidence matches only',
          suggestion: this.generateSuggestion(changeset),
        })
        continue
      }

      for (const match of validMatches) {
        featureCommits.get(match.featureId)!.push(changeset)
        for (const file of changeset.files) {
          featureFiles.get(match.featureId)!.add(file)
        }
      }
    }

    // Construir features_affected
    const featuresAffected: FeatureAffected[] = []

    for (const [featureId, commits] of featureCommits) {
      if (commits.length === 0) continue // Skip features sin commits

      const feature = this.featureMap.features[featureId]
      const files = featureFiles.get(featureId)!
      const progressDelta = this.calculateProgressDelta(commits)

      // Seleccionar key commits (los de mayor impacto, máximo 5)
      const keyCommits = [...commits]
        .sort((a, b) => b.impact_score - a.impact_score)
        .slice(0, 5)
        .map((c) => c.commit.substring(0, 7))

      // Calcular tasks si existen
      const tasks =
        feature.tasks.length > 0
          ? feature.tasks.map((taskId) => ({
              task_id: taskId,
              ...this.calculateTaskCompletion(taskId, commits, feature.tasks.length),
            }))
          : undefined

      featuresAffected.push({
        feature_id: featureId,
        feature_name: feature.name,
        status: this.determineStatus(progressDelta, commits.length),
        progress_delta: progressDelta,
        evidence: {
          commits: commits.length,
          files_changed: files.size,
          key_commits: keyCommits,
        },
        ...(tasks && { tasks }),
      })
    }

    // Ordenar por progreso descendente
    featuresAffected.sort((a, b) => b.progress_delta - a.progress_delta)

    const output: AnalysisOutput = {
      repo: this.extractRepoName(),
      analysis_date: new Date().toISOString(),
      features_affected: featuresAffected,
      unmatched_changes: unmatchedChanges,
    }

    // Guardar output
    this.saveOutput(output)

    // Logging de resultados
    console.log(`\n✅ Análisis completado:`)
    console.log(`   📁 Features afectadas: ${featuresAffected.length}`)
    for (const f of featuresAffected) {
      console.log(
        `      - ${f.feature_name}: ${f.evidence.commits} commits, +${(f.progress_delta * 100).toFixed(0)}% progreso`
      )
    }
    console.log(`   ⚠️  Cambios sin mapear: ${unmatchedChanges.length}`)

    return output
  }

  /**
   * Extrae el nombre del repo desde el path
   */
  private extractRepoName(): string {
    // Intentar extraer de repo_path
    const repoPath = this.changesetInput.repo_path
    return basename(repoPath)
  }

  /**
   * Guarda el output en el directorio de sync-state
   */
  private saveOutput(output: AnalysisOutput): void {
    if (!existsSync(this.outputDir)) {
      mkdirSync(this.outputDir, { recursive: true })
    }

    const outputPath = join(this.outputDir, 'analysis.json')
    writeFileSync(outputPath, JSON.stringify(output, null, 2))
    console.log(`\n📝 Output guardado en: ${outputPath}`)
  }
}

// ============================================================================
// CLI
// ============================================================================

async function main() {
  const args = process.argv.slice(2)

  if (args.length < 2) {
    console.error('Uso: interpreter.ts <changeset.json> <feature-map.json>')
    console.error('')
    console.error('Ejemplo:')
    console.error(
      '  npm run interpreter -- .sync-state/kartera-sistema/changeset.json config/feature-maps/kartera-sistema.json'
    )
    process.exit(1)
  }

  const [changesetPath, featureMapPath] = args

  try {
    const interpreter = new Interpreter(changesetPath, featureMapPath)
    interpreter.analyze()
  } catch (error) {
    console.error('❌ Error:', error instanceof Error ? error.message : error)
    process.exit(1)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error)
}

export { Interpreter }
