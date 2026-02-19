import { databaseService } from './database.service'
import { FeatureService } from './feature.service'
import { getAIService } from './ai/ai.service'
import { extractJSON } from '../../../shared/lib/json-utils'
import type { LocalFeature } from '../../../shared/types/feature.types'
import type {
  FeatureDependency,
  DependencyAnalysisResult,
  DependencyAnalysisStats,
  DependencyAnalysisParams,
  DependencyType,
  DependencyStrength,
} from '../../../shared/types/dependency-analysis.types'
import {
  DEPENDENCY_CACHE_TTL,
  CO_CHANGE_SESSION_WINDOW_MS,
  MIN_DEPENDENCY_SCORE,
  MAX_DEPENDENCIES_TOTAL,
  MAX_DEPENDENCIES_PER_FEATURE,
  DEPENDENCY_SCORE_WEIGHTS,
  COMPLEMENTARY_NATURES,
  getDependencyStrength,
} from '../../../shared/constants/dependency-analysis.constants'

// --- Cache ---
let _cache: { projectId: string; result: DependencyAnalysisResult; ts: number } | null = null

function getCachedResult(projectId: string): DependencyAnalysisResult | null {
  if (_cache && _cache.projectId === projectId && Date.now() - _cache.ts < DEPENDENCY_CACHE_TTL) {
    return _cache.result
  }
  return null
}

function setCachedResult(projectId: string, result: DependencyAnalysisResult): void {
  _cache = { projectId, result, ts: Date.now() }
}

export function invalidateDependencyAnalysisCache(): void {
  _cache = null
}

// --- Internal types ---
interface PairKey {
  f1: string
  f2: string
}

interface PairScores {
  coCommit: number
  coChange: number
  semantic: number
  evidence: {
    sharedCommits?: number
    coChangeCount?: number
    sharedKeywords?: string[]
    reason?: string
  }
}

function makePairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`
}

function parsePairKey(key: string): PairKey {
  const [f1, f2] = key.split('|')
  return { f1, f2 }
}

function emptyStats(timeMs: number): DependencyAnalysisStats {
  return {
    totalFeatures: 0,
    totalDependencies: 0,
    byType: { co_commit: 0, co_change: 0, semantic: 0 },
    byStrength: { strong: 0, moderate: 0, weak: 0 },
    analysisTimeMs: timeMs,
  }
}

// --- Service ---

export class DependencyAnalysisService {
  static async analyze(params: DependencyAnalysisParams): Promise<DependencyAnalysisResult> {
    const { projectId, featureId, minScore = MIN_DEPENDENCY_SCORE, skipAI = false } = params

    // Cache solo para proyecto completo (sin featureId)
    if (!featureId) {
      const cached = getCachedResult(projectId)
      if (cached) return cached
    }

    const startTime = Date.now()

    try {
      const features = FeatureService.list(projectId)
      if (features.length < 2) {
        const result: DependencyAnalysisResult = {
          success: true,
          dependencies: [],
          stats: emptyStats(Date.now() - startTime),
          aiEnhanced: false,
          analyzedAt: new Date().toISOString(),
        }
        if (!featureId) setCachedResult(projectId, result)
        return result
      }

      const featureMap = new Map<string, LocalFeature>()
      for (const f of features) featureMap.set(f.id, f)

      // Acumular scores por par
      const pairScores = new Map<string, PairScores>()

      function getOrCreatePair(key: string): PairScores {
        let pair = pairScores.get(key)
        if (!pair) {
          pair = { coCommit: 0, coChange: 0, semantic: 0, evidence: {} }
          pairScores.set(key, pair)
        }
        return pair
      }

      // Fase 1: Co-commit
      this.detectCoCommit(projectId, features, getOrCreatePair)

      // Fase 2: Co-change temporal
      this.detectCoChange(projectId, features, getOrCreatePair)

      // Fase 3: Semántico (heurísticas)
      this.detectSemantic(features, getOrCreatePair)

      // Combinar y filtrar
      let dependencies = this.combinePairs(pairScores, featureMap, minScore)

      // Fase 4: IA opcional (enriquecer razones)
      let aiEnhanced = false
      if (!skipAI && dependencies.length > 0) {
        aiEnhanced = await this.enhanceWithAI(dependencies, featureMap)
      }

      // Filtrar por featureId si se proporcionó
      if (featureId) {
        dependencies = dependencies.filter(
          (d) => d.sourceFeatureId === featureId || d.targetFeatureId === featureId
        )
      }

      // Limitar por feature y total
      dependencies = this.applyLimits(dependencies, featureId)

      const stats = this.computeStats(features, dependencies, Date.now() - startTime)
      const result: DependencyAnalysisResult = {
        success: true,
        dependencies,
        stats,
        aiEnhanced,
        analyzedAt: new Date().toISOString(),
      }

      if (!featureId) setCachedResult(projectId, result)
      return result
    } catch (error) {
      console.error('[DependencyAnalysis] Error:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        dependencies: [],
        stats: emptyStats(Date.now() - startTime),
        aiEnhanced: false,
        analyzedAt: new Date().toISOString(),
      }
    }
  }

  // --- Fase 1: Co-commit ---

  private static detectCoCommit(
    projectId: string,
    features: LocalFeature[],
    getOrCreatePair: (key: string) => PairScores
  ): void {
    const db = databaseService.getDb()
    if (!db) return

    // Encontrar pares de features que comparten commits
    const rows = db
      .prepare(
        `
      SELECT fc1.feature_id AS f1, fc2.feature_id AS f2, COUNT(*) AS shared
      FROM feature_commits fc1
      JOIN feature_commits fc2 ON fc1.hash = fc2.hash AND fc1.feature_id < fc2.feature_id
      JOIN features feat1 ON fc1.feature_id = feat1.id AND feat1.project_id = ?
      JOIN features feat2 ON fc2.feature_id = feat2.id AND feat2.project_id = ?
      GROUP BY fc1.feature_id, fc2.feature_id
      HAVING shared >= 1
    `
      )
      .all(projectId, projectId) as Array<{ f1: string; f2: string; shared: number }>

    if (rows.length === 0) return

    // Contar commits totales por feature para normalizar
    const commitCounts = new Map<string, number>()
    const countRows = db
      .prepare(
        `
      SELECT fc.feature_id, COUNT(*) AS total
      FROM feature_commits fc
      JOIN features f ON fc.feature_id = f.id AND f.project_id = ?
      GROUP BY fc.feature_id
    `
      )
      .all(projectId) as Array<{ feature_id: string; total: number }>

    for (const row of countRows) {
      commitCounts.set(row.feature_id, row.total)
    }

    for (const row of rows) {
      const key = makePairKey(row.f1, row.f2)
      const pair = getOrCreatePair(key)
      const maxCommits = Math.max(commitCounts.get(row.f1) || 1, commitCounts.get(row.f2) || 1)
      pair.coCommit = Math.min(row.shared / maxCommits, 1.0)
      pair.evidence.sharedCommits = row.shared
    }
  }

  // --- Fase 2: Co-change temporal ---

  private static detectCoChange(
    projectId: string,
    features: LocalFeature[],
    getOrCreatePair: (key: string) => PairScores
  ): void {
    const db = databaseService.getDb()
    if (!db) return

    // Obtener eventos con feature_id, ordenados por fecha
    const rows = db
      .prepare(
        `
      SELECT feature_id, created_at FROM project_activity
      WHERE project_id = ? AND feature_id IS NOT NULL
        AND action_type NOT IN ('import_completed', 'bulk_delete')
      ORDER BY created_at ASC
    `
      )
      .all(projectId) as Array<{ feature_id: string; created_at: string }>

    if (rows.length < 2) return

    // Agrupar en sesiones (ventana temporal)
    const sessions: Set<string>[] = []
    let currentSession = new Set<string>()
    let lastTime = new Date(rows[0].created_at).getTime()
    currentSession.add(rows[0].feature_id)

    for (let i = 1; i < rows.length; i++) {
      const time = new Date(rows[i].created_at).getTime()
      if (time - lastTime > CO_CHANGE_SESSION_WINDOW_MS) {
        if (currentSession.size >= 2) sessions.push(currentSession)
        currentSession = new Set<string>()
      }
      currentSession.add(rows[i].feature_id)
      lastTime = time
    }
    if (currentSession.size >= 2) sessions.push(currentSession)

    if (sessions.length === 0) return

    // Contar co-ocurrencias por par
    const pairCounts = new Map<string, number>()
    const featureSessionCounts = new Map<string, number>()

    for (const session of sessions) {
      const ids = Array.from(session)
      for (const id of ids) {
        featureSessionCounts.set(id, (featureSessionCounts.get(id) || 0) + 1)
      }
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const key = makePairKey(ids[i], ids[j])
          pairCounts.set(key, (pairCounts.get(key) || 0) + 1)
        }
      }
    }

    for (const [key, count] of pairCounts) {
      const { f1, f2 } = parsePairKey(key)
      const maxSessions = Math.max(
        featureSessionCounts.get(f1) || 1,
        featureSessionCounts.get(f2) || 1
      )
      const pair = getOrCreatePair(key)
      pair.coChange = Math.min(count / maxSessions, 1.0)
      pair.evidence.coChangeCount = count
    }
  }

  // --- Fase 3: Semántico ---

  private static detectSemantic(
    features: LocalFeature[],
    getOrCreatePair: (key: string) => PairScores
  ): void {
    // Pre-procesar keywords
    const featureKeywords = new Map<string, Set<string>>()
    for (const f of features) {
      if (f.keywords && f.keywords.length > 0) {
        featureKeywords.set(f.id, new Set(f.keywords.map((k) => k.toLowerCase())))
      }
    }

    for (let i = 0; i < features.length; i++) {
      for (let j = i + 1; j < features.length; j++) {
        const a = features[i]
        const b = features[j]
        let score = 0
        const sharedKw: string[] = []

        // Jaccard similarity de keywords
        const kwA = featureKeywords.get(a.id)
        const kwB = featureKeywords.get(b.id)
        if (kwA && kwB && kwA.size > 0 && kwB.size > 0) {
          const intersection = new Set([...kwA].filter((k) => kwB.has(k)))
          if (intersection.size > 0) {
            const union = new Set([...kwA, ...kwB])
            score = intersection.size / union.size
            sharedKw.push(...intersection)
          }
        }

        // Naturalezas complementarias
        if (a.nature && b.nature) {
          const isComplementary = COMPLEMENTARY_NATURES.some(
            ([n1, n2]) =>
              (a.nature === n1 && b.nature === n2) || (a.nature === n2 && b.nature === n1)
          )
          if (isComplementary && a.parentFeatureId === b.parentFeatureId) {
            score += 0.2
          }
        }

        // Siblings bonus
        if (a.parentFeatureId && a.parentFeatureId === b.parentFeatureId) {
          score += 0.1
        }

        if (score > 0) {
          const key = makePairKey(a.id, b.id)
          const pair = getOrCreatePair(key)
          pair.semantic = Math.min(score, 1.0)
          if (sharedKw.length > 0) {
            pair.evidence.sharedKeywords = sharedKw
          }
        }
      }
    }
  }

  // --- Combinar ---

  private static combinePairs(
    pairScores: Map<string, PairScores>,
    featureMap: Map<string, LocalFeature>,
    minScore: number
  ): FeatureDependency[] {
    const dependencies: FeatureDependency[] = []

    for (const [key, scores] of pairScores) {
      const { f1, f2 } = parsePairKey(key)
      const feat1 = featureMap.get(f1)
      const feat2 = featureMap.get(f2)
      if (!feat1 || !feat2) continue

      // Weighted combination
      const weights = DEPENDENCY_SCORE_WEIGHTS
      let totalWeight = 0
      let weightedScore = 0

      if (scores.coCommit > 0) {
        weightedScore += scores.coCommit * weights.co_commit
        totalWeight += weights.co_commit
      }
      if (scores.coChange > 0) {
        weightedScore += scores.coChange * weights.co_change
        totalWeight += weights.co_change
      }
      if (scores.semantic > 0) {
        weightedScore += scores.semantic * weights.semantic
        totalWeight += weights.semantic
      }

      if (totalWeight === 0) continue

      // Normalizar al rango de pesos usados
      const finalScore = weightedScore / totalWeight
      if (finalScore < minScore) continue

      // Determinar tipo dominante
      let dominantType: DependencyType = 'semantic'
      let maxContribution = scores.semantic * weights.semantic
      if (scores.coCommit * weights.co_commit > maxContribution) {
        dominantType = 'co_commit'
        maxContribution = scores.coCommit * weights.co_commit
      }
      if (scores.coChange * weights.co_change > maxContribution) {
        dominantType = 'co_change'
      }

      const strength: DependencyStrength = getDependencyStrength(finalScore)

      dependencies.push({
        sourceFeatureId: f1,
        targetFeatureId: f2,
        sourceName: feat1.name,
        targetName: feat2.name,
        type: dominantType,
        strength,
        score: Math.round(finalScore * 1000) / 1000,
        evidence: scores.evidence,
      })
    }

    // Ordenar por score descendente
    dependencies.sort((a, b) => b.score - a.score)
    return dependencies
  }

  // --- Limits ---

  private static applyLimits(
    dependencies: FeatureDependency[],
    featureId?: string
  ): FeatureDependency[] {
    if (featureId) {
      // Para feature específica, limitar a MAX_DEPENDENCIES_PER_FEATURE
      return dependencies.slice(0, MAX_DEPENDENCIES_PER_FEATURE)
    }

    // Para proyecto completo, aplicar límite por feature y total
    const countByFeature = new Map<string, number>()
    const filtered: FeatureDependency[] = []

    for (const dep of dependencies) {
      const countA = countByFeature.get(dep.sourceFeatureId) || 0
      const countB = countByFeature.get(dep.targetFeatureId) || 0

      if (countA >= MAX_DEPENDENCIES_PER_FEATURE || countB >= MAX_DEPENDENCIES_PER_FEATURE) {
        continue
      }

      filtered.push(dep)
      countByFeature.set(dep.sourceFeatureId, countA + 1)
      countByFeature.set(dep.targetFeatureId, countB + 1)

      if (filtered.length >= MAX_DEPENDENCIES_TOTAL) break
    }

    return filtered
  }

  // --- IA Enhancement ---

  private static async enhanceWithAI(
    dependencies: FeatureDependency[],
    featureMap: Map<string, LocalFeature>
  ): Promise<boolean> {
    try {
      const aiService = getAIService()
      const available = await aiService.isAvailable()
      if (!available) return false

      // Solo top 15 para no exceder context
      const topDeps = dependencies.slice(0, 15)
      const pairsSummary = topDeps
        .map((d, i) => {
          const src = featureMap.get(d.sourceFeatureId)
          const tgt = featureMap.get(d.targetFeatureId)
          const srcDesc = src?.description ? ` (${src.description.slice(0, 60)})` : ''
          const tgtDesc = tgt?.description ? ` (${tgt.description.slice(0, 60)})` : ''
          return `${i}. "${d.sourceName}"${srcDesc} ↔ "${d.targetName}"${tgtDesc} [${d.type}, score=${d.score}]`
        })
        .join('\n')

      const prompt = `Analiza estas relaciones detectadas entre elementos de un proyecto de software.
Para cada par, explica brevemente POR QUE estan relacionados (1 frase corta, max 80 chars).

${pairsSummary}

Responde SOLO con JSON valido:
{"reasons":[{"index":0,"reason":"..."},{"index":1,"reason":"..."}]}`

      const result = await aiService.complete(prompt, {
        temperature: 0.3,
        maxTokens: 1000,
        timeout: 5_000,
      })

      if (!result.success || !result.content) return false

      const parsed = extractJSON(result.content)
      if (parsed?.reasons && Array.isArray(parsed.reasons)) {
        for (const r of parsed.reasons) {
          const idx = typeof r.index === 'number' ? r.index : parseInt(r.index, 10)
          if (
            !isNaN(idx) &&
            idx >= 0 &&
            idx < topDeps.length &&
            typeof r.reason === 'string' &&
            r.reason.trim()
          ) {
            topDeps[idx].evidence.reason = r.reason.trim()
          }
        }
      }

      return true
    } catch (error) {
      console.error(
        '[DependencyAnalysis] Error en fase IA:',
        error instanceof Error ? error.message : error
      )
      return false
    }
  }

  // --- Stats ---

  private static computeStats(
    features: LocalFeature[],
    dependencies: FeatureDependency[],
    timeMs: number
  ): DependencyAnalysisStats {
    const byType: Record<DependencyType, number> = { co_commit: 0, co_change: 0, semantic: 0 }
    const byStrength: Record<DependencyStrength, number> = { strong: 0, moderate: 0, weak: 0 }

    for (const dep of dependencies) {
      byType[dep.type]++
      byStrength[dep.strength]++
    }

    return {
      totalFeatures: features.length,
      totalDependencies: dependencies.length,
      byType,
      byStrength,
      analysisTimeMs: timeMs,
    }
  }
}
