import { FeatureService } from './feature.service'
import { ActivityService } from './activity.service'
import { GapAnalysisService } from './gap-analysis.service'
import { RiskAnalysisService } from './risk-analysis.service'
import { getAIService } from './ai/ai.service'
import { extractJSON } from '../../../shared/lib/json-utils'
import { buildFeatureTree, countDescendants } from '../../../shared/lib/feature-tree'
import { NODE_NATURES, type NodeNature } from '../../../shared/constants/nature.constants'
import type { FeatureTreeNode } from '../../../shared/lib/feature-tree'
import type { LocalFeature, FeatureStatus } from '../../../shared/types/feature.types'
import type {
  ExecutiveSummaryParams,
  ExecutiveSummaryResult,
  ExecutiveSummaryStats,
  ExecutiveSummaryTopRisk,
  ExecutiveSummaryTopGap,
} from '../../../shared/types/executive-summary.types'
import {
  EXECUTIVE_SUMMARY_ACTIVITY_DAYS,
  EXECUTIVE_SUMMARY_MAX_RISKS,
  EXECUTIVE_SUMMARY_MAX_GAPS,
  EXECUTIVE_SUMMARY_AI_TIMEOUT,
  EXECUTIVE_SUMMARY_AI_MAX_TOKENS,
} from '../../../shared/constants/executive-summary.constants'

const dateFormatter = new Intl.DateTimeFormat('es', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function formatDate(date: Date): string {
  return dateFormatter.format(date)
}

function collectAllDescendants(node: FeatureTreeNode): LocalFeature[] {
  const result: LocalFeature[] = []
  for (const child of node.children) {
    result.push(child.feature)
    result.push(...collectAllDescendants(child))
  }
  return result
}

interface ActivitySummary {
  created: number
  completed: number
  updated: number
  deleted: number
  total: number
}

export class ExecutiveSummaryService {
  static async generate(params: ExecutiveSummaryParams): Promise<ExecutiveSummaryResult> {
    const { projectId, projectName, includeAI } = params

    try {
      const features = FeatureService.list(projectId)
      if (features.length === 0) {
        return { success: false, error: 'Proyecto sin elementos' }
      }

      const tree = buildFeatureTree(features)
      const stats = this.computeStats(features, tree)
      const topRisks = this.getTopRisks(projectId)
      const topGaps = await this.getTopGaps(projectId)
      const activity = this.getRecentActivity(projectId)

      // Optional AI enrichment
      let aiResult: { description: string; recommendations: string } | null = null
      if (includeAI) {
        aiResult = await this.enrichWithAI(projectName, stats, tree, topRisks, topGaps)
      }

      const lines: string[] = []

      this.buildHeader(lines, projectName, stats)
      this.buildDescriptionSection(lines, projectName, stats, aiResult?.description ?? null)
      this.buildArchitectureSection(lines, tree)
      this.buildStatusSection(lines, stats)
      this.buildRisksSection(lines, topRisks)
      this.buildGapsSection(lines, topGaps)
      this.buildActivitySection(lines, activity)
      if (aiResult?.recommendations) {
        this.buildRecommendationsSection(lines, aiResult.recommendations)
      }
      this.buildFooter(lines, features.length)

      return {
        success: true,
        markdown: lines.join('\n'),
        stats,
        aiEnhanced: aiResult !== null,
        generatedAt: new Date().toISOString(),
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al generar resumen ejecutivo',
      }
    }
  }

  private static computeStats(
    features: LocalFeature[],
    tree: FeatureTreeNode[]
  ): ExecutiveSummaryStats {
    const statusDist: Record<FeatureStatus, number> = {
      pending: 0,
      active: 0,
      completed: 0,
      paused: 0,
    }
    const natureDist: Record<string, number> = {}
    let withDescription = 0
    let maxDepth = 0

    for (const f of features) {
      statusDist[f.status]++
      const key = f.nature || 'sin_naturaleza'
      natureDist[key] = (natureDist[key] || 0) + 1
      if (f.description?.trim()) withDescription++
    }

    function walkDepth(nodes: FeatureTreeNode[], depth: number) {
      for (const n of nodes) {
        if (depth > maxDepth) maxDepth = depth
        walkDepth(n.children, depth + 1)
      }
    }
    walkDepth(tree, 0)

    const total = features.length
    const completed = statusDist.completed

    return {
      totalFeatures: total,
      totalModules: tree.length,
      maxDepth,
      statusDistribution: statusDist,
      natureDistribution: natureDist,
      overallProgress: total > 0 ? Math.round((completed / total) * 100) : 0,
      coveragePercent: total > 0 ? Math.round((withDescription / total) * 100) : 0,
    }
  }

  private static getTopRisks(projectId: string): ExecutiveSummaryTopRisk[] {
    try {
      const result = RiskAnalysisService.analyze(projectId)
      if (!result.success) return []
      return result.stats.topRisks.slice(0, EXECUTIVE_SUMMARY_MAX_RISKS).map((r) => ({
        featureName: r.featureName,
        breadcrumb: r.breadcrumb,
        score: r.score,
        category: r.category,
        explanation: r.explanation,
      }))
    } catch {
      return []
    }
  }

  private static async getTopGaps(projectId: string): Promise<ExecutiveSummaryTopGap[]> {
    try {
      const result = await GapAnalysisService.analyze(projectId, true)
      if (!result.success) return []
      const severityOrder: Record<string, number> = { high: 0, medium: 1, low: 2 }
      const sorted = [...result.issues].sort(
        (a, b) => (severityOrder[a.severity] ?? 3) - (severityOrder[b.severity] ?? 3)
      )
      return sorted.slice(0, EXECUTIVE_SUMMARY_MAX_GAPS).map((g) => ({
        type: g.type,
        severity: g.severity,
        featureName: g.featureName,
        message: g.message,
        suggestion: g.suggestion,
      }))
    } catch {
      return []
    }
  }

  private static getRecentActivity(projectId: string): ActivitySummary {
    try {
      const end = new Date()
      const start = new Date(end.getTime() - EXECUTIVE_SUMMARY_ACTIVITY_DAYS * 24 * 60 * 60 * 1000)
      const events = ActivityService.getByDateRange(
        projectId,
        start.toISOString(),
        end.toISOString()
      )

      let created = 0,
        completed = 0,
        updated = 0,
        deleted = 0
      for (const e of events) {
        switch (e.actionType) {
          case 'feature_created':
            created++
            break
          case 'status_changed': {
            const changes =
              typeof e.changesJson === 'string' ? JSON.parse(e.changesJson) : e.changesJson
            if (changes?.status?.to === 'completed') completed++
            else updated++
            break
          }
          case 'feature_updated':
          case 'nature_changed':
            updated++
            break
          case 'feature_deleted':
          case 'bulk_delete':
            deleted++
            break
        }
      }
      return { created, completed, updated, deleted, total: events.length }
    } catch {
      return { created: 0, completed: 0, updated: 0, deleted: 0, total: 0 }
    }
  }

  // --- Markdown builders ---

  private static buildHeader(
    lines: string[],
    projectName: string,
    stats: ExecutiveSummaryStats
  ): void {
    lines.push(`# Resumen Ejecutivo: ${projectName}`)
    lines.push('')
    lines.push(`**Generado:** ${formatDate(new Date())}`)
    lines.push(
      `**Elementos totales:** ${stats.totalFeatures} | **Módulos:** ${stats.totalModules} | **Profundidad máx:** ${stats.maxDepth}`
    )
    lines.push(
      `**Progreso general:** ${stats.overallProgress}% completado | **Cobertura documental:** ${stats.coveragePercent}%`
    )
    lines.push('')
  }

  private static buildDescriptionSection(
    lines: string[],
    projectName: string,
    stats: ExecutiveSummaryStats,
    aiDescription: string | null
  ): void {
    lines.push('## Descripción General')
    lines.push('')
    if (aiDescription) {
      lines.push(aiDescription)
    } else {
      lines.push(
        `El proyecto "${projectName}" consta de ${stats.totalModules} módulo${stats.totalModules !== 1 ? 's' : ''} ` +
          `con un total de ${stats.totalFeatures} elementos organizados en ${stats.maxDepth + 1} nivel${stats.maxDepth > 0 ? 'es' : ''} de profundidad. ` +
          `El progreso general es del ${stats.overallProgress}% con una cobertura documental del ${stats.coveragePercent}%.`
      )
    }
    lines.push('')
  }

  private static buildArchitectureSection(lines: string[], tree: FeatureTreeNode[]): void {
    lines.push('## Arquitectura Funcional')
    lines.push('')
    if (tree.length === 0) {
      lines.push('_Sin módulos definidos._')
      lines.push('')
      return
    }

    lines.push('| Módulo | Elementos | Completados | Estado |')
    lines.push('|--------|-----------|-------------|--------|')
    for (const mod of tree) {
      const descCount = countDescendants(mod)
      const allDesc = collectAllDescendants(mod)
      const completedCount = allDesc.filter((f) => f.status === 'completed').length
      const pct = descCount > 0 ? Math.round((completedCount / descCount) * 100) : 0
      const status = pct === 100 ? 'Completado' : pct > 0 ? 'En progreso' : 'Sin iniciar'
      lines.push(
        `| **${mod.feature.name}** | ${descCount} | ${completedCount} (${pct}%) | ${status} |`
      )
    }
    lines.push('')
  }

  private static buildStatusSection(lines: string[], stats: ExecutiveSummaryStats): void {
    lines.push('## Estado Actual')
    lines.push('')
    lines.push('### Distribución por Estado')
    lines.push('')
    const sd = stats.statusDistribution
    lines.push(`- **Pendientes:** ${sd.pending}`)
    lines.push(`- **Activos:** ${sd.active}`)
    lines.push(`- **Completados:** ${sd.completed}`)
    lines.push(`- **Pausados:** ${sd.paused}`)
    lines.push('')
    lines.push('### Distribución por Naturaleza')
    lines.push('')
    for (const [key, count] of Object.entries(stats.natureDistribution)) {
      const label =
        key === 'sin_naturaleza'
          ? 'Sin naturaleza'
          : (NODE_NATURES[key as NodeNature]?.displayNamePlural ?? key)
      lines.push(`- **${label}:** ${count}`)
    }
    lines.push('')
  }

  private static buildRisksSection(lines: string[], risks: ExecutiveSummaryTopRisk[]): void {
    lines.push('## Áreas de Riesgo')
    lines.push('')
    if (risks.length === 0) {
      lines.push('_No se identificaron áreas de riesgo significativas._')
      lines.push('')
      return
    }
    for (let i = 0; i < risks.length; i++) {
      const r = risks[i]
      const severity = r.category === 'high' ? 'ALTO' : r.category === 'medium' ? 'MEDIO' : 'BAJO'
      lines.push(
        `${i + 1}. **${r.featureName}** — Riesgo ${severity} (${Math.round(r.score * 100)}%)`
      )
      lines.push(`   ${r.breadcrumb}`)
      lines.push(`   _${r.explanation}_`)
      lines.push('')
    }
  }

  private static buildGapsSection(lines: string[], gaps: ExecutiveSummaryTopGap[]): void {
    lines.push('## Gaps Identificados')
    lines.push('')
    if (gaps.length === 0) {
      lines.push('_No se identificaron gaps estructurales._')
      lines.push('')
      return
    }
    for (let i = 0; i < gaps.length; i++) {
      const g = gaps[i]
      const severity = g.severity === 'high' ? 'ALTO' : g.severity === 'medium' ? 'MEDIO' : 'BAJO'
      lines.push(`${i + 1}. **${g.featureName}** — ${g.message} [${severity}]`)
      lines.push(`   _Sugerencia: ${g.suggestion}_`)
      lines.push('')
    }
  }

  private static buildActivitySection(lines: string[], activity: ActivitySummary): void {
    lines.push(`## Actividad Reciente (últimos ${EXECUTIVE_SUMMARY_ACTIVITY_DAYS} días)`)
    lines.push('')
    if (activity.total === 0) {
      lines.push(`_Sin actividad en los últimos ${EXECUTIVE_SUMMARY_ACTIVITY_DAYS} días._`)
      lines.push('')
      return
    }
    lines.push(`- **${activity.total}** eventos totales`)
    if (activity.created > 0) lines.push(`- **${activity.created}** elementos creados`)
    if (activity.completed > 0) lines.push(`- **${activity.completed}** elementos completados`)
    if (activity.updated > 0) lines.push(`- **${activity.updated}** elementos modificados`)
    if (activity.deleted > 0) lines.push(`- **${activity.deleted}** elementos eliminados`)
    lines.push('')
  }

  private static buildRecommendationsSection(lines: string[], recommendations: string): void {
    lines.push('## Recomendaciones')
    lines.push('')
    lines.push(recommendations)
    lines.push('')
  }

  private static buildFooter(lines: string[], totalFeatures: number): void {
    lines.push('---')
    lines.push(`_Resumen generado automáticamente · ${totalFeatures} elementos analizados_`)
    lines.push('')
  }

  // --- AI enrichment ---

  private static async enrichWithAI(
    projectName: string,
    stats: ExecutiveSummaryStats,
    tree: FeatureTreeNode[],
    risks: ExecutiveSummaryTopRisk[],
    gaps: ExecutiveSummaryTopGap[]
  ): Promise<{ description: string; recommendations: string } | null> {
    try {
      const aiService = getAIService()
      const available = await aiService.isAvailable()
      if (!available) return null

      const modulesSummary = tree
        .map((mod) => {
          const desc = countDescendants(mod)
          return `- ${mod.feature.name}: ${desc} elementos${mod.feature.description ? `, "${mod.feature.description}"` : ''}`
        })
        .join('\n')

      const risksSummary =
        risks.length > 0
          ? risks.map((r) => `- ${r.featureName} (${r.category}): ${r.explanation}`).join('\n')
          : 'Sin riesgos significativos'

      const gapsSummary =
        gaps.length > 0
          ? gaps.map((g) => `- ${g.featureName}: ${g.message}`).join('\n')
          : 'Sin gaps identificados'

      const sd = stats.statusDistribution
      const prompt = `Eres un analista de producto senior. Genera dos secciones en prosa para un resumen ejecutivo del proyecto "${projectName}".

DATOS DEL PROYECTO:
- ${stats.totalFeatures} elementos en ${stats.totalModules} módulos
- Progreso: ${stats.overallProgress}% completado
- Cobertura documental: ${stats.coveragePercent}%
- Distribución: ${sd.completed} completados, ${sd.active} activos, ${sd.pending} pendientes, ${sd.paused} pausados

MÓDULOS:
${modulesSummary}

RIESGOS:
${risksSummary}

GAPS:
${gapsSummary}

RESPONDE en formato JSON exacto (sin markdown, sin backticks):
{"description": "Párrafo de 3-4 oraciones describiendo qué hace el proyecto, inferido de sus módulos y estructura", "recommendations": "Párrafo de 2-3 oraciones con recomendaciones priorizadas basadas en riesgos y gaps"}

Responde SOLO el JSON. En español.`

      const result = await aiService.complete(prompt, {
        temperature: 0.3,
        maxTokens: EXECUTIVE_SUMMARY_AI_MAX_TOKENS,
        timeout: EXECUTIVE_SUMMARY_AI_TIMEOUT,
      })

      if (!result.success || !result.content) return null

      // Parse JSON response
      const content = result.content.trim()
      try {
        const parsed = JSON.parse(content)
        if (parsed.description && parsed.recommendations) {
          return { description: parsed.description, recommendations: parsed.recommendations }
        }
      } catch {
        // Fallback: use extractJSON for malformed LLM output
        const extracted = extractJSON(content)
        if (extracted?.description && extracted?.recommendations) {
          return extracted as { description: string; recommendations: string }
        }
      }

      return null
    } catch {
      return null
    }
  }
}
