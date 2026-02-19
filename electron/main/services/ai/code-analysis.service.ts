import { databaseService } from '../database.service'
import { createGitServiceForProject } from '../git.service'
import { FeatureService } from '../feature.service'
import { AIService } from './ai.service'
import type {
  CodeAnalysisResult,
  AIProgressEstimate,
  RangeAnalysisResult,
  AnalyzeCommitParams,
  EstimateProgressParams,
  ChangeType,
  FeatureRelevance,
} from '../../../../shared/types/ai-analysis.types'

interface CacheRow {
  id: string
  project_id: string
  commit_hash: string
  analysis_type: string
  result: string
  model_used: string | null
  tokens_used: number | null
  created_at: string
  expires_at: string | null
}

function generateCacheId(): string {
  return `cache-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

// Prompts para análisis de commits
const COMMIT_ANALYSIS_PROMPT = `Analiza el siguiente commit de código y responde en JSON.

COMMIT:
Hash: {hash}
Mensaje: {message}
Autor: {author}
Fecha: {date}
Archivos modificados: {files}

DIFF:
{diff}

FEATURES DEL PROYECTO (para relacionar):
{features}

Responde SOLO con un objeto JSON válido (sin markdown, sin backticks):
{
  "changeType": "feature" | "bugfix" | "refactor" | "docs" | "chore" | "test",
  "progressImpact": <número 0-100, cuánto avanza este commit el proyecto>,
  "affectedAreas": ["<módulos o componentes afectados>"],
  "summary": "<resumen conciso en español de qué hace este commit>",
  "relatedFeatures": [
    {
      "featureId": "<id de la feature relacionada o null>",
      "featureName": "<nombre de la feature>",
      "relevance": <0-1>,
      "reason": "<por qué está relacionado>"
    }
  ],
  "confidence": <0-1, qué tan seguro estás del análisis>
}

Si el diff está truncado o no hay suficiente información, indica menor confidence.
Relaciona con features existentes según keywords, patrones y nombres.`

const PROGRESS_ESTIMATE_PROMPT = `Estima el progreso de la siguiente feature basándote en los commits analizados.

FEATURE:
ID: {featureId}
Nombre: {featureName}
Descripción: {description}
Keywords: {keywords}
Progreso manual actual: {manualProgress}%

COMMITS RELACIONADOS ({commitCount} commits):
{commitSummaries}

Responde SOLO con un objeto JSON válido (sin markdown, sin backticks):
{
  "estimatedProgress": <número 0-100>,
  "confidence": <0-1>,
  "breakdown": {
    "codeCompletion": <0-100, porcentaje de código completado>,
    "testCoverage": <0-100, cobertura de tests estimada>,
    "documentation": <0-100, documentación estimada>
  },
  "reasoning": "<explicación concisa de por qué estimas este progreso>"
}

Basa tu estimación en:
- Cantidad y tipo de commits
- Complejidad de los cambios
- Si hay tests
- Si hay documentación
- Comparación con features similares`

export class CodeAnalysisService {
  private static instance: CodeAnalysisService | null = null
  private aiService: AIService

  private constructor() {
    this.aiService = AIService.getInstance()
  }

  static getInstance(): CodeAnalysisService {
    if (!CodeAnalysisService.instance) {
      CodeAnalysisService.instance = new CodeAnalysisService()
    }
    return CodeAnalysisService.instance
  }

  /**
   * Analiza un commit individual usando IA
   */
  async analyzeCommit(params: AnalyzeCommitParams): Promise<CodeAnalysisResult | null> {
    const { projectId, commitHash, includeFullDiff = true, maxDiffLines = 300 } = params

    // Verificar cache
    const cached = this.getFromCache(projectId, commitHash, 'commit')
    if (cached) {
      return cached as CodeAnalysisResult
    }

    // Obtener servicio git
    const gitService = createGitServiceForProject(projectId)
    if (!gitService) {
      return null
    }

    // Verificar que el commit existe
    if (!gitService.commitExists(commitHash)) {
      return null
    }

    // Obtener detalles del commit
    const details = gitService.getCommitDetails(commitHash)
    const diff = includeFullDiff
      ? gitService.getFullCommitDiff(commitHash, maxDiffLines)
      : gitService.getCommitDiff(commitHash)

    // Obtener features del proyecto para relacionar
    const features = FeatureService.list(projectId)
    const featuresContext = features
      .map(
        (f) =>
          `- ${f.name} (ID: ${f.id}): keywords=[${f.keywords.join(', ')}], progress=${f.progress}%`
      )
      .join('\n')

    // Construir prompt
    const prompt = COMMIT_ANALYSIS_PROMPT.replace('{hash}', details.hash)
      .replace('{message}', details.message)
      .replace('{author}', details.author)
      .replace('{date}', details.date)
      .replace('{files}', details.filesChanged.join(', '))
      .replace('{diff}', diff)
      .replace('{features}', featuresContext || '(No hay features definidas)')

    // Llamar a IA
    const result = await this.aiService.complete(prompt, {
      temperature: 0.3,
      maxTokens: 1000,
    })

    if (!result.success || !result.content) {
      return null
    }

    // Parsear respuesta JSON
    try {
      const parsed = this.parseJsonResponse(result.content)

      const analysisResult: CodeAnalysisResult = {
        commitHash: details.hash,
        shortHash: details.shortHash,
        analyzedAt: new Date().toISOString(),
        changeType: this.validateChangeType(parsed.changeType),
        progressImpact: Math.min(100, Math.max(0, parsed.progressImpact || 0)),
        affectedAreas: parsed.affectedAreas || [],
        summary: parsed.summary || details.message,
        relatedFeatures: this.validateRelatedFeatures(parsed.relatedFeatures, features),
        confidence: Math.min(1, Math.max(0, parsed.confidence || 0.5)),
        modelUsed: result.provider || 'unknown',
        tokensUsed: result.tokensUsed,
      }

      // Guardar en cache
      this.saveToCache(projectId, commitHash, 'commit', analysisResult, result.provider)

      return analysisResult
    } catch (error) {
      console.error('Error parsing AI response:', error, result.content)
      return null
    }
  }

  /**
   * Analiza un rango de commits
   */
  async analyzeRange(
    projectId: string,
    fromCommit: string,
    toCommit = 'HEAD',
    maxCommits = 50
  ): Promise<RangeAnalysisResult | null> {
    const gitService = createGitServiceForProject(projectId)
    if (!gitService) {
      return null
    }

    // Obtener commits en el rango
    const commits = gitService.getCommitRange(fromCommit, toCommit, maxCommits)
    if (commits.length === 0) {
      return null
    }

    // Analizar cada commit (usar cache cuando exista)
    const commitAnalyses: CodeAnalysisResult[] = []
    for (const commit of commits) {
      const analysis = await this.analyzeCommit({
        projectId,
        commitHash: commit.hash,
        maxDiffLines: 200, // Menos líneas por commit en análisis de rango
      })
      if (analysis) {
        commitAnalyses.push(analysis)
      }
    }

    // Identificar features afectadas y calcular estimaciones
    const featureMap = new Map<
      string,
      {
        relevanceSum: number
        count: number
        analyses: CodeAnalysisResult[]
      }
    >()

    const orphanCommits: string[] = []

    for (const analysis of commitAnalyses) {
      if (analysis.relatedFeatures.length === 0) {
        orphanCommits.push(analysis.shortHash)
        continue
      }

      for (const rel of analysis.relatedFeatures) {
        if (!rel.featureId) continue

        const existing = featureMap.get(rel.featureId) || {
          relevanceSum: 0,
          count: 0,
          analyses: [],
        }
        existing.relevanceSum += rel.relevance
        existing.count++
        existing.analyses.push(analysis)
        featureMap.set(rel.featureId, existing)
      }
    }

    // Estimar progreso para cada feature afectada
    const featuresAffected: AIProgressEstimate[] = []
    for (const [featureId] of featureMap) {
      const estimate = await this.estimateProgress({ projectId, featureId })
      if (estimate) {
        featuresAffected.push(estimate)
      }
    }

    // Generar resumen
    const summary =
      `Analizados ${commitAnalyses.length} commits. ` +
      `${featuresAffected.length} features afectadas, ` +
      `${orphanCommits.length} commits sin feature asociada.`

    return {
      projectId,
      fromCommit,
      toCommit,
      analyzedAt: new Date().toISOString(),
      totalCommits: commits.length,
      commitAnalyses,
      featuresAffected,
      orphanCommits,
      summary,
    }
  }

  /**
   * Estima el progreso de una feature basándose en sus commits
   */
  async estimateProgress(params: EstimateProgressParams): Promise<AIProgressEstimate | null> {
    const { projectId, featureId, forceReanalyze = false, maxCommits = 30 } = params

    // Verificar cache (a menos que se fuerce re-análisis)
    if (!forceReanalyze) {
      const cached = this.getFromCache(projectId, featureId, 'progress')
      if (cached) {
        return cached as AIProgressEstimate
      }
    }

    // Obtener feature
    const feature = FeatureService.get(projectId, featureId)
    if (!feature) {
      return null
    }

    // Obtener commits de la feature
    const commits = feature.commits.slice(0, maxCommits)
    if (commits.length === 0) {
      // Sin commits, devolver estimación basada en progreso manual
      return {
        featureId,
        featureName: feature.name,
        estimatedProgress: feature.progress,
        manualProgress: feature.progress,
        confidence: 0.2,
        basedOnCommits: 0,
        breakdown: {
          codeCompletion: feature.progress,
          testCoverage: 0,
          documentation: 0,
        },
        reasoning: 'Sin commits asociados, se usa el progreso manual.',
        lastAnalyzedAt: new Date().toISOString(),
      }
    }

    // Analizar commits si no están en cache
    const commitSummaries: string[] = []
    for (const commit of commits) {
      let analysis = this.getFromCache(
        projectId,
        commit.hash,
        'commit'
      ) as CodeAnalysisResult | null
      if (!analysis) {
        analysis = await this.analyzeCommit({
          projectId,
          commitHash: commit.hash,
          maxDiffLines: 150,
        })
      }
      if (analysis) {
        commitSummaries.push(
          `[${analysis.shortHash}] ${analysis.changeType}: ${analysis.summary} (impact: ${analysis.progressImpact}%)`
        )
      } else {
        commitSummaries.push(`[${commit.shortHash}] ${commit.message}`)
      }
    }

    // Construir prompt
    const prompt = PROGRESS_ESTIMATE_PROMPT.replace('{featureId}', featureId)
      .replace('{featureName}', feature.name)
      .replace('{description}', feature.description || '(sin descripción)')
      .replace('{keywords}', feature.keywords.join(', '))
      .replace('{manualProgress}', String(feature.progress))
      .replace('{commitCount}', String(commits.length))
      .replace('{commitSummaries}', commitSummaries.join('\n'))

    // Llamar a IA
    const result = await this.aiService.complete(prompt, {
      temperature: 0.3,
      maxTokens: 500,
    })

    if (!result.success || !result.content) {
      return null
    }

    // Parsear respuesta
    try {
      const parsed = this.parseJsonResponse(result.content)

      const estimate: AIProgressEstimate = {
        featureId,
        featureName: feature.name,
        estimatedProgress: Math.min(100, Math.max(0, parsed.estimatedProgress || 0)),
        manualProgress: feature.progress,
        confidence: Math.min(1, Math.max(0, parsed.confidence || 0.5)),
        basedOnCommits: commits.length,
        breakdown: {
          codeCompletion: Math.min(100, Math.max(0, parsed.breakdown?.codeCompletion || 0)),
          testCoverage: Math.min(100, Math.max(0, parsed.breakdown?.testCoverage || 0)),
          documentation: Math.min(100, Math.max(0, parsed.breakdown?.documentation || 0)),
        },
        reasoning: parsed.reasoning || '',
        lastAnalyzedAt: new Date().toISOString(),
      }

      // Guardar en cache
      this.saveToCache(projectId, featureId, 'progress', estimate, result.provider)

      // Actualizar feature con progreso estimado
      this.updateFeatureAIProgress(projectId, featureId, estimate.estimatedProgress)

      return estimate
    } catch (error) {
      console.error('Error parsing progress estimate:', error, result.content)
      return null
    }
  }

  /**
   * Obtiene análisis del cache
   */
  getFromCache(projectId: string, key: string, type: string): unknown | null {
    const db = databaseService.getDb()

    const row = db
      .prepare(
        `
      SELECT * FROM ai_analysis_cache
      WHERE project_id = ? AND commit_hash = ? AND analysis_type = ?
      AND (expires_at IS NULL OR expires_at > datetime('now'))
    `
      )
      .get(projectId, key, type) as CacheRow | undefined

    if (!row) return null

    try {
      return JSON.parse(row.result)
    } catch {
      return null
    }
  }

  /**
   * Guarda análisis en cache
   */
  private saveToCache(
    projectId: string,
    key: string,
    type: string,
    result: unknown,
    modelUsed?: string,
    expiresInHours = 24 * 7 // 1 semana por defecto
  ): void {
    const db = databaseService.getDb()
    const id = generateCacheId()
    const now = new Date()
    const expiresAt = new Date(now.getTime() + expiresInHours * 60 * 60 * 1000)

    db.prepare(
      `
      INSERT OR REPLACE INTO ai_analysis_cache
      (id, project_id, commit_hash, analysis_type, result, model_used, created_at, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      id,
      projectId,
      key,
      type,
      JSON.stringify(result),
      modelUsed || null,
      now.toISOString(),
      expiresAt.toISOString()
    )
  }

  /**
   * Limpia cache expirado o todo el cache de un proyecto
   */
  clearCache(projectId?: string): number {
    const db = databaseService.getDb()

    if (projectId) {
      const result = db.prepare('DELETE FROM ai_analysis_cache WHERE project_id = ?').run(projectId)
      return result.changes
    } else {
      const result = db
        .prepare("DELETE FROM ai_analysis_cache WHERE expires_at < datetime('now')")
        .run()
      return result.changes
    }
  }

  /**
   * Obtiene estadísticas del cache
   */
  getCacheStats(projectId: string): {
    totalEntries: number
    byType: Record<string, number>
    oldestEntry: string | null
    newestEntry: string | null
  } {
    const db = databaseService.getDb()

    const total = db
      .prepare('SELECT COUNT(*) as count FROM ai_analysis_cache WHERE project_id = ?')
      .get(projectId) as { count: number }

    const byType = db
      .prepare(
        `
      SELECT analysis_type, COUNT(*) as count
      FROM ai_analysis_cache
      WHERE project_id = ?
      GROUP BY analysis_type
    `
      )
      .all(projectId) as { analysis_type: string; count: number }[]

    const oldest = db
      .prepare(
        `
      SELECT created_at FROM ai_analysis_cache
      WHERE project_id = ?
      ORDER BY created_at ASC LIMIT 1
    `
      )
      .get(projectId) as { created_at: string } | undefined

    const newest = db
      .prepare(
        `
      SELECT created_at FROM ai_analysis_cache
      WHERE project_id = ?
      ORDER BY created_at DESC LIMIT 1
    `
      )
      .get(projectId) as { created_at: string } | undefined

    return {
      totalEntries: total.count,
      byType: Object.fromEntries(byType.map((r) => [r.analysis_type, r.count])),
      oldestEntry: oldest?.created_at || null,
      newestEntry: newest?.created_at || null,
    }
  }

  // Helpers privados

  private parseJsonResponse(content: string): Record<string, unknown> {
    // Limpiar posibles backticks de markdown
    let cleaned = content.trim()
    if (cleaned.startsWith('```json')) {
      cleaned = cleaned.slice(7)
    } else if (cleaned.startsWith('```')) {
      cleaned = cleaned.slice(3)
    }
    if (cleaned.endsWith('```')) {
      cleaned = cleaned.slice(0, -3)
    }
    cleaned = cleaned.trim()

    return JSON.parse(cleaned)
  }

  private validateChangeType(type: string): ChangeType {
    const validTypes: ChangeType[] = ['feature', 'bugfix', 'refactor', 'docs', 'chore', 'test']
    return validTypes.includes(type as ChangeType) ? (type as ChangeType) : 'chore'
  }

  private validateRelatedFeatures(
    parsed: unknown[],
    existingFeatures: { id: string; name: string }[]
  ): FeatureRelevance[] {
    if (!Array.isArray(parsed)) return []

    const featureIds = new Set(existingFeatures.map((f) => f.id))
    const featureNames = new Map(existingFeatures.map((f) => [f.name.toLowerCase(), f]))

    return parsed
      .filter((item): item is Record<string, unknown> => item && typeof item === 'object')
      .map((item) => {
        let featureId = item.featureId as string | null
        let featureName = (item.featureName as string) || ''

        // Si no tiene featureId válido, intentar encontrar por nombre
        if (!featureId || !featureIds.has(featureId)) {
          const found = featureNames.get(featureName.toLowerCase())
          if (found) {
            featureId = found.id
            featureName = found.name
          } else {
            featureId = null
          }
        }

        return {
          featureId: featureId || '',
          featureName,
          relevance: Math.min(1, Math.max(0, (item.relevance as number) || 0)),
          reason: (item.reason as string) || '',
        }
      })
      .filter((rel) => rel.featureId) // Solo incluir relaciones con feature válida
  }

  private updateFeatureAIProgress(projectId: string, featureId: string, progress: number): void {
    const db = databaseService.getDb()
    db.prepare(
      `
      UPDATE features
      SET ai_progress_estimate = ?, ai_last_analyzed = ?
      WHERE id = ? AND project_id = ?
    `
    ).run(progress, new Date().toISOString(), featureId, projectId)
  }
}

// Export singleton getter
export const getCodeAnalysisService = () => CodeAnalysisService.getInstance()
