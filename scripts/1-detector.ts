#!/usr/bin/env tsx

import { execSync } from 'child_process'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'

interface DetectorConfig {
  filters: {
    include_paths: string[]
    exclude_patterns: string[]
    min_impact_threshold: number
  }
  impact_scoring: {
    critical_paths: Record<string, number>
    weights: {
      lines_changed: number
      files_count: number
      critical_path_multiplier: number
    }
  }
  commit_parsing: {
    conventional_commits: boolean
    extract_feature_from: string[]
  }
}

interface Changeset {
  commit: string
  date: string
  message: string
  author: string
  files: string[]
  impact_score: number
  additions?: number
  deletions?: number
}

interface DetectorOutput {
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

class Detector {
  private config: DetectorConfig
  private repoPath: string
  private checkpointFile: string
  private outputDir: string

  constructor(repoPath: string, checkpointFile: string) {
    this.repoPath = repoPath
    this.checkpointFile = checkpointFile
    this.outputDir = dirname(checkpointFile)

    // Cargar configuración
    const configPath = join(process.cwd(), 'config', 'detector-config.json')
    this.config = JSON.parse(readFileSync(configPath, 'utf-8'))
  }

  private execGit(command: string): string {
    try {
      return execSync(command, {
        cwd: this.repoPath,
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
      }).trim()
    } catch (error: any) {
      if (error.stdout) return error.stdout.trim()
      throw error
    }
  }

  private getLastCheckpoint(): string | null {
    if (!existsSync(this.checkpointFile)) {
      return null
    }
    try {
      const checkpoint = JSON.parse(readFileSync(this.checkpointFile, 'utf-8'))
      return checkpoint.last_commit || null
    } catch {
      return null
    }
  }

  private saveCheckpoint(commit: string): void {
    if (!existsSync(this.outputDir)) {
      mkdirSync(this.outputDir, { recursive: true })
    }
    writeFileSync(
      this.checkpointFile,
      JSON.stringify(
        {
          last_commit: commit,
          updated_at: new Date().toISOString(),
        },
        null,
        2
      )
    )
  }

  private calculateImpactScore(files: string[], additions: number, deletions: number): number {
    const linesChanged = additions + deletions
    const filesCount = files.length

    // Calcular multiplicador por rutas críticas
    let criticalPathScore = 0
    for (const file of files) {
      for (const [path, score] of Object.entries(this.config.impact_scoring.critical_paths)) {
        if (file.includes(path)) {
          criticalPathScore = Math.max(criticalPathScore, score)
        }
      }
    }

    const weights = this.config.impact_scoring.weights

    // Normalizar líneas (100 líneas = score de 5)
    const normalizedLines = Math.min(linesChanged / 20, 10)

    // Normalizar archivos (5 archivos = score de 5)
    const normalizedFiles = Math.min(filesCount, 10)

    const baseScore =
      normalizedLines * weights.lines_changed +
      normalizedFiles * weights.files_count +
      criticalPathScore * weights.critical_path_multiplier

    return Math.min(Math.round(baseScore), 10)
  }

  private shouldIncludeFile(file: string): boolean {
    // Verificar exclude patterns
    for (const pattern of this.config.filters.exclude_patterns) {
      if (pattern.endsWith('/')) {
        if (file.startsWith(pattern) || file.includes(`/${pattern}`)) {
          return false
        }
      } else if (pattern.startsWith('*.')) {
        if (file.endsWith(pattern.substring(1))) {
          return false
        }
      } else {
        if (file.includes(pattern)) {
          return false
        }
      }
    }

    // Verificar include paths
    if (this.config.filters.include_paths.length === 0) {
      return true
    }

    for (const path of this.config.filters.include_paths) {
      if (file.startsWith(path)) {
        return true
      }
    }

    return false
  }

  public async detect(): Promise<DetectorOutput> {
    console.log(`🔍 Detectando cambios en: ${this.repoPath}`)

    // Obtener último checkpoint
    const lastCommit = this.getLastCheckpoint()
    const currentCommit = this.execGit('git rev-parse HEAD')

    console.log(`📍 Último checkpoint: ${lastCommit || 'ninguno (primera ejecución)'}`)
    console.log(`📍 Commit actual: ${currentCommit}`)

    // Determinar rango de commits
    const range = lastCommit ? `${lastCommit}..HEAD` : 'HEAD'

    // Obtener commits
    const logFormat = '--pretty=format:%H|%aI|%s|%an'
    const commits = this.execGit(`git log ${range} ${logFormat}`)

    if (!commits) {
      console.log('✅ No hay cambios nuevos')
      return {
        repo_path: this.repoPath,
        has_changes: false,
        summary: {
          commits_count: 0,
          files_changed: 0,
          additions: 0,
          deletions: 0,
        },
        changesets: [],
        generated_at: new Date().toISOString(),
      }
    }

    const commitLines = commits.split('\n').filter((l) => l.trim())
    const changesets: Changeset[] = []
    let totalAdditions = 0
    let totalDeletions = 0
    const allFiles = new Set<string>()

    for (const line of commitLines) {
      const [commit, date, message, author] = line.split('|')

      // Obtener archivos modificados en este commit
      const filesOutput = this.execGit(`git diff-tree --no-commit-id --name-only -r ${commit}`)
      const allCommitFiles = filesOutput.split('\n').filter((f) => f.trim())

      // Filtrar archivos según configuración
      const files = allCommitFiles.filter((f) => this.shouldIncludeFile(f))

      if (files.length === 0) {
        continue // Skip commits que no afectan archivos relevantes
      }

      // Obtener estadísticas de cambios
      const statsOutput = this.execGit(`git show --stat --format="" ${commit}`)
      const statsMatch = statsOutput.match(/(\d+) insertions?.*?(\d+) deletions?/)

      const additions = statsMatch ? parseInt(statsMatch[1]) : 0
      const deletions = statsMatch ? parseInt(statsMatch[2]) : 0

      totalAdditions += additions
      totalDeletions += deletions
      files.forEach((f) => allFiles.add(f))

      const impactScore = this.calculateImpactScore(files, additions, deletions)

      if (impactScore >= this.config.filters.min_impact_threshold) {
        changesets.push({
          commit,
          date,
          message,
          author,
          files,
          impact_score: impactScore,
          additions,
          deletions,
        })
      }
    }

    const output: DetectorOutput = {
      repo_path: this.repoPath,
      has_changes: changesets.length > 0,
      summary: {
        commits_count: changesets.length,
        files_changed: allFiles.size,
        additions: totalAdditions,
        deletions: totalDeletions,
      },
      changesets,
      generated_at: new Date().toISOString(),
    }

    // Guardar output
    const outputFile = join(this.outputDir, 'changeset.json')
    writeFileSync(outputFile, JSON.stringify(output, null, 2))

    // Actualizar checkpoint
    this.saveCheckpoint(currentCommit)

    console.log(`✅ Cambios detectados: ${changesets.length} commits significativos`)
    console.log(`📊 Archivos afectados: ${allFiles.size}`)
    console.log(`📝 Output guardado en: ${outputFile}`)

    return output
  }
}

// CLI
async function main() {
  const args = process.argv.slice(2)

  if (args.length < 2) {
    console.error('Uso: detector.ts <repo-path> <checkpoint-file>')
    console.error('Ejemplo: detector.ts /path/to/repo .sync-state/repo/checkpoint.json')
    process.exit(1)
  }

  const [repoPath, checkpointFile] = args

  const detector = new Detector(repoPath, checkpointFile)
  await detector.detect()
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error)
}

export { Detector }
