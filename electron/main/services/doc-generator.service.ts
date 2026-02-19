import { join } from 'path'
import { createHash } from 'crypto'
import { FeatureService } from './feature.service'
import { ProjectFolderService } from './project-folder.service'
import { getAIService } from './ai/ai.service'
import { buildFeatureTree, findNodeInTree } from '../../../shared/lib/feature-tree'
import { getHierarchyLevel } from '../../../shared/constants/hierarchy.constants'
import { NODE_NATURES, type NodeNature } from '../../../shared/constants/nature.constants'
import {
  DOC_TYPE_CONFIG,
  FOLDER_STRUCTURE,
} from '../../../shared/constants/project-folder.constants'
import type {
  DocGenerationParams,
  DocGenerationResult,
} from '../../../shared/types/doc-generator.types'
import type { LocalFeature } from '../../../shared/types/feature.types'
import type { FeatureTreeNode } from '../../../shared/lib/feature-tree'

function collectAllDescendants(node: FeatureTreeNode): LocalFeature[] {
  const result: LocalFeature[] = []
  for (const child of node.children) {
    result.push(child.feature)
    result.push(...collectAllDescendants(child))
  }
  return result
}

function groupByNature(features: LocalFeature[]): Map<string, LocalFeature[]> {
  const map = new Map<string, LocalFeature[]>()
  for (const f of features) {
    const key = f.nature || 'sin_naturaleza'
    const arr = map.get(key) || []
    arr.push(f)
    map.set(key, arr)
  }
  return map
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    pending: 'Pendiente',
    active: 'En progreso',
    completed: 'Completado',
    paused: 'Pausado',
  }
  return labels[status] || status
}

function natureLabel(nature?: string): string {
  if (!nature) return 'Sin naturaleza'
  return NODE_NATURES[nature as NodeNature]?.displayName || nature
}

export class DocGeneratorService {
  static async generate(params: DocGenerationParams): Promise<DocGenerationResult> {
    const { projectId, projectName, folderPath, docType, moduleId, includeAI } = params

    try {
      const features = FeatureService.list(projectId)
      if (features.length === 0) {
        return { success: false, error: 'El proyecto no tiene elementos' }
      }

      const tree = buildFeatureTree(features)
      let markdown: string

      switch (docType) {
        case 'prd':
          markdown = await this.generatePRD(projectName, tree, features, includeAI)
          break
        case 'tech-spec':
          markdown = await this.generateTechSpec(projectName, tree, features, includeAI)
          break
        case 'user-stories':
          markdown = await this.generateUserStories(projectName, tree, features, includeAI)
          break
        case 'api-spec':
          markdown = this.generateAPISpec(projectName, tree, features)
          break
        case 'module-brief':
          if (!moduleId) return { success: false, error: 'Se requiere moduleId para module-brief' }
          markdown = await this.generateModuleBrief(
            projectName,
            tree,
            features,
            moduleId,
            includeAI
          )
          break
        default:
          return { success: false, error: `Tipo de documento no soportado: ${docType}` }
      }

      // Compute filename
      const config = DOC_TYPE_CONFIG[docType]
      let filename = config.filename
      if (docType === 'module-brief' && moduleId) {
        const mod = features.find((f) => f.id === moduleId)
        const safeName = (mod?.name || 'modulo').toLowerCase().replace(/[^a-z0-9]+/g, '-')
        filename = `module-${safeName}.md`
      }

      const relativePath = join(FOLDER_STRUCTURE.DOCS_DIR, filename)
      const absolutePath = ProjectFolderService.writeDocument(folderPath, relativePath, markdown)

      ProjectFolderService.updateManifest(folderPath, {
        relativePath,
        generatedAt: new Date().toISOString(),
        generatedBy: 'ai',
        docType,
        sourceFeatureId: moduleId,
        sourceFeatureCount: features.length,
        sourceTreeHash: computeTreeHash(features),
      })

      return { success: true, filePath: absolutePath, relativePath, markdown }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al generar documento',
      }
    }
  }

  // ── PRD ──────────────────────────────────────────────────────────

  private static async generatePRD(
    projectName: string,
    tree: FeatureTreeNode[],
    features: LocalFeature[],
    includeAI?: boolean
  ): Promise<string> {
    const lines: string[] = []
    const now = new Date().toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })

    lines.push(`# PRD: ${projectName}`)
    lines.push(``)
    lines.push(`> Generado el ${now}`)
    lines.push(``)

    // AI vision section
    if (includeAI) {
      const vision = await this.aiEnrich(
        `Eres un product manager. Escribe una vision de producto de 3-4 oraciones para "${projectName}". ` +
          `Modulos principales: ${tree.map((n) => n.feature.name).join(', ')}. ` +
          `Total de elementos: ${features.length}. Responde solo la vision, sin encabezados.`
      )
      if (vision) {
        lines.push(`## Vision del Producto`)
        lines.push(``)
        lines.push(vision)
        lines.push(``)
      }
    }

    // Modules overview
    lines.push(`## Estructura del Proyecto`)
    lines.push(``)
    lines.push(`| Modulo | Estado | Elementos | Progreso |`)
    lines.push(`|--------|--------|-----------|----------|`)

    for (const mod of tree) {
      const descendants = collectAllDescendants(mod)
      const completed = descendants.filter((f) => f.status === 'completed').length
      const total = descendants.length
      const pct = total > 0 ? Math.round((completed / total) * 100) : 0
      lines.push(
        `| ${mod.feature.name} | ${statusLabel(mod.feature.status)} | ${total} | ${pct}% |`
      )
    }
    lines.push(``)

    // Detailed modules
    lines.push(`## Detalle por Modulo`)
    lines.push(``)

    for (const mod of tree) {
      lines.push(`### ${mod.feature.name}`)
      lines.push(``)
      if (mod.feature.description) {
        lines.push(mod.feature.description)
        lines.push(``)
      }

      const descendants = collectAllDescendants(mod)
      const grouped = groupByNature(descendants)

      for (const [nature, items] of grouped) {
        lines.push(`**${natureLabel(nature)}** (${items.length})`)
        lines.push(``)
        for (const item of items.slice(0, 20)) {
          const kw = item.keywords.length > 0 ? ` — _${item.keywords.slice(0, 3).join(', ')}_` : ''
          lines.push(`- ${item.name} [${statusLabel(item.status)}]${kw}`)
        }
        if (items.length > 20) lines.push(`- _...y ${items.length - 20} mas_`)
        lines.push(``)
      }
    }

    // Roadmap suggestion (AI)
    if (includeAI) {
      const pending = features.filter((f) => f.status !== 'completed')
      const roadmap = await this.aiEnrich(
        `Sugiere un roadmap de 3 fases para completar un proyecto con ${pending.length} elementos pendientes. ` +
          `Modulos: ${tree.map((n) => `${n.feature.name} (${collectAllDescendants(n).filter((f) => f.status !== 'completed').length} pendientes)`).join(', ')}. ` +
          `Responde como lista markdown de 3 fases con justificacion breve.`
      )
      if (roadmap) {
        lines.push(`## Roadmap Sugerido`)
        lines.push(``)
        lines.push(roadmap)
        lines.push(``)
      }
    }

    return lines.join('\n')
  }

  // ── TECH SPEC ────────────────────────────────────────────────────

  private static async generateTechSpec(
    projectName: string,
    tree: FeatureTreeNode[],
    features: LocalFeature[],
    includeAI?: boolean
  ): Promise<string> {
    const lines: string[] = []
    const now = new Date().toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })

    lines.push(`# Especificacion Tecnica: ${projectName}`)
    lines.push(``)
    lines.push(`> Generado el ${now}`)
    lines.push(``)

    // Architecture: modules as components
    lines.push(`## Arquitectura Funcional`)
    lines.push(``)
    lines.push(`El proyecto se organiza en ${tree.length} modulos principales:`)
    lines.push(``)

    for (const mod of tree) {
      const descendants = collectAllDescendants(mod)
      const natures = new Set(descendants.map((d) => d.nature).filter(Boolean))
      lines.push(`### ${mod.feature.name}`)
      lines.push(``)
      lines.push(`- **Elementos**: ${descendants.length}`)
      lines.push(
        `- **Naturalezas presentes**: ${[...natures].map((n) => natureLabel(n)).join(', ') || 'N/A'}`
      )
      if (mod.feature.description) lines.push(`- **Descripcion**: ${mod.feature.description}`)
      lines.push(``)

      // Screens as views
      const screens = descendants.filter((d) => d.nature === 'pantalla')
      if (screens.length > 0) {
        lines.push(`**Pantallas** (${screens.length}):`)
        for (const s of screens) lines.push(`- ${s.name}`)
        lines.push(``)
      }

      // Actions as endpoints/operations
      const actions = descendants.filter((d) => d.nature === 'accion')
      if (actions.length > 0) {
        lines.push(`**Acciones** (${actions.length}):`)
        for (const a of actions) lines.push(`- ${a.name}`)
        lines.push(``)
      }

      // States as state machines
      const states = descendants.filter((d) => d.nature === 'estado')
      if (states.length > 0) {
        lines.push(`**Estados** (${states.length}):`)
        for (const s of states) lines.push(`- ${s.name}`)
        lines.push(``)
      }
    }

    // Patterns identified
    lines.push(`## Patrones Identificados`)
    lines.push(``)
    const allNatures = groupByNature(features.filter((f) => f.nature))
    for (const [nature, items] of allNatures) {
      lines.push(`- **${natureLabel(nature)}**: ${items.length} elementos`)
    }
    lines.push(``)

    // AI recommendations
    if (includeAI) {
      const moduleNames = tree.map((n) => n.feature.name).join(', ')
      const rec = await this.aiEnrich(
        `Analiza la arquitectura de un proyecto con estos modulos: ${moduleNames}. ` +
          `Identifica posibles dependencias entre modulos y sugiere patrones tecnicos. ` +
          `Responde como lista markdown concisa.`
      )
      if (rec) {
        lines.push(`## Recomendaciones Tecnicas`)
        lines.push(``)
        lines.push(rec)
        lines.push(``)
      }
    }

    return lines.join('\n')
  }

  // ── USER STORIES ─────────────────────────────────────────────────

  private static async generateUserStories(
    projectName: string,
    tree: FeatureTreeNode[],
    features: LocalFeature[],
    includeAI?: boolean
  ): Promise<string> {
    const lines: string[] = []
    const now = new Date().toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })

    lines.push(`# Historias de Usuario: ${projectName}`)
    lines.push(``)
    lines.push(`> Generado el ${now}`)
    lines.push(``)

    for (const mod of tree) {
      lines.push(`## ${mod.feature.name}`)
      lines.push(``)

      const descendants = collectAllDescendants(mod)

      // Screens → "As a user, I want to see [screen] to [objective]"
      const screens = descendants.filter((d) => d.nature === 'pantalla')
      for (const s of screens) {
        lines.push(`### ${s.name}`)
        lines.push(``)
        lines.push(
          `**Como** usuario, **quiero** ver la pantalla "${s.name}" **para** ${s.description || 'interactuar con esta funcionalidad'}.`
        )
        lines.push(``)
        if (s.keywords.length > 0) {
          lines.push(`**Keywords**: ${s.keywords.join(', ')}`)
          lines.push(``)
        }
      }

      // Actions → "As a user, I want to [action] to [objective]"
      const actions = descendants.filter((d) => d.nature === 'accion')
      for (const a of actions) {
        lines.push(`### ${a.name}`)
        lines.push(``)
        lines.push(
          `**Como** usuario, **quiero** ${a.name.toLowerCase()} **para** ${a.description || 'completar esta operacion'}.`
        )
        lines.push(``)
        if (a.keywords.length > 0) {
          lines.push(`**Keywords**: ${a.keywords.join(', ')}`)
          lines.push(``)
        }
      }

      // Other natures as generic stories
      const others = descendants.filter(
        (d) => d.nature && d.nature !== 'pantalla' && d.nature !== 'accion'
      )
      if (others.length > 0) {
        lines.push(`### Otros elementos`)
        lines.push(``)
        for (const o of others) {
          lines.push(
            `- **${o.name}** (${natureLabel(o.nature)}) — ${o.description || 'Sin descripcion'}`
          )
        }
        lines.push(``)
      }
    }

    // AI enrichment: acceptance criteria
    if (includeAI) {
      const screenNames = features
        .filter((f) => f.nature === 'pantalla')
        .map((f) => f.name)
        .slice(0, 10)
      const actionNames = features
        .filter((f) => f.nature === 'accion')
        .map((f) => f.name)
        .slice(0, 10)
      if (screenNames.length > 0 || actionNames.length > 0) {
        const criteria = await this.aiEnrich(
          `Genera criterios de aceptacion generales para un proyecto con pantallas: [${screenNames.join(', ')}] ` +
            `y acciones: [${actionNames.join(', ')}]. Responde como lista markdown de criterios agrupados por tema.`
        )
        if (criteria) {
          lines.push(`## Criterios de Aceptacion Generales`)
          lines.push(``)
          lines.push(criteria)
          lines.push(``)
        }
      }
    }

    return lines.join('\n')
  }

  // ── API SPEC ─────────────────────────────────────────────────────

  private static generateAPISpec(
    projectName: string,
    tree: FeatureTreeNode[],
    _features: LocalFeature[]
  ): string {
    const lines: string[] = []
    const now = new Date().toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })

    lines.push(`# Especificacion de API: ${projectName}`)
    lines.push(``)
    lines.push(`> Generado el ${now}`)
    lines.push(``)
    lines.push(`Endpoints inferidos desde acciones y flujos del mapa de proyecto.`)
    lines.push(``)

    for (const mod of tree) {
      const descendants = collectAllDescendants(mod)
      const actions = descendants.filter((d) => d.nature === 'accion')
      const flows = descendants.filter((d) => d.nature === 'flujo')

      if (actions.length === 0 && flows.length === 0) continue

      lines.push(`## ${mod.feature.name}`)
      lines.push(``)

      for (const action of actions) {
        const method = inferHTTPMethod(action.name)
        const path = inferEndpointPath(mod.feature.name, action.name)
        lines.push(`### \`${method} ${path}\``)
        lines.push(``)
        lines.push(`**Descripcion**: ${action.description || action.name}`)
        lines.push(``)
        if (action.keywords.length > 0) {
          lines.push(`**Parametros inferidos**: ${action.keywords.join(', ')}`)
          lines.push(``)
        }
      }

      for (const flow of flows) {
        lines.push(`### Flujo: ${flow.name}`)
        lines.push(``)
        lines.push(`**Descripcion**: ${flow.description || 'Flujo multi-paso'}`)
        lines.push(``)
      }
    }

    return lines.join('\n')
  }

  // ── MODULE BRIEF ─────────────────────────────────────────────────

  private static async generateModuleBrief(
    projectName: string,
    tree: FeatureTreeNode[],
    features: LocalFeature[],
    moduleId: string,
    includeAI?: boolean
  ): Promise<string> {
    const node = findNodeInTree(tree, moduleId)
    if (!node) return `# Error\n\nModulo no encontrado con ID: ${moduleId}`

    const mod = node.feature
    const descendants = collectAllDescendants(node)
    const grouped = groupByNature(descendants)
    const lines: string[] = []
    const now = new Date().toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
    const levelName = getHierarchyLevel(node.depth).displayName

    lines.push(`# ${levelName}: ${mod.name}`)
    lines.push(``)
    lines.push(`> Proyecto: ${projectName} | Generado el ${now}`)
    lines.push(``)

    if (mod.description) {
      lines.push(`## Descripcion`)
      lines.push(``)
      lines.push(mod.description)
      lines.push(``)
    }

    // AI purpose
    if (includeAI) {
      const childNames = descendants.slice(0, 20).map((d) => `${d.name} (${natureLabel(d.nature)})`)
      const purpose = await this.aiEnrich(
        `Describe en 2-3 oraciones el proposito del modulo "${mod.name}" de un proyecto llamado "${projectName}". ` +
          `Contiene: ${childNames.join(', ')}. Responde solo el texto, sin encabezados.`
      )
      if (purpose) {
        lines.push(`## Proposito`)
        lines.push(``)
        lines.push(purpose)
        lines.push(``)
      }
    }

    // Structure by nature
    lines.push(`## Estructura`)
    lines.push(``)
    lines.push(`| Naturaleza | Cantidad |`)
    lines.push(`|------------|----------|`)
    for (const [nature, items] of grouped) {
      lines.push(`| ${natureLabel(nature)} | ${items.length} |`)
    }
    lines.push(``)

    // Detailed listing
    for (const [nature, items] of grouped) {
      lines.push(`### ${natureLabel(nature)}`)
      lines.push(``)
      for (const item of items) {
        const status = statusLabel(item.status)
        const desc = item.description ? `: ${item.description.substring(0, 100)}` : ''
        lines.push(`- **${item.name}** [${status}]${desc}`)
      }
      lines.push(``)
    }

    // Coverage
    const completed = descendants.filter((f) => f.status === 'completed').length
    const withDesc = descendants.filter((f) => f.description).length
    const withNature = descendants.filter((f) => f.nature).length

    lines.push(`## Cobertura`)
    lines.push(``)
    lines.push(`| Metrica | Valor |`)
    lines.push(`|---------|-------|`)
    lines.push(`| Total elementos | ${descendants.length} |`)
    lines.push(
      `| Completados | ${completed} (${descendants.length > 0 ? Math.round((completed / descendants.length) * 100) : 0}%) |`
    )
    lines.push(
      `| Con descripcion | ${withDesc} (${descendants.length > 0 ? Math.round((withDesc / descendants.length) * 100) : 0}%) |`
    )
    lines.push(
      `| Con naturaleza | ${withNature} (${descendants.length > 0 ? Math.round((withNature / descendants.length) * 100) : 0}%) |`
    )
    lines.push(``)

    return lines.join('\n')
  }

  // ── AI Helper ────────────────────────────────────────────────────

  private static async aiEnrich(prompt: string): Promise<string | null> {
    try {
      const aiService = getAIService()
      const available = await aiService.isAvailable()
      if (!available) return null

      const result = await aiService.complete(prompt, {
        temperature: 0.4,
        maxTokens: 500,
        timeout: 10_000,
      })

      if (!result.success || !result.content) return null
      return result.content.trim()
    } catch {
      return null
    }
  }
}

// ── Helpers ──────────────────────────────────────────────────────────

function inferHTTPMethod(actionName: string): string {
  const lower = actionName.toLowerCase()
  if (/^(crear|agregar|registrar|add|create|register)/.test(lower)) return 'POST'
  if (/^(eliminar|borrar|remove|delete)/.test(lower)) return 'DELETE'
  if (/^(actualizar|editar|modificar|update|edit|modify)/.test(lower)) return 'PUT'
  if (/^(obtener|listar|buscar|ver|get|list|search|view|fetch)/.test(lower)) return 'GET'
  return 'POST'
}

function inferEndpointPath(moduleName: string, actionName: string): string {
  const base = moduleName.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const action = actionName.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return `/api/${base}/${action}`
}

export function computeTreeHash(features: LocalFeature[]): string {
  const data = features
    .map((f) => `${f.name}|${f.nature || ''}|${f.status}`)
    .sort()
    .join('\n')
  return createHash('md5').update(data).digest('hex')
}
