import { AIService } from './ai.service'
import { ProjectService } from '../project.service'
import { FeatureService } from '../feature.service'
import type { Project } from '../../../../shared/types/project.types'
import type { LocalFeature } from '../../../../shared/types/feature.types'
import type { AIStreamCallback } from '../../../../shared/types/ai.types'
import { getHierarchyLevel } from '../../../../shared/constants/hierarchy.constants'
import { getNatureConfig } from '../../../../shared/constants/nature.constants'
import type { NodeNature } from '../../../../shared/constants/nature.constants'

const SUMMARY_SYSTEM_PROMPT = `Eres un redactor técnico. Generas descripciones de proyectos de software basándote EXCLUSIVAMENTE en los datos proporcionados. REGLAS ESTRICTAS:
- SOLO describe lo que aparece en los datos. NO inventes funcionalidades ni características.
- MENCIONA por nombre los módulos y áreas funcionales del mapa.
- Infiere el dominio/industria del proyecto a partir de los nombres de módulos, features y keywords.
- NO uses frases genéricas como "plataforma integral", "soluciones personalizadas" o "experiencia fluida".
- Sé concreto y específico. Cada oración debe estar respaldada por datos del mapa funcional.
- Escribe en español, 2-3 párrafos, sin encabezados, sin bullets, sin markdown.`

const MAX_TREE_NODES = 60

export interface GenerateSummaryResult {
  success: boolean
  summary?: string
  error?: string
}

export class ProjectSummaryService {
  private static instance: ProjectSummaryService | null = null
  private aiService: AIService

  private constructor() {
    this.aiService = AIService.getInstance()
  }

  static getInstance(): ProjectSummaryService {
    if (!ProjectSummaryService.instance) {
      ProjectSummaryService.instance = new ProjectSummaryService()
    }
    return ProjectSummaryService.instance
  }

  async generateSummary(projectId: string): Promise<GenerateSummaryResult> {
    const project = ProjectService.get(projectId)
    if (!project) {
      return { success: false, error: 'Proyecto no encontrado' }
    }

    const available = await this.aiService.isAvailable()
    if (!available) {
      return { success: false, error: 'No hay proveedor de IA configurado o disponible' }
    }

    const features = FeatureService.list(projectId)
    const prompt = this.buildPrompt(project, features)

    const result = await this.aiService.complete(prompt, {
      temperature: 0.3,
      maxTokens: 800,
      systemPrompt: SUMMARY_SYSTEM_PROMPT,
    })

    if (!result.success || !result.content) {
      return { success: false, error: result.error || 'La IA no generó contenido' }
    }

    const summary = result.content.trim()
    ProjectService.update(projectId, { description: summary })

    return { success: true, summary }
  }

  async generateSummaryStream(
    projectId: string,
    onChunk?: AIStreamCallback,
    signal?: AbortSignal
  ): Promise<GenerateSummaryResult> {
    const project = ProjectService.get(projectId)
    if (!project) {
      return { success: false, error: 'Proyecto no encontrado' }
    }

    const available = await this.aiService.isAvailable()
    if (!available) {
      return { success: false, error: 'No hay proveedor de IA configurado o disponible' }
    }

    const features = FeatureService.list(projectId)
    const prompt = this.buildPrompt(project, features)

    const result = await this.aiService.completeStream(
      prompt,
      {
        temperature: 0.3,
        maxTokens: 800,
        systemPrompt: SUMMARY_SYSTEM_PROMPT,
        signal,
      },
      onChunk
    )

    if (!result.success || !result.content) {
      return { success: false, error: result.error || 'La IA no generó contenido' }
    }

    const summary = result.content.trim()
    ProjectService.update(projectId, { description: summary })

    return { success: true, summary }
  }

  private buildPrompt(project: Project, features: LocalFeature[]): string {
    // Build parent-child map
    const childMap = new Map<string, LocalFeature[]>()
    const rootFeatures: LocalFeature[] = []

    for (const f of features) {
      if (f.parentFeatureId) {
        const siblings = childMap.get(f.parentFeatureId) || []
        siblings.push(f)
        childMap.set(f.parentFeatureId, siblings)
      } else {
        rootFeatures.push(f)
      }
    }

    // Build tree text with depth limit
    let nodeCount = 0
    const buildTree = (nodes: LocalFeature[], depth: number): string => {
      return nodes
        .map((node) => {
          if (nodeCount >= MAX_TREE_NODES) return null
          nodeCount++

          const level = getHierarchyLevel(depth)
          const nature = node.nature ? getNatureConfig(node.nature).displayName : null
          const indent = '  '.repeat(depth)
          const children = childMap.get(node.id) || []

          let line = `${indent}- [${level.displayName}] ${node.name}`
          if (nature && depth > 0) line += ` (${nature})`
          if (node.description) line += `: ${node.description.substring(0, 100)}`

          if (children.length > 0) {
            if (depth < 3) {
              line += '\n' + buildTree(children, depth + 1)
            } else {
              line += ` (${children.length} sub-elementos)`
            }
          }
          return line
        })
        .filter(Boolean)
        .join('\n')
    }

    const treeText = buildTree(rootFeatures, 0)

    // Nature composition (only explicitly set natures)
    const natureCounts = new Map<string, number>()
    for (const f of features) {
      if (f.nature) {
        const label = getNatureConfig(f.nature as NodeNature).displayNamePlural
        natureCounts.set(label, (natureCounts.get(label) || 0) + 1)
      }
    }
    const natureSummary = [...natureCounts.entries()]
      .map(([label, count]) => `${count} ${label}`)
      .join(', ')

    // Integrations
    const integrations: string[] = []
    if (project.mondayBoardId) {
      integrations.push(`Monday.com (board: ${project.mondayBoardName || project.mondayBoardId})`)
    }
    if (project.syncRepos?.length) {
      const repoNames = project.syncRepos.filter((r) => r.enabled).map((r) => r.fullName)
      if (repoNames.length > 0) {
        integrations.push(`GitHub (${repoNames.join(', ')})`)
      }
    }

    // Keywords across all features
    const allKeywords = [...new Set(features.flatMap((f) => f.keywords))].slice(0, 30)

    // Build module summaries for emphasis
    const moduleNames = rootFeatures.map((f) => f.name)

    const sections: string[] = [`Proyecto: "${project.name}"`]

    if (integrations.length > 0) {
      sections.push(`Integraciones: ${integrations.join(' | ')}`)
    }

    sections.push(
      ``,
      `MAPA FUNCIONAL (${features.length} elementos, ${rootFeatures.length} módulos):`,
      treeText || '(sin elementos definidos)'
    )

    if (features.length > MAX_TREE_NODES) {
      sections.push(`... y ${features.length - MAX_TREE_NODES} elementos más`)
    }

    if (natureSummary) {
      sections.push(``, `COMPOSICIÓN: ${natureSummary}`)
    }

    if (allKeywords.length > 0) {
      sections.push(``, `KEYWORDS: ${allKeywords.join(', ')}`)
    }

    sections.push(
      ``,
      `---`,
      `INSTRUCCIONES:`,
      `Escribe 2-3 párrafos describiendo este proyecto. REQUISITOS:`,
      `- Párrafo 1: Infiere el dominio/industria del proyecto a partir de los nombres y keywords. Describe qué es y para quién es.`,
      `- Párrafo 2-3: Describe las áreas funcionales MENCIONANDO los módulos por nombre (${moduleNames.join(', ')}). Para cada módulo, indica brevemente qué contiene basándote en sus vistas y elementos hijos.`,
      `- NO inventes funcionalidades que no estén en el mapa. NO uses lenguaje genérico corporativo.`,
      `- NO menciones progreso, estados, métricas ni porcentajes.`,
      `- Escribe directamente en párrafos, sin encabezados, sin bullets, sin markdown.`
    )

    return sections.join('\n')
  }
}

export const getProjectSummaryService = () => ProjectSummaryService.getInstance()
