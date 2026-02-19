import { FeatureService } from './feature.service'
import { ActivityService } from './activity.service'
import {
  buildFeatureTree,
  countDescendants,
  findNodeInTree,
  getAncestorChain,
} from '../../../shared/lib/feature-tree'
import type { FeatureTreeNode } from '../../../shared/lib/feature-tree'
import type { LocalFeature } from '../../../shared/types/feature.types'
import type {
  FeatureRiskScore,
  RiskAnalysisResult,
  RiskAnalysisStats,
  RiskScoreBreakdown,
} from '../../../shared/types/risk-analysis.types'
import {
  RISK_ANALYSIS_CACHE_TTL,
  RISK_ACTIVITY_WINDOW_DAYS,
  RISK_MAX_EXPECTED_CHANGES,
  RISK_DIMENSION_WEIGHTS,
  COMPLETED_RISK_MULTIPLIER,
  PAUSED_RISK_MULTIPLIER,
  COMPLEXITY_NORMALIZATION,
  MAX_TOP_RISKS,
  getRiskCategory,
} from '../../../shared/constants/risk-analysis.constants'

// --- Cache ---
let _cache: { projectId: string; result: RiskAnalysisResult; ts: number } | null = null

function getCachedResult(projectId: string): RiskAnalysisResult | null {
  if (
    _cache &&
    _cache.projectId === projectId &&
    Date.now() - _cache.ts < RISK_ANALYSIS_CACHE_TTL
  ) {
    return _cache.result
  }
  return null
}

function setCachedResult(projectId: string, result: RiskAnalysisResult): void {
  _cache = { projectId, result, ts: Date.now() }
}

export function invalidateRiskAnalysisCache(): void {
  _cache = null
}

// --- Helpers ---

function getMaxDepthInSubtree(node: FeatureTreeNode): number {
  if (node.children.length === 0) return 0
  let max = 0
  for (const child of node.children) {
    const d = 1 + getMaxDepthInSubtree(child)
    if (d > max) max = d
  }
  return max
}

function getDistinctNaturesInSubtree(node: FeatureTreeNode): number {
  const natures = new Set<string>()
  function collect(n: FeatureTreeNode): void {
    if (n.feature.nature) natures.add(n.feature.nature)
    for (const child of n.children) collect(child)
  }
  collect(node)
  return natures.size
}

function getDirectChildren(featureId: string, allFeatures: LocalFeature[]): LocalFeature[] {
  return allFeatures.filter((f) => f.parentFeatureId === featureId)
}

function buildBreadcrumb(feature: LocalFeature, allFeatures: LocalFeature[]): string {
  const ancestors = getAncestorChain(allFeatures, feature.id)
  if (ancestors.length === 0) return feature.name
  return [...ancestors.map((a) => a.name), feature.name].join(' > ')
}

// --- Service ---

export class RiskAnalysisService {
  static analyze(projectId: string): RiskAnalysisResult {
    const cached = getCachedResult(projectId)
    if (cached) return cached

    const startTime = Date.now()

    try {
      const features = FeatureService.list(projectId)
      if (features.length === 0) {
        const emptyResult: RiskAnalysisResult = {
          success: true,
          scores: [],
          stats: {
            totalAnalyzed: 0,
            byCategory: { low: 0, medium: 0, high: 0 },
            averageScore: 0,
            topRisks: [],
            analysisTimeMs: Date.now() - startTime,
          },
          analyzedAt: new Date().toISOString(),
        }
        setCachedResult(projectId, emptyResult)
        return emptyResult
      }

      const tree = buildFeatureTree(features)
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - RISK_ACTIVITY_WINDOW_DAYS)
      const cutoffIso = cutoffDate.toISOString()

      const scores: FeatureRiskScore[] = []

      for (const feature of features) {
        const node = findNodeInTree(tree, feature.id)
        const breakdown = this.calculateBreakdown(feature, node, projectId, cutoffIso, features)
        const score = this.combineScores(breakdown, feature.status)
        const category = getRiskCategory(score)
        const explanation = this.generateExplanation(
          breakdown,
          node,
          feature,
          features,
          cutoffIso,
          projectId
        )

        scores.push({
          featureId: feature.id,
          featureName: feature.name,
          breadcrumb: buildBreadcrumb(feature, features),
          score: Math.round(score * 1000) / 1000,
          category,
          breakdown: {
            complexity: Math.round(breakdown.complexity * 1000) / 1000,
            activity: Math.round(breakdown.activity * 1000) / 1000,
            coverage: Math.round(breakdown.coverage * 1000) / 1000,
          },
          explanation,
        })
      }

      scores.sort((a, b) => b.score - a.score)

      const stats = this.computeStats(scores, Date.now() - startTime)
      const result: RiskAnalysisResult = {
        success: true,
        scores,
        stats,
        analyzedAt: new Date().toISOString(),
      }

      setCachedResult(projectId, result)
      return result
    } catch (error) {
      console.error('[RiskAnalysisService] Error:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        scores: [],
        stats: {
          totalAnalyzed: 0,
          byCategory: { low: 0, medium: 0, high: 0 },
          averageScore: 0,
          topRisks: [],
          analysisTimeMs: Date.now() - startTime,
        },
        analyzedAt: new Date().toISOString(),
      }
    }
  }

  private static calculateBreakdown(
    feature: LocalFeature,
    node: FeatureTreeNode | null,
    projectId: string,
    cutoffIso: string,
    allFeatures: LocalFeature[]
  ): RiskScoreBreakdown {
    return {
      complexity: this.calculateComplexity(node),
      activity: this.calculateActivity(projectId, feature.id, cutoffIso),
      coverage: this.calculateCoverage(feature, allFeatures),
    }
  }

  private static calculateComplexity(node: FeatureTreeNode | null): number {
    if (!node || node.children.length === 0) return 0.1

    const descendants = countDescendants(node)
    const maxDepth = getMaxDepthInSubtree(node)
    const distinctNatures = getDistinctNaturesInSubtree(node)

    const normDescendants = Math.min(descendants / COMPLEXITY_NORMALIZATION.maxDescendants, 1.0)
    const normDepth = Math.min(maxDepth / COMPLEXITY_NORMALIZATION.maxDepth, 1.0)
    const normNatures = Math.min(distinctNatures / COMPLEXITY_NORMALIZATION.maxNatures, 1.0)

    return normDescendants * 0.5 + normDepth * 0.3 + normNatures * 0.2
  }

  private static calculateActivity(
    projectId: string,
    featureId: string,
    cutoffIso: string
  ): number {
    const events = ActivityService.getByFeature(projectId, featureId)
    const recentChanges = events.filter(
      (e) => e.createdAt >= cutoffIso && e.actionType !== 'feature_created'
    ).length

    return Math.min(recentChanges / RISK_MAX_EXPECTED_CHANGES, 1.0)
  }

  private static calculateCoverage(feature: LocalFeature, allFeatures: LocalFeature[]): number {
    const children = getDirectChildren(feature.id, allFeatures)

    if (children.length === 0) {
      // Hoja: evaluar su propia cobertura
      const hasDesc = feature.description && feature.description.trim().length > 0
      const hasNature = !!feature.nature
      const coverageRatio = (hasDesc ? 0.5 : 0) + (hasNature ? 0.5 : 0)
      return 1 - coverageRatio // Invertido: 1 = sin cobertura = máximo riesgo
    }

    // Nodo con hijos: % de hijos con descripción + % con naturaleza
    let withDesc = 0
    let withNature = 0
    for (const child of children) {
      if (child.description && child.description.trim().length > 0) withDesc++
      if (child.nature) withNature++
    }

    const descRatio = withDesc / children.length
    const natureRatio = withNature / children.length
    const coverageRatio = (descRatio + natureRatio) / 2

    return 1 - coverageRatio // Invertido
  }

  private static combineScores(breakdown: RiskScoreBreakdown, status: string): number {
    const raw =
      breakdown.complexity * RISK_DIMENSION_WEIGHTS.complexity +
      breakdown.activity * RISK_DIMENSION_WEIGHTS.activity +
      breakdown.coverage * RISK_DIMENSION_WEIGHTS.coverage

    let adjusted = raw
    if (status === 'completed') adjusted *= COMPLETED_RISK_MULTIPLIER
    else if (status === 'paused') adjusted *= PAUSED_RISK_MULTIPLIER

    return Math.min(Math.max(adjusted, 0), 1)
  }

  private static generateExplanation(
    breakdown: RiskScoreBreakdown,
    node: FeatureTreeNode | null,
    feature: LocalFeature,
    allFeatures: LocalFeature[],
    cutoffIso: string,
    projectId: string
  ): string {
    const parts: string[] = []

    // Complejidad
    if (node && node.children.length > 0) {
      const descendants = countDescendants(node)
      const maxDepth = getMaxDepthInSubtree(node)
      if (breakdown.complexity >= 0.6) {
        parts.push(`complejidad alta (${descendants} desc., prof. ${maxDepth})`)
      } else if (breakdown.complexity >= 0.3) {
        parts.push(`complejidad media (${descendants} desc., prof. ${maxDepth})`)
      }
    }

    // Actividad
    const events = ActivityService.getByFeature(projectId, feature.id)
    const recentCount = events.filter(
      (e) => e.createdAt >= cutoffIso && e.actionType !== 'feature_created'
    ).length
    if (breakdown.activity >= 0.6) {
      parts.push(`actividad alta (${recentCount} cambios/${RISK_ACTIVITY_WINDOW_DAYS}d)`)
    } else if (breakdown.activity >= 0.3) {
      parts.push(`actividad media (${recentCount} cambios/${RISK_ACTIVITY_WINDOW_DAYS}d)`)
    }

    // Cobertura
    const children = getDirectChildren(feature.id, allFeatures)
    if (children.length > 0) {
      const withDesc = children.filter(
        (c) => c.description && c.description.trim().length > 0
      ).length
      const coveragePct = Math.round((withDesc / children.length) * 100)
      if (breakdown.coverage >= 0.6) {
        parts.push(`cobertura baja (${coveragePct}% con descripción)`)
      } else if (breakdown.coverage >= 0.3) {
        parts.push(`cobertura media (${coveragePct}% con descripción)`)
      }
    } else {
      if (breakdown.coverage >= 0.6) {
        const missing: string[] = []
        if (!feature.description || feature.description.trim().length === 0)
          missing.push('descripción')
        if (!feature.nature) missing.push('naturaleza')
        if (missing.length > 0) parts.push(`sin ${missing.join(' ni ')}`)
      }
    }

    // Status
    if (feature.status === 'completed') {
      parts.push('completado (riesgo reducido)')
    } else if (feature.status === 'paused') {
      parts.push('pausado')
    }

    if (parts.length === 0) return 'Riesgo bajo'
    return parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(', ')
  }

  private static computeStats(scores: FeatureRiskScore[], timeMs: number): RiskAnalysisStats {
    const byCategory = { low: 0, medium: 0, high: 0 }
    let totalScore = 0

    for (const s of scores) {
      byCategory[s.category]++
      totalScore += s.score
    }

    return {
      totalAnalyzed: scores.length,
      byCategory,
      averageScore: scores.length > 0 ? Math.round((totalScore / scores.length) * 1000) / 1000 : 0,
      topRisks: scores.slice(0, MAX_TOP_RISKS),
      analysisTimeMs: timeMs,
    }
  }
}
