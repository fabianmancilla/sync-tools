import { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { FeatureService } from '../services/feature.service'
import { ProjectService } from '../services/project.service'
import { FeatureKeywordsService } from '../services/feature-keywords.service'
import { getAIService } from '../services/ai/ai.service'
import { getHierarchyLevel } from '../../../shared/constants/hierarchy.constants'
import { NODE_NATURES } from '../../../shared/constants/nature.constants'
import type { NodeNature } from '../../../shared/constants/nature.constants'
import type {
  LocalFeature,
  LocalFeatureCreateParams,
  LocalFeatureUpdateParams,
  KeywordsGenerationParams,
} from '../../../shared/types/feature.types'
import type { FeatureMoveParams } from '../../../shared/types/dnd.types'
import { safeHandle } from './ipc-wrapper'
import { featureCreateSchema, featureUpdateSchema, projectIdSchema } from './ipc-schemas'

export function registerFeatureHandlers(ipcMain: IpcMain): void {
  safeHandle(ipcMain, IPC_CHANNELS.FEATURE_LIST, async (_event, projectId: string) => {
    return FeatureService.list(projectId)
  })

  safeHandle(ipcMain, IPC_CHANNELS.FEATURE_GET, async (_event, projectId: string, featureId: string) => {
    return FeatureService.get(projectId, featureId)
  })

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_CREATE,
    async (_event, projectId: string, params: LocalFeatureCreateParams) => {
      projectIdSchema.parse(projectId)
      featureCreateSchema.parse(params)
      return FeatureService.create(projectId, params)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_UPDATE,
    async (_event, projectId: string, featureId: string, updates: LocalFeatureUpdateParams) => {
      projectIdSchema.parse(projectId)
      featureUpdateSchema.parse(updates)
      return FeatureService.update(projectId, featureId, updates)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_DELETE,
    async (_event, projectId: string, featureId: string) => {
      return FeatureService.delete(projectId, featureId)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_MOVE,
    async (_event, projectId: string, params: FeatureMoveParams) => {
      return FeatureService.move(projectId, params)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_MATCH_COMMITS,
    async (_event, projectId: string, featureId: string) => {
      return FeatureService.matchCommits(projectId, featureId)
    }
  )

  safeHandle(ipcMain, IPC_CHANNELS.FEATURE_PREVIEW_MATCH, async (_event, projectId: string) => {
    return FeatureService.previewMatch(projectId)
  })

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_LINK_MONDAY,
    async (
      _event,
      projectId: string,
      featureId: string,
      mondayItemId: string,
      mondayItemName?: string
    ) => {
      return FeatureService.linkToMonday(projectId, featureId, mondayItemId, mondayItemName)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_UNLINK_MONDAY,
    async (_event, projectId: string, featureId: string) => {
      return FeatureService.unlinkFromMonday(projectId, featureId)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_RECALCULATE,
    async (_event, projectId: string, featureId: string) => {
      return FeatureService.recalculateProgress(projectId, featureId)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_CALCULATE_AI_PROGRESS,
    async (_event, projectId: string, featureId: string, forceReanalyze?: boolean) => {
      try {
        const estimate = await FeatureService.calculateProgressWithAI(
          projectId,
          featureId,
          forceReanalyze
        )
        return { success: true, estimate }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_CALCULATE_ALL_AI_PROGRESS,
    async (_event, projectId: string, forceReanalyze?: boolean) => {
      try {
        const results = await FeatureService.calculateAllProgressWithAI(projectId, forceReanalyze)
        return { success: true, results }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_GENERATE_KEYWORDS,
    async (_event, params: KeywordsGenerationParams) => {
      return FeatureKeywordsService.generate(params)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_GENERATE_DESCRIPTION,
    async (
      _event,
      projectId: string,
      featureId: string
    ): Promise<{ success: boolean; description?: string; error?: string }> => {
      try {
        const aiService = getAIService()
        const available = await aiService.isAvailable()
        if (!available) {
          return { success: false, error: 'IA no configurada. Ve a Settings para configurar.' }
        }

        const feature = FeatureService.get(projectId, featureId)
        if (!feature) {
          return { success: false, error: 'Elemento no encontrado' }
        }

        const project = ProjectService.get(projectId)
        const allFeatures = FeatureService.list(projectId)

        // --- Build ancestor chain ---
        const ancestors: LocalFeature[] = []
        let cur = feature
        while (cur.parentFeatureId) {
          const p = allFeatures.find((f) => f.id === cur.parentFeatureId)
          if (!p) break
          ancestors.unshift(p) // [root..immediate parent]
          cur = p
        }
        const depth = ancestors.length
        const level = getHierarchyLevel(depth)
        const _parent = ancestors.length > 0 ? ancestors[ancestors.length - 1] : null

        // --- Related nodes ---
        const children = allFeatures.filter((f) => f.parentFeatureId === feature.id).slice(0, 15)
        const siblings = allFeatures
          .filter((f) => f.parentFeatureId === feature.parentFeatureId && f.id !== feature.id)
          .slice(0, 8)

        // --- Helper: format node compactly ---
        const fmtNode = (f: LocalFeature, maxDesc = 100): string => {
          const nat = f.nature ? ` [${NODE_NATURES[f.nature]?.displayName || f.nature}]` : ''
          const desc =
            f.description && !/^Grupo:\s+\S+/i.test(f.description.trim())
              ? ` — ${f.description.slice(0, maxDesc)}${f.description.length > maxDesc ? '...' : ''}`
              : ''
          return `"${f.name}"${nat}${desc}`
        }

        // --- Nature-specific instruction ---
        const natureInstructions: Record<NodeNature, string> = {
          pantalla:
            'Describe qué información muestra esta pantalla, qué puede hacer el usuario en ella y cuándo se accede.',
          componente:
            'Describe la función visual de este componente y cómo contribuye a la interfaz.',
          accion: 'Describe qué ejecuta esta acción, cuándo se dispara y qué efecto tiene.',
          flujo:
            'Describe el proceso que modela este flujo, sus pasos principales y cuándo se inicia.',
          estado:
            'Describe la condición que representa este estado y qué transiciones son posibles.',
          regla: 'Describe la restricción o lógica de negocio que implementa esta regla.',
        }
        const natureHint = feature.nature ? natureInstructions[feature.nature] : null

        // --- Build prompt ---
        const lines: string[] = [
          `Genera una descripción breve (2-3 oraciones) para un elemento de un mapa de proyecto de software.`,
          '',
        ]

        // Project context
        if (project) {
          lines.push(
            `Proyecto: "${project.name}"${project.description ? ` — ${project.description}` : ''}`
          )
        }

        // Target element
        const natureName = feature.nature ? NODE_NATURES[feature.nature]?.displayName : null
        lines.push(`Elemento: "${feature.name}"`)
        lines.push(`Nivel: ${level.displayName} (profundidad ${depth})`)
        if (natureName) lines.push(`Naturaleza: ${natureName}`)

        // Ancestor chain (always include for depth >= 1)
        if (ancestors.length > 0) {
          lines.push('')
          lines.push('Ubicación en el árbol:')
          ancestors.forEach((a, i) => {
            const lvl = getHierarchyLevel(i)
            lines.push(`  ${lvl.displayName}: ${fmtNode(a)}`)
          })
        }

        // Children (emphasis for modules/vistas that are containers)
        if (children.length > 0) {
          lines.push('')
          const childLevel = getHierarchyLevel(depth + 1)
          lines.push(`${childLevel.displayNamePlural} (${children.length}):`)
          children.forEach((c) => lines.push(`  - ${fmtNode(c)}`))
        }

        // Siblings (adaptive: more for deep nodes, fewer for shallow)
        const siblingLimit = depth >= 2 ? 8 : 5
        const shownSiblings = siblings.slice(0, siblingLimit)
        if (shownSiblings.length > 0) {
          lines.push('')
          lines.push(
            `Hermanos (${shownSiblings.length}${siblings.length > siblingLimit ? ` de ${siblings.length}` : ''}):`
          )
          shownSiblings.forEach((s) => lines.push(`  - ${fmtNode(s, 60)}`))
        }

        // Instructions
        lines.push('')
        if (natureHint) {
          lines.push(natureHint)
        } else {
          lines.push('Describe qué es y para qué sirve este elemento en el contexto del proyecto.')
        }
        lines.push(
          'Responde SOLO con la descripción, sin títulos, sin comillas, sin formato adicional. En español.'
        )

        const result = await aiService.complete(lines.join('\n'), {
          temperature: 0.4,
          maxTokens: 250,
          timeout: 15_000,
        })

        if (!result.success || !result.content) {
          return { success: false, error: result.error || 'La IA no generó contenido' }
        }

        const description = result.content.trim()
        return { success: true, description }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error al generar descripción',
        }
      }
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_EXPORT_SAMPLE,
    async (_event, projectId: string, limit = 10) => {
      try {
        const allFeatures = FeatureService.list(projectId)
        if (allFeatures.length === 0) {
          return { success: false, error: 'El proyecto no tiene elementos' }
        }
        const sample = allFeatures.slice(0, limit)
        const csv = featuresToCsv(sample, allFeatures)
        return { success: true, csv, count: sample.length }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )
}

function escapeCsvField(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

function featuresToCsv(sample: LocalFeature[], allFeatures: LocalFeature[]): string {
  const headers = [
    'nombre',
    'descripcion',
    'modulo',
    'naturaleza',
    'estado',
    'prioridad',
    'keywords',
  ]
  const parentMap = new Map(allFeatures.map((f) => [f.id, f.name]))

  const rows = sample.map((f) => {
    const parentName = f.parentFeatureId ? parentMap.get(f.parentFeatureId) || '' : ''
    const prioridad = (f.metadata?.prioridad || f.metadata?.priority || '') as string
    return [
      escapeCsvField(f.name),
      escapeCsvField(f.description || ''),
      escapeCsvField(parentName),
      escapeCsvField(f.nature || ''),
      escapeCsvField(f.status || ''),
      escapeCsvField(prioridad),
      escapeCsvField((f.keywords || []).join(',')),
    ].join(',')
  })

  return [headers.join(','), ...rows].join('\n')
}
