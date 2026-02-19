import { FeatureService } from './feature.service'
import { CommentService } from './comment.service'
import { FeatureNotesService } from './feature-notes.service'
import { ActivityService } from './activity.service'
import { getAIService } from './ai/ai.service'
import {
  buildFeatureTree,
  findNodeInTree,
  getAncestorChain,
  countDescendants,
} from '../../../shared/lib/feature-tree'
import { getHierarchyLevel } from '../../../shared/constants/hierarchy.constants'
import { NODE_NATURES, type NodeNature } from '../../../shared/constants/nature.constants'
import type {
  FeatureBriefParams,
  FeatureBriefResult,
  FeatureBriefMetadata,
  CoverageStats,
} from '../../../shared/types/feature-brief.types'
import type { FeatureTreeNode } from '../../../shared/lib/feature-tree'
import type { LocalFeature } from '../../../shared/types/feature.types'

const dateFormatter = new Intl.DateTimeFormat('es', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso))
}

function collectAllDescendants(node: FeatureTreeNode): LocalFeature[] {
  const result: LocalFeature[] = []
  for (const child of node.children) {
    result.push(child.feature)
    result.push(...collectAllDescendants(child))
  }
  return result
}

function computeCoverage(descendants: LocalFeature[]): CoverageStats {
  const total = descendants.length
  if (total === 0) return { withDescription: 0, withNature: 0, withKeywords: 0, total: 0 }

  let withDescription = 0
  let withNature = 0
  let withKeywords = 0

  for (const f of descendants) {
    if (f.description && f.description.trim().length > 0) withDescription++
    if (f.nature) withNature++
    if (f.keywords && f.keywords.length > 0) withKeywords++
  }

  return { withDescription, withNature, withKeywords, total }
}

function pct(num: number, total: number): string {
  if (total === 0) return '0%'
  return `${Math.round((num / total) * 100)}%`
}

function groupByNature(
  features: LocalFeature[]
): Map<NodeNature | 'sin_naturaleza', LocalFeature[]> {
  const groups = new Map<NodeNature | 'sin_naturaleza', LocalFeature[]>()
  for (const f of features) {
    const key = f.nature || 'sin_naturaleza'
    const list = groups.get(key) || []
    list.push(f)
    groups.set(key, list)
  }
  return groups
}

export class FeatureBriefService {
  static async generate(params: FeatureBriefParams): Promise<FeatureBriefResult> {
    const { projectId, featureId, includeAI } = params

    try {
      const features = FeatureService.list(projectId)
      if (features.length === 0) {
        return { success: false, error: 'Proyecto sin elementos' }
      }

      const tree = buildFeatureTree(features)
      const node = findNodeInTree(tree, featureId)
      if (!node) {
        return { success: false, error: 'Elemento no encontrado' }
      }

      const feature = node.feature
      const ancestors = getAncestorChain(features, featureId)
      const totalDesc = countDescendants(node)
      const allDescendants = collectAllDescendants(node)
      const coverage = computeCoverage(allDescendants)
      const level = getHierarchyLevel(node.depth)

      // Build hierarchy path
      const hierarchyPath =
        ancestors.length > 0
          ? ancestors.map((a, i) => `${getHierarchyLevel(i).displayName} ${a.name}`).join(' > ')
          : ''

      const metadata: FeatureBriefMetadata = {
        name: feature.name,
        hierarchyPath,
        levelName: level.displayName,
        status: feature.status,
        nature: feature.nature ?? undefined,
        childrenCount: node.children.length,
        totalDescendants: totalDesc,
        coverage,
      }

      // Build markdown sections
      const lines: string[] = []

      // Header
      lines.push(`# Feature Brief: ${feature.name}`)
      lines.push('')
      if (hierarchyPath) {
        lines.push(`**Ubicación:** ${hierarchyPath}`)
      }
      lines.push(`**Nivel:** ${level.displayName}`)
      lines.push(`**Estado:** ${feature.status}`)
      if (feature.nature) {
        lines.push(`**Naturaleza:** ${NODE_NATURES[feature.nature].displayName}`)
      }
      lines.push(`**Generado:** ${formatDate(new Date().toISOString())}`)
      lines.push('')

      // Description
      if (feature.description && feature.description.trim()) {
        lines.push('## Descripción')
        lines.push('')
        lines.push(feature.description.trim())
        lines.push('')
      }

      // AI-generated purpose (optional)
      let aiEnhanced = false
      if (includeAI) {
        const purpose = await this.generateAIPurpose(feature, allDescendants, hierarchyPath)
        if (purpose) {
          lines.push('## Propósito (generado por IA)')
          lines.push('')
          lines.push(purpose)
          lines.push('')
          aiEnhanced = true
        }
      }

      // Structure by nature
      if (allDescendants.length > 0) {
        lines.push('## Estructura')
        lines.push('')
        lines.push(`- **Hijos directos:** ${node.children.length}`)
        lines.push(`- **Descendientes totales:** ${totalDesc}`)
        lines.push('')

        const grouped = groupByNature(allDescendants)
        for (const [nature, items] of grouped) {
          const label =
            nature === 'sin_naturaleza' ? 'Sin naturaleza' : NODE_NATURES[nature].displayNamePlural
          lines.push(`### ${label} (${items.length})`)
          lines.push('')
          for (const item of items.slice(0, 20)) {
            const desc = item.description?.trim()
            if (desc) {
              lines.push(
                `- **${item.name}** — ${desc.length > 100 ? desc.substring(0, 100) + '...' : desc}`
              )
            } else {
              lines.push(`- **${item.name}**`)
            }
          }
          if (items.length > 20) {
            lines.push(`- _...y ${items.length - 20} más_`)
          }
          lines.push('')
        }
      }

      // Screens section (pantallas)
      const screens = allDescendants.filter((f) => f.nature === 'pantalla')
      if (screens.length > 0) {
        lines.push('## Pantallas')
        lines.push('')
        for (const s of screens) {
          const desc = s.description?.trim()
          lines.push(`- **${s.name}**${desc ? ` — ${desc}` : ''}`)
        }
        lines.push('')
      }

      // Flows section
      const flows = allDescendants.filter((f) => f.nature === 'flujo')
      if (flows.length > 0) {
        lines.push('## Flujos')
        lines.push('')
        for (const flow of flows) {
          const flowNode = findNodeInTree(tree, flow.id)
          const steps = flowNode?.children || []
          lines.push(`### ${flow.name}`)
          if (flow.description?.trim()) {
            lines.push(flow.description.trim())
          }
          if (steps.length > 0) {
            lines.push('')
            for (let i = 0; i < steps.length; i++) {
              lines.push(`${i + 1}. ${steps[i].feature.name}`)
            }
          }
          lines.push('')
        }
      }

      // States section
      const states = allDescendants.filter((f) => f.nature === 'estado')
      if (states.length > 0) {
        lines.push('## Estados')
        lines.push('')
        for (const state of states) {
          lines.push(
            `- **${state.name}**${state.description?.trim() ? ` — ${state.description.trim()}` : ''}`
          )
        }
        lines.push('')
      }

      // Coverage
      lines.push('## Cobertura')
      lines.push('')
      lines.push(`| Métrica | Valor |`)
      lines.push(`|---------|-------|`)
      lines.push(
        `| Con descripción | ${coverage.withDescription}/${coverage.total} (${pct(coverage.withDescription, coverage.total)}) |`
      )
      lines.push(
        `| Con naturaleza | ${coverage.withNature}/${coverage.total} (${pct(coverage.withNature, coverage.total)}) |`
      )
      lines.push(
        `| Con keywords | ${coverage.withKeywords}/${coverage.total} (${pct(coverage.withKeywords, coverage.total)}) |`
      )
      lines.push('')

      // Activity (recent)
      try {
        const events = ActivityService.getByFeature(projectId, featureId)
        const recent = events.slice(0, 5)
        if (recent.length > 0) {
          lines.push('## Actividad Reciente')
          lines.push('')
          for (const evt of recent) {
            const name = evt.featureName ?? 'Elemento'
            lines.push(`- **${evt.actionType}** — ${name} — ${formatDate(evt.createdAt)}`)
          }
          lines.push('')
        }
      } catch {
        // Activity feed not available, skip
      }

      // Comments
      try {
        const comments = CommentService.list(projectId, featureId)
        const recent = comments.slice(-5)
        if (recent.length > 0) {
          lines.push('## Comentarios Recientes')
          lines.push('')
          for (const c of recent) {
            const text = c.text.length > 150 ? c.text.substring(0, 150) + '...' : c.text
            lines.push(`- ${text} — _${formatDate(c.createdAt)}_`)
          }
          lines.push('')
        }
      } catch {
        // Comments not available, skip
      }

      // Notes
      try {
        const notes = FeatureNotesService.list(projectId, featureId)
        if (notes.length > 0) {
          lines.push('## Notas')
          lines.push('')
          for (const n of notes.slice(0, 5)) {
            const text = n.content.length > 150 ? n.content.substring(0, 150) + '...' : n.content
            lines.push(`- ${text} — _${formatDate(n.createdAt)}_`)
          }
          lines.push('')
        }
      } catch {
        // Notes not available, skip
      }

      // Footer
      lines.push('---')
      lines.push(`_Generado automáticamente · ${totalDesc} descendientes analizados_`)
      lines.push('')

      return {
        success: true,
        markdown: lines.join('\n'),
        metadata,
        aiEnhanced,
        generatedAt: new Date().toISOString(),
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al generar feature brief',
      }
    }
  }

  private static async generateAIPurpose(
    feature: LocalFeature,
    descendants: LocalFeature[],
    hierarchyPath: string
  ): Promise<string | null> {
    try {
      const aiService = getAIService()
      const available = await aiService.isAvailable()
      if (!available) return null

      const childNames = descendants
        .slice(0, 20)
        .map((d) => {
          const nature = d.nature ? ` (${NODE_NATURES[d.nature].displayName})` : ''
          return `${d.name}${nature}`
        })
        .join(', ')

      const prompt = `Eres un analista de producto. Genera un párrafo breve (2-3 oraciones) describiendo el propósito de "${feature.name}"${hierarchyPath ? ` ubicado en ${hierarchyPath}` : ''}.

Contexto:
- Descripción actual: ${feature.description || 'Sin descripción'}
- Contiene estos elementos: ${childNames}
${descendants.length > 20 ? `- ...y ${descendants.length - 20} elementos más` : ''}

Responde SOLO con el párrafo descriptivo, sin títulos ni formato adicional. En español.`

      const result = await aiService.complete(prompt, {
        temperature: 0.4,
        maxTokens: 300,
        timeout: 8_000,
      })

      if (!result.success || !result.content) return null
      return result.content.trim()
    } catch {
      return null
    }
  }
}
