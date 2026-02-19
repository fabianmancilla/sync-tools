import { FeatureService } from './feature.service'
import { getAIService } from './ai/ai.service'
import { extractJSON } from '../../../shared/lib/json-utils'
import {
  buildFeatureTree,
  countDescendants,
  getAncestorChain,
} from '../../../shared/lib/feature-tree'
import type { FeatureTreeNode } from '../../../shared/lib/feature-tree'
import type { LocalFeature } from '../../../shared/types/feature.types'
import type {
  GapIssue,
  GapAnalysisResult,
  GapAnalysisStats,
  GapType,
  GapSeverity,
} from '../../../shared/types/gap-analysis.types'
import {
  COMPLEMENTARY_PATTERNS,
  IMBALANCE_LARGE_THRESHOLD,
  IMBALANCE_SMALL_THRESHOLD,
  IMBALANCE_MIN_MODULES,
  MAX_ISSUES_PER_TYPE,
  GAP_ANALYSIS_CACHE_TTL,
  GAP_SEVERITY_ORDER,
} from '../../../shared/constants/gap-analysis.constants'
import { getHierarchyLevel } from '../../../shared/constants/hierarchy.constants'

// --- Cache ---
let _cache: { projectId: string; result: GapAnalysisResult; ts: number } | null = null

function getCachedResult(projectId: string): GapAnalysisResult | null {
  if (_cache && _cache.projectId === projectId && Date.now() - _cache.ts < GAP_ANALYSIS_CACHE_TTL) {
    return _cache.result
  }
  return null
}

function setCachedResult(projectId: string, result: GapAnalysisResult): void {
  _cache = { projectId, result, ts: Date.now() }
}

export function invalidateGapAnalysisCache(): void {
  _cache = null
}

// --- Helpers ---
function emptyStats(timeMs: number): GapAnalysisStats {
  return {
    totalFeatures: 0,
    totalModules: 0,
    totalIssues: 0,
    bySeverity: { high: 0, medium: 0, low: 0 },
    byType: {
      empty_module: 0,
      view_without_screens: 0,
      orphan_action: 0,
      incomplete_flow: 0,
      hierarchy_imbalance: 0,
      missing_pattern: 0,
    },
    analysisTimeMs: timeMs,
  }
}

function addIssue(
  issues: GapIssue[],
  type: GapType,
  severity: GapSeverity,
  featureId: string,
  featureName: string,
  breadcrumb: string,
  message: string,
  suggestion: string,
  relatedFeatureIds?: string[]
): void {
  const existingOfType = issues.filter((i) => i.type === type).length
  if (existingOfType >= MAX_ISSUES_PER_TYPE) return

  issues.push({
    id: `${type}-${featureId}`,
    type,
    severity,
    featureId,
    featureName,
    breadcrumb,
    message,
    suggestion,
    relatedFeatureIds,
  })
}

function makeBreadcrumb(featureId: string, features: LocalFeature[]): string {
  const ancestors = getAncestorChain(features, featureId)
  if (ancestors.length === 0) return '(raíz)'
  return ancestors.map((a, i) => `${getHierarchyLevel(i).displayName} ${a.name}`).join(' > ')
}

/** Collect all feature names within a module subtree (lowercase, for pattern matching) */
function collectNamesInSubtree(node: FeatureTreeNode): string[] {
  const names: string[] = [node.feature.name.toLowerCase()]
  for (const child of node.children) {
    names.push(...collectNamesInSubtree(child))
  }
  return names
}

/** Recursively walk the tree calling visitor on each node */
function walkTree(nodes: FeatureTreeNode[], visitor: (node: FeatureTreeNode) => void): void {
  for (const node of nodes) {
    visitor(node)
    walkTree(node.children, visitor)
  }
}

// --- Service ---
export class GapAnalysisService {
  static async analyze(projectId: string, skipAI = false): Promise<GapAnalysisResult> {
    const cached = getCachedResult(projectId)
    if (cached) return cached

    const startTime = Date.now()

    try {
      const features = FeatureService.list(projectId)
      if (features.length === 0) {
        const result: GapAnalysisResult = {
          success: true,
          issues: [],
          stats: emptyStats(Date.now() - startTime),
          aiEnhanced: false,
          analyzedAt: new Date().toISOString(),
        }
        setCachedResult(projectId, result)
        return result
      }

      const tree = buildFeatureTree(features)
      const issues: GapIssue[] = []

      // Fase 1: Heurísticas (siempre)
      this.detectEmptyModules(tree, features, issues)
      this.detectViewsWithoutScreens(tree, features, issues)
      this.detectOrphanActions(tree, features, issues)
      this.detectIncompleteFlows(tree, features, issues)
      this.detectHierarchyImbalance(tree, issues)
      this.detectMissingPatterns(tree, features, issues)

      // Fase 2: IA (opcional, solo si hay issues y IA disponible)
      let aiEnhanced = false
      if (!skipAI && issues.length > 0) {
        aiEnhanced = await this.enhanceWithAI(issues, tree)
      }

      // Ordenar por severidad
      issues.sort((a, b) => GAP_SEVERITY_ORDER[a.severity] - GAP_SEVERITY_ORDER[b.severity])

      const stats = this.computeStats(features, tree, issues, Date.now() - startTime)

      const result: GapAnalysisResult = {
        success: true,
        issues,
        stats,
        aiEnhanced,
        analyzedAt: new Date().toISOString(),
      }

      setCachedResult(projectId, result)
      return result
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error analizando estructura',
        issues: [],
        stats: emptyStats(Date.now() - startTime),
        aiEnhanced: false,
        analyzedAt: new Date().toISOString(),
      }
    }
  }

  // --- Detectors ---

  private static detectEmptyModules(
    tree: FeatureTreeNode[],
    features: LocalFeature[],
    issues: GapIssue[]
  ): void {
    for (const module of tree) {
      if (module.depth !== 0) continue
      if (module.children.length === 0) {
        addIssue(
          issues,
          'empty_module',
          'high',
          module.feature.id,
          module.feature.name,
          makeBreadcrumb(module.feature.id, features),
          `Módulo "${module.feature.name}" no tiene contenido`,
          'Agregar vistas y elementos dentro de este módulo, o eliminarlo si no es necesario'
        )
      } else if (module.children.length === 1) {
        addIssue(
          issues,
          'empty_module',
          'medium',
          module.feature.id,
          module.feature.name,
          makeBreadcrumb(module.feature.id, features),
          `Módulo "${module.feature.name}" tiene un solo elemento hijo`,
          'Considerar agregar más contenido o mover el hijo al módulo padre'
        )
      }
    }
  }

  private static detectViewsWithoutScreens(
    tree: FeatureTreeNode[],
    features: LocalFeature[],
    issues: GapIssue[]
  ): void {
    walkTree(tree, (node) => {
      if (node.depth !== 1) return
      // Solo aplica si la vista tiene al menos 2 hijos (si tiene <2, empty_module lo cubre)
      if (node.children.length < 2) return

      const hasScreen = node.children.some((c) => (c.feature.nature || 'componente') === 'pantalla')
      if (!hasScreen) {
        addIssue(
          issues,
          'view_without_screens',
          'medium',
          node.feature.id,
          node.feature.name,
          makeBreadcrumb(node.feature.id, features),
          `Vista "${node.feature.name}" no contiene elementos de tipo Pantalla`,
          'Agregar al menos una Pantalla que represente la interfaz visual de esta vista'
        )
      }
    })
  }

  private static detectOrphanActions(
    tree: FeatureTreeNode[],
    features: LocalFeature[],
    issues: GapIssue[]
  ): void {
    walkTree(tree, (node) => {
      const nature = node.feature.nature || 'componente'
      if (nature !== 'accion') return

      // Una acción directamente bajo un módulo (depth 0) es huérfana
      const parent = features.find((f) => f.id === node.feature.parentFeatureId)
      if (!parent) return

      const parentNode = tree.find((m) => m.feature.id === parent.id)
      if (parentNode && parentNode.depth === 0) {
        addIssue(
          issues,
          'orphan_action',
          'low',
          node.feature.id,
          node.feature.name,
          makeBreadcrumb(node.feature.id, features),
          `Acción "${node.feature.name}" está directamente bajo el módulo "${parent.name}"`,
          'Mover esta acción dentro de una vista o flujo donde tenga más contexto'
        )
      }
    })
  }

  private static detectIncompleteFlows(
    tree: FeatureTreeNode[],
    features: LocalFeature[],
    issues: GapIssue[]
  ): void {
    walkTree(tree, (node) => {
      const nature = node.feature.nature || 'componente'
      if (nature !== 'flujo') return

      if (node.children.length < 2) {
        addIssue(
          issues,
          'incomplete_flow',
          'medium',
          node.feature.id,
          node.feature.name,
          makeBreadcrumb(node.feature.id, features),
          `Flujo "${node.feature.name}" tiene ${node.children.length === 0 ? 'ningún' : 'solo 1'} paso definido`,
          'Un flujo debería tener al menos 2 pasos para representar una secuencia'
        )
      }
    })
  }

  private static detectHierarchyImbalance(tree: FeatureTreeNode[], issues: GapIssue[]): void {
    const modules = tree.filter((n) => n.depth === 0)
    if (modules.length < IMBALANCE_MIN_MODULES) return

    const childCounts = modules.map((m) => ({ module: m, count: m.children.length }))
    const maxCount = Math.max(...childCounts.map((c) => c.count))
    const minCount = Math.min(...childCounts.map((c) => c.count))

    if (maxCount >= IMBALANCE_LARGE_THRESHOLD && minCount <= IMBALANCE_SMALL_THRESHOLD) {
      const largeModules = childCounts.filter((c) => c.count >= IMBALANCE_LARGE_THRESHOLD)
      for (const { module: mod, count } of largeModules) {
        const totalDesc = countDescendants(mod)
        addIssue(
          issues,
          'hierarchy_imbalance',
          'low',
          mod.feature.id,
          mod.feature.name,
          mod.feature.name,
          `Módulo "${mod.feature.name}" tiene ${count} hijos directos y ${totalDesc} descendientes totales`,
          'Considerar subdividir este módulo en sub-módulos más pequeños para mejor organización',
          largeModules.map((l) => l.module.feature.id)
        )
      }
    }
  }

  private static detectMissingPatterns(
    tree: FeatureTreeNode[],
    features: LocalFeature[],
    issues: GapIssue[]
  ): void {
    // Buscar pares complementarios por scope de módulo
    for (const module of tree) {
      if (module.depth !== 0) continue

      const namesInModule = collectNamesInSubtree(module)

      for (const pattern of COMPLEMENTARY_PATTERNS) {
        const hasA = pattern.a.some((keyword) =>
          namesInModule.some((name) => name.includes(keyword))
        )
        const hasB = pattern.b.some((keyword) =>
          namesInModule.some((name) => name.includes(keyword))
        )

        if (hasA && !hasB) {
          addIssue(
            issues,
            'missing_pattern',
            'medium',
            module.feature.id,
            module.feature.name,
            module.feature.name,
            `${pattern.message} en módulo "${module.feature.name}"`,
            pattern.suggestion
          )
        }
      }
    }
  }

  // --- AI Enhancement ---

  private static async enhanceWithAI(
    issues: GapIssue[],
    tree: FeatureTreeNode[]
  ): Promise<boolean> {
    try {
      const aiService = getAIService()
      const available = await aiService.isAvailable()
      if (!available) return false

      // Resumen compacto del árbol (solo módulos + vistas)
      const treeSummary = tree
        .filter((m) => m.depth === 0)
        .map((m) => {
          const views = m.children
            .map((v) => {
              const natures: Record<string, number> = {}
              for (const c of v.children) {
                const n = c.feature.nature || 'componente'
                natures[n] = (natures[n] || 0) + 1
              }
              const natStr =
                Object.entries(natures)
                  .map(([k, v]) => `${v} ${k}`)
                  .join(', ') || 'vacía'
              return `  - ${v.feature.name}: ${natStr}`
            })
            .join('\n')
          return `${m.feature.name} (${m.children.length} vistas, ${countDescendants(m)} desc.):\n${views}`
        })
        .join('\n\n')

      const issuesSummary = issues
        .slice(0, 15)
        .map((issue, i) => `${i + 1}. [${issue.type}] ${issue.featureName}: ${issue.message}`)
        .join('\n')

      const prompt = `Eres un arquitecto de software analizando la estructura de un proyecto.

Estructura del proyecto (módulos > vistas > elementos):
${treeSummary}

Problemas detectados:
${issuesSummary}

Para cada problema, sugiere una acción CONCRETA y ESPECÍFICA al contexto del proyecto.
No repitas el problema, solo da la sugerencia mejorada.

Responde SOLO con JSON válido:
{"suggestions":[{"index":0,"suggestion":"..."},{"index":1,"suggestion":"..."}]}`

      const result = await aiService.complete(prompt, {
        temperature: 0.3,
        maxTokens: 1500,
        timeout: 4_000,
      })

      if (!result.success || !result.content) return false

      const parsed = extractJSON(result.content)
      if (parsed?.suggestions && Array.isArray(parsed.suggestions)) {
        for (const s of parsed.suggestions) {
          const idx = typeof s.index === 'number' ? s.index : parseInt(s.index, 10)
          if (
            !isNaN(idx) &&
            idx >= 0 &&
            idx < issues.length &&
            typeof s.suggestion === 'string' &&
            s.suggestion.trim()
          ) {
            issues[idx].suggestion = s.suggestion.trim()
          }
        }
      }

      return true
    } catch (error) {
      console.error(
        '[GapAnalysis] Error en fase IA:',
        error instanceof Error ? error.message : error
      )
      return false
    }
  }

  // --- Stats ---

  private static computeStats(
    features: LocalFeature[],
    tree: FeatureTreeNode[],
    issues: GapIssue[],
    timeMs: number
  ): GapAnalysisStats {
    const bySeverity: Record<GapSeverity, number> = { high: 0, medium: 0, low: 0 }
    const byType: Record<GapType, number> = {
      empty_module: 0,
      view_without_screens: 0,
      orphan_action: 0,
      incomplete_flow: 0,
      hierarchy_imbalance: 0,
      missing_pattern: 0,
    }
    for (const issue of issues) {
      bySeverity[issue.severity]++
      byType[issue.type]++
    }
    return {
      totalFeatures: features.length,
      totalModules: tree.filter((n) => n.depth === 0).length,
      totalIssues: issues.length,
      bySeverity,
      byType,
      analysisTimeMs: timeMs,
    }
  }
}
