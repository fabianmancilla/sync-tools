import { BrowserWindow } from 'electron'
import { FeatureService } from '../../feature.service'
import { ProjectService } from '../../project.service'
import { CopilotMemoryService } from './copilot-memory.service'
import { FeatureNotesService } from '../../feature-notes.service'
import { CommentService } from '../../comment.service'
import { GapAnalysisService } from '../../gap-analysis.service'
import { RiskAnalysisService } from '../../risk-analysis.service'
import { ActivityService } from '../../activity.service'
import { FeatureBriefService } from '../../feature-brief.service'
import { DependencyAnalysisService } from '../../dependency-analysis.service'
import { FeatureKeywordsService } from '../../feature-keywords.service'
import { FeatureDecompositionService } from '../feature-decomposition.service'
import { IPC_CHANNELS } from '../../../../../shared/constants/ipc-channels'
import {
  buildFeatureTree,
  findNodeInTree,
  getAncestorChain,
  countDescendants,
} from '../../../../../shared/lib/feature-tree'
import { getHierarchyLevel } from '../../../../../shared/constants/hierarchy.constants'
import type {
  CopilotToolDefinition,
  CopilotToolCall,
  CopilotToolResult,
} from '../../../../../shared/types/copilot.types'
import type { NodeNature } from '../../../../../shared/constants/nature.constants'
import type { LocalFeature } from '../../../../../shared/types/feature.types'
import type { FeatureTreeNode } from '../../../../../shared/lib/feature-tree'

// Simple per-turn cache to avoid redundant FeatureService.list() calls
let _cachedFeatures: { projectId: string; features: LocalFeature[]; ts: number } | null = null
const CACHE_TTL = 30_000

function getCachedFeatures(projectId: string): LocalFeature[] {
  if (
    _cachedFeatures &&
    _cachedFeatures.projectId === projectId &&
    Date.now() - _cachedFeatures.ts < CACHE_TTL
  ) {
    return _cachedFeatures.features
  }
  const features = FeatureService.list(projectId)
  _cachedFeatures = { projectId, features, ts: Date.now() }
  return features
}

export function invalidateFeatureCache(): void {
  _cachedFeatures = null
}

export const COPILOT_TOOLS: CopilotToolDefinition[] = [
  {
    name: 'list_features',
    description:
      'Lista elementos del proyecto. Con parentId filtra hijos directos. Con query busca por nombre/descripcion/keywords.',
    parameters: {
      parentId: {
        type: 'string',
        description: 'ID del padre para filtrar hijos directos',
        required: false,
      },
      query: {
        type: 'string',
        description: 'Texto a buscar en nombre, descripcion o keywords',
        required: false,
      },
      limit: {
        type: 'number',
        description: 'Maximo de resultados (default 50, max 100)',
        required: false,
      },
    },
  },
  {
    name: 'get_feature',
    description:
      'Detalle completo de un elemento: descripcion, estado, naturaleza, keywords, hijos, hermanos y notas.',
    parameters: {
      featureId: { type: 'string', description: 'ID del elemento', required: true },
    },
  },
  {
    name: 'create_feature',
    description:
      'Crea un nuevo elemento. Usa parentFeatureId para crearlo dentro de un modulo/vista.',
    parameters: {
      name: { type: 'string', description: 'Nombre del elemento', required: true },
      description: { type: 'string', description: 'Descripcion', required: false },
      parentFeatureId: { type: 'string', description: 'ID del padre', required: false },
      nature: {
        type: 'string',
        description: 'Naturaleza',
        required: false,
        enum: ['pantalla', 'componente', 'accion', 'flujo', 'estado', 'regla'],
      },
    },
  },
  {
    name: 'update_feature',
    description: 'Actualiza un elemento. Solo incluye los campos a cambiar.',
    parameters: {
      featureId: { type: 'string', description: 'ID del elemento', required: true },
      name: { type: 'string', description: 'Nuevo nombre', required: false },
      description: { type: 'string', description: 'Nueva descripcion', required: false },
      status: {
        type: 'string',
        description: 'Nuevo estado',
        required: false,
        enum: ['pending', 'active', 'completed', 'paused'],
      },
      nature: {
        type: 'string',
        description: 'Nueva naturaleza',
        required: false,
        enum: ['pantalla', 'componente', 'accion', 'flujo', 'estado', 'regla'],
      },
    },
  },
  {
    name: 'delete_feature',
    description: 'Elimina un elemento. Requiere confirmacion del usuario.',
    parameters: {
      featureId: { type: 'string', description: 'ID del elemento a eliminar', required: true },
    },
  },
  {
    name: 'get_project_summary',
    description:
      'Resumen general del proyecto completo: estadisticas, estado y modulos principales. Usar cuando pidan "resumen del proyecto", "como va el proyecto" o estado general.',
    parameters: {},
  },
  {
    name: 'get_branch',
    description:
      'Subarbol jerarquico: ancestros + descendientes. Ideal para explorar modulos o vistas.',
    parameters: {
      featureId: { type: 'string', description: 'ID del elemento raiz', required: true },
      maxDepth: {
        type: 'number',
        description: 'Profundidad maxima (default 2, max 3)',
        required: false,
      },
    },
  },
  {
    name: 'save_memory',
    description:
      'Guarda un dato importante sobre el proyecto en memoria persistente. Las memorias existentes aparecen en el contexto del sistema.',
    parameters: {
      key: {
        type: 'string',
        description: 'Clave semantica (ej: "tech_stack", "module:auth")',
        required: true,
      },
      content: { type: 'string', description: 'Contenido a guardar', required: true },
    },
  },
  {
    name: 'add_note',
    description: 'Agrega una nota a un elemento. Las notas existentes se incluyen en get_feature.',
    parameters: {
      featureId: { type: 'string', description: 'ID del elemento', required: true },
      content: { type: 'string', description: 'Contenido de la nota', required: true },
    },
  },
  {
    name: 'add_comment',
    description:
      'Agrega un comentario a un elemento. Para discusiones y decisiones (diferente a notas que son metadata breve).',
    parameters: {
      featureId: { type: 'string', description: 'ID del elemento', required: true },
      text: {
        type: 'string',
        description: 'Texto del comentario (soporta markdown básico)',
        required: true,
      },
      parentCommentId: {
        type: 'string',
        description: 'ID del comentario padre para responder (opcional)',
        required: false,
      },
    },
  },
  {
    name: 'analyze_gaps',
    description:
      'Analiza la estructura del proyecto para detectar huecos, desbalances y patrones faltantes. Retorna lista priorizada de sugerencias.',
    parameters: {
      skipAI: {
        type: 'boolean',
        description: 'Omitir analisis semantico con IA (solo heuristicas)',
        required: false,
      },
    },
  },
  {
    name: 'get_risk_analysis',
    description:
      'Analiza riesgo por elemento. Retorna top features por score con explicacion de factores (complejidad, actividad, cobertura).',
    parameters: {
      limit: {
        type: 'number',
        description: 'Max resultados (default 10, max 30)',
        required: false,
      },
    },
  },
  {
    name: 'get_activity_summary',
    description:
      'Resumen de actividad del proyecto en un periodo. Muestra que cambio, quien lo hizo y cuales elementos son mas activos.',
    parameters: {
      days: {
        type: 'number',
        description: 'Periodo en dias hacia atras (default 7, max 90)',
        required: false,
      },
      featureId: {
        type: 'string',
        description: 'Filtrar actividad de un elemento especifico',
        required: false,
      },
    },
  },
  {
    name: 'generate_docs',
    description:
      'Genera documentacion detallada (Feature Brief) de UN modulo o vista especifica. Requiere featureId. NO usar para resumen general del proyecto (usar get_project_summary).',
    parameters: {
      featureId: {
        type: 'string',
        description: 'ID del elemento (modulo o vista) a documentar',
        required: true,
      },
    },
  },
  {
    name: 'get_dependencies',
    description:
      'Detecta relaciones entre elementos por commits compartidos, co-cambios temporales y contexto semantico.',
    parameters: {
      featureId: {
        type: 'string',
        description: 'ID del elemento para ver sus dependencias (opcional, sin el muestra todas)',
        required: false,
      },
      minScore: { type: 'number', description: 'Score minimo 0-1 (default 0.3)', required: false },
      limit: {
        type: 'number',
        description: 'Max resultados (default 20, max 50)',
        required: false,
      },
    },
  },
  // --- OPERACIONES ---
  {
    name: 'move_feature',
    description:
      'Mueve un elemento a otro padre o cambia su posicion entre hermanos. No se pueden mover nodos reservados (Global, Shared).',
    parameters: {
      featureId: { type: 'string', description: 'ID del elemento a mover', required: true },
      newParentId: {
        type: 'string',
        description: 'ID del nuevo padre (omitir para mover a raiz)',
        required: false,
      },
      newPosition: {
        type: 'number',
        description: 'Posicion entre hermanos (0=primero)',
        required: false,
      },
    },
  },
  {
    name: 'bulk_create',
    description:
      'Crea multiples elementos de una vez dentro del mismo padre. Ideal para scaffolding rapido de modulos, vistas o acciones. Max 15 items.',
    parameters: {
      parentFeatureId: {
        type: 'string',
        description: 'ID del padre donde crear los elementos (omitir para crear en raiz)',
        required: false,
      },
      items: {
        type: 'array',
        description: 'Lista de elementos: [{name, nature?, description?}]',
        required: true,
      },
    },
  },
  {
    name: 'bulk_update_status',
    description:
      'Cambia el estado de un elemento y todos sus descendientes recursivamente. Util para cerrar modulos completos o reactivar ramas.',
    parameters: {
      featureId: { type: 'string', description: 'ID del elemento raiz', required: true },
      status: {
        type: 'string',
        description: 'Nuevo estado',
        required: true,
        enum: ['pending', 'active', 'completed', 'paused'],
      },
      includeRoot: {
        type: 'boolean',
        description: 'Incluir el elemento raiz en el cambio (default true)',
        required: false,
      },
    },
  },
  {
    name: 'update_keywords',
    description:
      'Gestiona keywords de un elemento para commit tracking. Soporta set (reemplazar), add (agregar) y remove (quitar).',
    parameters: {
      featureId: { type: 'string', description: 'ID del elemento', required: true },
      keywords: { type: 'array', description: 'Lista de keywords', required: true },
      mode: {
        type: 'string',
        description: 'Operacion: set (default), add, remove',
        required: false,
        enum: ['set', 'add', 'remove'],
      },
    },
  },
  {
    name: 'generate_keywords',
    description:
      'Genera keywords y patterns automaticamente con IA (o heuristicas si no hay IA). Actualiza el elemento directamente.',
    parameters: {
      featureId: { type: 'string', description: 'ID del elemento', required: true },
      apply: {
        type: 'boolean',
        description: 'Aplicar keywords generados al elemento (default true)',
        required: false,
      },
    },
  },
  {
    name: 'decompose_feature',
    description:
      'Descompone un elemento en subtareas usando IA. Analiza el contexto y sugiere hijos con naturaleza, descripcion y esfuerzo estimado. Opcionalmente los crea.',
    parameters: {
      featureId: { type: 'string', description: 'ID del elemento a descomponer', required: true },
      autoCreate: {
        type: 'boolean',
        description: 'Crear los hijos sugeridos automaticamente (default false, solo sugiere)',
        required: false,
      },
    },
  },
  {
    name: 'bulk_delete',
    description:
      'Elimina multiples elementos de una vez. Requiere confirmacion del usuario. FK CASCADE elimina hijos, notas y comentarios asociados.',
    parameters: {
      featureIds: {
        type: 'array',
        description: 'Lista de IDs a eliminar. Max 50.',
        required: true,
      },
    },
  },
  {
    name: 'duplicate_branch',
    description:
      'Duplica un elemento y toda su estructura de hijos. Crea copias con "(copia)" en el nombre. Ideal para replicar estructuras de modulos similares.',
    parameters: {
      featureId: { type: 'string', description: 'ID del elemento a duplicar', required: true },
      newParentId: {
        type: 'string',
        description: 'ID del padre destino (default: mismo padre)',
        required: false,
      },
      newName: {
        type: 'string',
        description: 'Nuevo nombre para la raiz (default: "Nombre (copia)")',
        required: false,
      },
    },
  },
  {
    name: 'run_pipeline',
    description:
      'Ejecuta una receta predefinida de multiples pasos. Pipelines: full_analysis (analisis completo), scaffold_module (crear estructura), documentation (generar docs), enrichment (completar datos), diagnostic (diagnostico de salud).',
    parameters: {
      pipelineId: {
        type: 'string',
        description: 'ID del pipeline a ejecutar',
        required: true,
        enum: ['full_analysis', 'scaffold_module', 'documentation', 'enrichment', 'diagnostic'],
      },
      featureId: {
        type: 'string',
        description: 'ID del elemento objetivo (requerido para algunos pipelines)',
        required: false,
      },
    },
  },
  {
    name: 'generate_document',
    description:
      'Genera un documento Markdown en la carpeta del proyecto. Tipos: prd, tech-spec, user-stories, api-spec, module-brief. Requiere carpeta vinculada.',
    parameters: {
      docType: {
        type: 'string',
        description: 'Tipo de documento',
        required: true,
        enum: ['prd', 'tech-spec', 'user-stories', 'api-spec', 'module-brief'],
      },
      moduleId: {
        type: 'string',
        description: 'ID del modulo (requerido para module-brief)',
        required: false,
      },
      includeAI: {
        type: 'boolean',
        description: 'Enriquecer con IA (default true)',
        required: false,
      },
    },
  },
  {
    name: 'analyze_mockup',
    description:
      'Analiza una imagen mockup con vision IA para inferir elementos UI. Requiere carpeta vinculada con mockups importados.',
    parameters: {
      imagePath: {
        type: 'string',
        description: 'Ruta absoluta de la imagen a analizar',
        required: true,
      },
      parentFeatureId: {
        type: 'string',
        description: 'ID del padre donde crear los elementos',
        required: false,
      },
      autoCreate: {
        type: 'boolean',
        description: 'Crear elementos automaticamente en DB (default false)',
        required: false,
      },
    },
  },
]

function notifyDataChanged(
  projectId: string,
  action: 'create' | 'update' | 'delete',
  featureId?: string
): void {
  BrowserWindow.getAllWindows().forEach((w) => {
    try {
      if (!w.isDestroyed()) {
        w.webContents.send(IPC_CHANNELS.COPILOT_DATA_CHANGED, { projectId, action, featureId })
      }
    } catch {
      // Window may have been destroyed between check and send
    }
  })
}

// --- Fuzzy matching utilities for local model tolerance ---

/** Common tool name confusions: wrong name → correct name */
const TOOL_NAME_ALIASES: Record<string, string> = {
  // list_features aliases (includes former search_features)
  get_features: 'list_features',
  list_feature: 'list_features',
  search_features: 'list_features',
  search_feature: 'list_features',
  search: 'list_features',
  find_features: 'list_features',
  find_feature: 'list_features',
  list_modules: 'list_features',
  list_module: 'list_features',
  get_modules: 'list_features',
  list_elements: 'list_features',
  list_items: 'list_features',
  // get_feature aliases
  get_detail: 'get_feature',
  feature_detail: 'get_feature',
  // get_project_summary aliases
  get_summary: 'get_project_summary',
  project_summary: 'get_project_summary',
  summary: 'get_project_summary',
  resumen: 'get_project_summary',
  resumen_proyecto: 'get_project_summary',
  // get_branch aliases
  get_tree: 'get_branch',
  get_subtree: 'get_branch',
  branch: 'get_branch',
  // CRUD aliases
  create: 'create_feature',
  update: 'update_feature',
  delete: 'delete_feature',
  remove_feature: 'delete_feature',
  // add_note aliases
  save_note: 'add_note',
  create_note: 'add_note',
  new_note: 'add_note',
  // add_comment aliases
  comment: 'add_comment',
  create_comment: 'add_comment',
  new_comment: 'add_comment',
  save_comment: 'add_comment',
  // save_memory aliases
  store_memory: 'save_memory',
  remember: 'save_memory',
  // analyze_gaps aliases
  analyze_gap: 'analyze_gaps',
  gap_analysis: 'analyze_gaps',
  find_gaps: 'analyze_gaps',
  check_structure: 'analyze_gaps',
  // get_risk_analysis aliases
  analyze_risk: 'get_risk_analysis',
  analyze_risks: 'get_risk_analysis',
  risk_analysis: 'get_risk_analysis',
  get_risks: 'get_risk_analysis',
  check_risks: 'get_risk_analysis',
  get_risk: 'get_risk_analysis',
  // get_activity_summary aliases
  activity_summary: 'get_activity_summary',
  get_activity: 'get_activity_summary',
  activity: 'get_activity_summary',
  get_changes: 'get_activity_summary',
  recent_changes: 'get_activity_summary',
  recent_activity: 'get_activity_summary',
  // generate_docs aliases
  generate_doc: 'generate_docs',
  docs: 'generate_docs',
  generate_documentation: 'generate_docs',
  create_docs: 'generate_docs',
  feature_brief: 'generate_docs',
  generate_brief: 'generate_docs',
  // get_dependencies aliases
  get_related: 'get_dependencies',
  find_dependencies: 'get_dependencies',
  analyze_dependencies: 'get_dependencies',
  related_features: 'get_dependencies',
  dependencies: 'get_dependencies',
  get_relations: 'get_dependencies',
  // move_feature aliases
  move: 'move_feature',
  mover: 'move_feature',
  move_element: 'move_feature',
  reorder: 'move_feature',
  reorganize: 'move_feature',
  // bulk_create aliases
  create_many: 'bulk_create',
  create_multiple: 'bulk_create',
  crear_varios: 'bulk_create',
  scaffold: 'bulk_create',
  batch_create: 'bulk_create',
  // bulk_update_status aliases
  change_status_all: 'bulk_update_status',
  mark_all: 'bulk_update_status',
  update_all_status: 'bulk_update_status',
  cerrar_modulo: 'bulk_update_status',
  completar_todo: 'bulk_update_status',
  // update_keywords aliases
  set_keywords: 'update_keywords',
  add_keywords: 'update_keywords',
  remove_keywords: 'update_keywords',
  keywords: 'update_keywords',
  edit_keywords: 'update_keywords',
  // generate_keywords aliases
  auto_keywords: 'generate_keywords',
  generar_keywords: 'generate_keywords',
  infer_keywords: 'generate_keywords',
  suggest_keywords: 'generate_keywords',
  // decompose_feature aliases
  decompose: 'decompose_feature',
  descomponer: 'decompose_feature',
  break_down: 'decompose_feature',
  expand_feature: 'decompose_feature',
  suggest_subtasks: 'decompose_feature',
  // bulk_delete aliases
  delete_many: 'bulk_delete',
  delete_multiple: 'bulk_delete',
  eliminar_varios: 'bulk_delete',
  remove_many: 'bulk_delete',
  batch_delete: 'bulk_delete',
  // duplicate_branch aliases
  duplicate: 'duplicate_branch',
  copy_branch: 'duplicate_branch',
  duplicar: 'duplicate_branch',
  clonar: 'duplicate_branch',
  clone_feature: 'duplicate_branch',
  // run_pipeline aliases
  pipeline: 'run_pipeline',
  ejecutar_pipeline: 'run_pipeline',
  receta: 'run_pipeline',
  recipe: 'run_pipeline',
  // generate_document aliases
  create_document: 'generate_document',
  generar_documento: 'generate_document',
  write_document: 'generate_document',
  create_doc: 'generate_document',
  gen_doc: 'generate_document',
  // analyze_mockup aliases
  analizar_mockup: 'analyze_mockup',
  mockup_analysis: 'analyze_mockup',
  analyze_image: 'analyze_mockup',
  analizar_imagen: 'analyze_mockup',
  // Eliminated tools → redirect
  generate_description: 'get_feature',
  describe_feature: 'get_feature',
  get_memory: 'save_memory',
  get_notes: 'get_feature',
}

/** Levenshtein distance between two strings */
function levenshtein(a: string, b: string): number {
  const m = a.length,
    n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))
  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    }
  }
  return dp[m][n]
}

/**
 * Find the correct tool name with fuzzy matching.
 * Returns [resolvedName, wasFixed] tuple.
 */
function resolveToolName(name: string): [string, boolean] {
  const toolNames = COPILOT_TOOLS.map((t) => t.name)

  // 1. Exact match
  if (toolNames.includes(name)) return [name, false]

  // 2. Case-insensitive match
  const lower = name.toLowerCase()
  const ciMatch = toolNames.find((t) => t.toLowerCase() === lower)
  if (ciMatch) return [ciMatch, true]

  // 3. Alias map
  const alias = TOOL_NAME_ALIASES[lower]
  if (alias && toolNames.includes(alias)) return [alias, true]

  // 4. Levenshtein distance <= 2
  let bestMatch = ''
  let bestDist = Infinity
  for (const t of toolNames) {
    const dist = levenshtein(lower, t)
    if (dist < bestDist) {
      bestDist = dist
      bestMatch = t
    }
  }
  if (bestDist <= 2) return [bestMatch, true]

  return [name, false]
}

/** Strip accents from a string (á→a, é→e, etc.) */
function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

/**
 * Normalize an enum value: lowercase + strip accents.
 * Returns the matched enum value if found, or null.
 */
function normalizeEnumValue(value: string, allowed: string[]): string | null {
  const normalized = stripAccents(value.toLowerCase().trim())
  for (const v of allowed) {
    if (stripAccents(v.toLowerCase()) === normalized) return v
  }
  return null
}

function validateToolArgs(toolCall: CopilotToolCall): string | null {
  // Resolve tool name with fuzzy matching
  const [resolvedName, nameWasFixed] = resolveToolName(toolCall.name)
  if (nameWasFixed) {
    toolCall.name = resolvedName
  }

  const toolDef = COPILOT_TOOLS.find((t) => t.name === toolCall.name)
  if (!toolDef) {
    const suggestions = COPILOT_TOOLS.map((t) => t.name).join(', ')
    return `Herramienta desconocida: "${toolCall.name}". Herramientas disponibles: ${suggestions}`
  }

  const missing: string[] = []
  for (const [paramName, paramDef] of Object.entries(toolDef.parameters)) {
    if (
      paramDef.required &&
      (toolCall.arguments[paramName] === undefined || toolCall.arguments[paramName] === '')
    ) {
      missing.push(paramName)
    }
  }
  if (missing.length > 0) {
    return `Argumentos faltantes para ${toolCall.name}: ${missing.join(', ')}. Formato: {"name":"${toolCall.name}","arguments":{${missing.map((m) => `"${m}":"..."`).join(',')}}}`
  }

  // Validate and auto-correct enum values
  for (const [paramName, paramDef] of Object.entries(toolDef.parameters)) {
    const value = toolCall.arguments[paramName]
    if (value !== undefined && paramDef.enum && typeof value === 'string') {
      if (!paramDef.enum.includes(value)) {
        const corrected = normalizeEnumValue(value, paramDef.enum)
        if (corrected) {
          // Auto-correct the value
          toolCall.arguments[paramName] = corrected
        } else {
          return `Valor inválido para ${paramName}: "${value}". Valores permitidos: ${paramDef.enum.join(', ')}`
        }
      }
    }
  }

  return null
}

export async function executeTool(
  toolCall: CopilotToolCall,
  projectId: string
): Promise<CopilotToolResult> {
  // Validate arguments before execution
  const validationError = validateToolArgs(toolCall)
  if (validationError) {
    return { success: false, result: null, error: validationError }
  }

  try {
    switch (toolCall.name) {
      case 'list_features': {
        const all = getCachedFeatures(projectId)
        const parentId = toolCall.arguments.parentId as string | undefined
        const query = (toolCall.arguments.query as string | undefined)?.toLowerCase()
        const limit = Math.min(Number(toolCall.arguments.limit) || 50, 100)
        let filtered = parentId ? all.filter((f) => f.parentFeatureId === parentId) : all
        if (query) {
          filtered = filtered.filter(
            (f) =>
              f.name.toLowerCase().includes(query) ||
              f.description?.toLowerCase().includes(query) ||
              f.keywords.some((k) => k.toLowerCase().includes(query))
          )
        }
        const total = filtered.length
        const page = filtered.slice(0, limit)
        return {
          success: true,
          result: {
            items: page.map((f) => ({
              id: f.id,
              name: f.name,
              status: f.status,
              nature: f.nature || null,
              progress: f.progress,
              description: f.description?.substring(0, 80) || '',
              parentFeatureId: f.parentFeatureId || null,
              childCount: all.filter((c) => c.parentFeatureId === f.id).length,
            })),
            total,
            ...(total > limit ? { truncated: true, showing: limit } : {}),
          },
        }
      }

      case 'get_feature': {
        const feature = FeatureService.get(projectId, toolCall.arguments.featureId as string)
        if (!feature) return { success: false, result: null, error: 'Elemento no encontrado' }
        const all = getCachedFeatures(projectId)
        const children = all.filter((f) => f.parentFeatureId === feature.id)
        const ancestors = getAncestorChain(all, feature.id)
        const depth = ancestors.length
        const level = getHierarchyLevel(depth)
        const breadcrumb = ancestors
          .map((a, i) => `${getHierarchyLevel(i).displayName} ${a.name}`)
          .join(' > ')
        return {
          success: true,
          result: {
            id: feature.id,
            name: feature.name,
            description: feature.description,
            status: feature.status,
            nature: feature.nature || null,
            level: level.displayName,
            depth,
            breadcrumb: breadcrumb || '(raiz)',
            progress: feature.progress,
            keywords: feature.keywords,
            parentFeatureId: feature.parentFeatureId || null,
            commitCount: feature.commits?.length || 0,
            childrenTotal: children.length,
            children: children.slice(0, 20).map((c) => ({
              id: c.id,
              name: c.name,
              status: c.status,
              nature: c.nature || null,
              description: c.description?.substring(0, 120) || '',
              childCount: all.filter((f) => f.parentFeatureId === c.id).length,
            })),
            siblings: all
              .filter((f) => f.parentFeatureId === feature.parentFeatureId && f.id !== feature.id)
              .slice(0, 8)
              .map((s) => ({ name: s.name, nature: s.nature || null, status: s.status })),
            notes: FeatureNotesService.list(projectId, feature.id)
              .slice(0, 5)
              .map((n) => ({ content: n.content, source: n.source, createdAt: n.createdAt })),
          },
        }
      }

      // search_features merged into list_features (query param)

      case 'create_feature': {
        const name = toolCall.arguments.name as string
        if (!name) return { success: false, result: null, error: 'El nombre es requerido' }
        const created = FeatureService.create(
          projectId,
          {
            name,
            description: (toolCall.arguments.description as string) || '',
            keywords: [name.toLowerCase()],
            parentFeatureId: toolCall.arguments.parentFeatureId as string | undefined,
            nature: toolCall.arguments.nature as NodeNature | undefined,
          },
          { actor: 'copilot' }
        )
        invalidateFeatureCache()
        notifyDataChanged(projectId, 'create', created.id)
        return { success: true, result: { id: created.id, name: created.name } }
      }

      case 'update_feature': {
        const featureId = toolCall.arguments.featureId as string
        if (!featureId) return { success: false, result: null, error: 'El ID es requerido' }
        const updates: Record<string, unknown> = {}
        for (const key of ['name', 'description', 'status', 'nature']) {
          if (toolCall.arguments[key] !== undefined) {
            updates[key] = toolCall.arguments[key]
          }
        }
        const updated = FeatureService.update(projectId, featureId, updates, { actor: 'copilot' })
        if (!updated) return { success: false, result: null, error: 'Elemento no encontrado' }
        invalidateFeatureCache()
        notifyDataChanged(projectId, 'update', featureId)
        return {
          success: true,
          result: { id: updated.id, name: updated.name, status: updated.status },
        }
      }

      case 'delete_feature': {
        const featureId = toolCall.arguments.featureId as string
        if (!featureId) return { success: false, result: null, error: 'El ID es requerido' }
        const feature = FeatureService.get(projectId, featureId)
        if (!feature) return { success: false, result: null, error: 'Elemento no encontrado' }
        const deleted = FeatureService.delete(projectId, featureId, 'copilot')
        if (deleted) {
          invalidateFeatureCache()
          notifyDataChanged(projectId, 'delete', featureId)
        }
        return { success: true, result: { deleted, name: feature.name } }
      }

      case 'get_project_summary': {
        const project = ProjectService.get(projectId)
        if (!project) return { success: false, result: null, error: 'Proyecto no encontrado' }
        const features = getCachedFeatures(projectId)
        const modules = features.filter((f) => !f.parentFeatureId)
        return {
          success: true,
          result: {
            projectName: project.name,
            totalFeatures: features.length,
            moduleCount: modules.length,
            byStatus: {
              pending: features.filter((f) => f.status === 'pending').length,
              active: features.filter((f) => f.status === 'active').length,
              completed: features.filter((f) => f.status === 'completed').length,
              paused: features.filter((f) => f.status === 'paused').length,
            },
            modules: modules.map((m) => ({
              id: m.id,
              name: m.name,
              status: m.status,
              childCount: features.filter((f) => f.parentFeatureId === m.id).length,
            })),
          },
        }
      }

      case 'get_branch': {
        const featureId = toolCall.arguments.featureId as string
        const maxDepth = Math.min((toolCall.arguments.maxDepth as number) || 2, 3)
        const all = getCachedFeatures(projectId)
        const tree = buildFeatureTree(all)
        const node = findNodeInTree(tree, featureId)
        if (!node) return { success: false, result: null, error: 'Elemento no encontrado' }

        const ancestors = getAncestorChain(all, featureId)
        const breadcrumb =
          ancestors.length > 0
            ? ancestors.map((a, i) => `${getHierarchyLevel(i).displayName} ${a.name}`).join(' > ')
            : '(raiz)'

        function serializeBranch(n: FeatureTreeNode, currentDepth: number): unknown {
          return {
            id: n.feature.id,
            name: n.feature.name,
            level: n.level.displayName,
            nature: n.feature.nature || null,
            status: n.feature.status,
            description: n.feature.description?.substring(0, 120) || '',
            childCount: n.children.length,
            children:
              currentDepth < maxDepth
                ? n.children.map((c) => serializeBranch(c, currentDepth + 1))
                : undefined,
          }
        }

        return {
          success: true,
          result: {
            breadcrumb,
            totalDescendants: countDescendants(node),
            root: serializeBranch(node, 0),
          },
        }
      }

      // generate_description eliminated — use get_feature (includes siblings) + update_feature

      case 'save_memory': {
        const key = toolCall.arguments.key as string
        const content = toolCall.arguments.content as string
        CopilotMemoryService.set(projectId, key, content)
        return { success: true, result: { key, saved: true } }
      }

      // get_memory eliminated — memories already in system prompt context

      case 'add_note': {
        const featureId = toolCall.arguments.featureId as string
        const content = toolCall.arguments.content as string
        const feature = FeatureService.get(projectId, featureId)
        if (!feature) return { success: false, result: null, error: 'Elemento no encontrado' }
        const note = FeatureNotesService.create(projectId, featureId, content, 'copilot')
        return { success: true, result: { noteId: note.id, featureName: feature.name } }
      }

      case 'add_comment': {
        const featureId = toolCall.arguments.featureId as string
        const text = toolCall.arguments.text as string
        const parentCommentId = (toolCall.arguments.parentCommentId as string) || undefined
        const feature = FeatureService.get(projectId, featureId)
        if (!feature) return { success: false, result: null, error: 'Elemento no encontrado' }
        const comment = CommentService.create({
          projectId,
          featureId,
          text,
          parentCommentId: parentCommentId ?? null,
          source: 'copilot',
        })
        return { success: true, result: { commentId: comment.id, featureName: feature.name } }
      }

      // get_notes eliminated — notes already in get_feature response

      case 'analyze_gaps': {
        const skipAI = toolCall.arguments.skipAI === true
        const result = await GapAnalysisService.analyze(projectId, skipAI)
        if (!result.success) {
          return { success: false, result: null, error: result.error }
        }
        const issuesSummary = result.issues.slice(0, 15).map((issue) => ({
          type: issue.type,
          severity: issue.severity,
          feature: issue.featureName,
          breadcrumb: issue.breadcrumb,
          message: issue.message,
          suggestion: issue.suggestion,
        }))
        return {
          success: true,
          result: {
            totalIssues: result.stats.totalIssues,
            bySeverity: result.stats.bySeverity,
            aiEnhanced: result.aiEnhanced,
            issues: issuesSummary,
            ...(result.stats.totalIssues > 15 ? { truncated: true, showing: 15 } : {}),
          },
        }
      }

      case 'get_risk_analysis': {
        const limit = Math.min(Math.max(Number(toolCall.arguments.limit) || 10, 1), 30)
        const riskResult = await RiskAnalysisService.analyze(projectId)
        if (!riskResult.success) {
          return { success: false, result: null, error: riskResult.error }
        }
        const topScores = riskResult.scores
          .sort((a, b) => b.score - a.score)
          .slice(0, limit)
          .map((s) => ({
            name: s.featureName,
            breadcrumb: s.breadcrumb,
            category: s.category,
            score: Math.round(s.score * 100),
            explanation: s.explanation,
          }))
        return {
          success: true,
          result: {
            totalAnalyzed: riskResult.stats.totalAnalyzed,
            byCategory: riskResult.stats.byCategory,
            averageScore: Math.round(riskResult.stats.averageScore * 100),
            topRisks: topScores,
            ...(riskResult.scores.length > limit ? { truncated: true, showing: limit } : {}),
          },
        }
      }

      case 'get_activity_summary': {
        const days = Math.min(Math.max(Number(toolCall.arguments.days) || 7, 1), 90)
        const featureId = toolCall.arguments.featureId as string | undefined
        const endDate = new Date().toISOString()
        const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()

        let events: import('../../../../../shared/types/activity.types').ActivityEvent[]
        let featureContext: { name: string; breadcrumb: string } | undefined

        if (featureId) {
          const feature = FeatureService.get(projectId, featureId)
          if (!feature) return { success: false, result: null, error: 'Elemento no encontrado' }
          const allFeatures = getCachedFeatures(projectId)
          const ancestors = getAncestorChain(allFeatures, featureId)
          const breadcrumb =
            ancestors.length > 0
              ? ancestors.map((a, i) => `${getHierarchyLevel(i).displayName} ${a.name}`).join(' > ')
              : '(raiz)'
          featureContext = { name: feature.name, breadcrumb }
          events = ActivityService.getByFeature(projectId, featureId).filter(
            (e) => e.createdAt >= startDate && e.createdAt <= endDate
          )
        } else {
          events = ActivityService.getByDateRange(projectId, startDate, endDate)
        }

        // Aggregate by action type
        const byActionType: Record<string, number> = {}
        for (const e of events) {
          byActionType[e.actionType] = (byActionType[e.actionType] || 0) + 1
        }

        // Aggregate by actor
        const byActor: Record<string, number> = {}
        for (const e of events) {
          byActor[e.actor] = (byActor[e.actor] || 0) + 1
        }

        // Most active features (top 10)
        const featureCounts: Record<string, { name: string; count: number }> = {}
        for (const e of events) {
          if (e.featureId && e.featureName) {
            if (!featureCounts[e.featureId]) {
              featureCounts[e.featureId] = { name: e.featureName, count: 0 }
            }
            featureCounts[e.featureId].count++
          }
        }
        const mostActive = Object.values(featureCounts)
          .sort((a, b) => b.count - a.count)
          .slice(0, 10)

        // Recent events (last 10)
        const recentEvents = events.slice(0, 10).map((e) => ({
          action: e.actionType,
          feature: e.featureName || '(sin elemento)',
          actor: e.actor,
          date: e.createdAt.substring(0, 10),
        }))

        return {
          success: true,
          result: {
            period: `ultimos ${days} dias`,
            totalEvents: events.length,
            byActionType,
            byActor,
            mostActiveFeatures: mostActive,
            recentEvents,
            ...(featureContext ? { feature: featureContext } : {}),
          },
        }
      }

      case 'generate_docs': {
        const featureId = toolCall.arguments.featureId as string
        if (!featureId) return { success: false, result: null, error: 'featureId es requerido' }

        const briefResult = await FeatureBriefService.generate({ projectId, featureId })
        if (!briefResult.success) {
          return {
            success: false,
            result: null,
            error: briefResult.error || 'Error al generar documentacion',
          }
        }

        return {
          success: true,
          result: {
            markdown: briefResult.markdown,
            metadata: briefResult.metadata,
          },
        }
      }

      case 'get_dependencies': {
        const featureId = toolCall.arguments.featureId as string | undefined
        const minScore = Math.max(Math.min(Number(toolCall.arguments.minScore) || 0.3, 1), 0)
        const limit = Math.min(Math.max(Number(toolCall.arguments.limit) || 20, 1), 50)

        const depResult = await DependencyAnalysisService.analyze({
          projectId,
          featureId,
          minScore,
          skipAI: true,
        })

        if (!depResult.success) {
          return { success: false, result: null, error: depResult.error }
        }

        const deps = depResult.dependencies.slice(0, limit).map((d) => ({
          source: d.sourceName,
          target: d.targetName,
          type: d.type,
          strength: d.strength,
          score: Math.round(d.score * 100),
          evidence: {
            ...(d.evidence.sharedCommits ? { sharedCommits: d.evidence.sharedCommits } : {}),
            ...(d.evidence.coChangeCount ? { coChanges: d.evidence.coChangeCount } : {}),
            ...(d.evidence.sharedKeywords?.length ? { keywords: d.evidence.sharedKeywords } : {}),
            ...(d.evidence.reason ? { reason: d.evidence.reason } : {}),
          },
        }))

        return {
          success: true,
          result: {
            totalDependencies: depResult.stats.totalDependencies,
            byType: depResult.stats.byType,
            byStrength: depResult.stats.byStrength,
            dependencies: deps,
            ...(depResult.stats.totalDependencies > limit
              ? { truncated: true, showing: limit }
              : {}),
            ...(featureId ? { featureId } : {}),
          },
        }
      }

      case 'move_feature': {
        const featureId = toolCall.arguments.featureId as string
        if (!featureId) return { success: false, result: null, error: 'featureId es requerido' }

        const newParentId = (toolCall.arguments.newParentId as string | undefined) || null
        const newPosition = Number(toolCall.arguments.newPosition) || 0

        const moveResult = FeatureService.move(projectId, { featureId, newParentId, newPosition })
        invalidateFeatureCache()

        if (!moveResult.success) {
          return {
            success: false,
            result: null,
            error: moveResult.error || 'Error al mover elemento',
          }
        }

        const movedFeature = FeatureService.get(projectId, featureId)
        notifyDataChanged(projectId, 'update', featureId)

        return {
          success: true,
          result: {
            moved: true,
            featureId,
            name: movedFeature?.name,
            newParentId,
            newPosition,
          },
        }
      }

      case 'bulk_create': {
        const parentFeatureId = toolCall.arguments.parentFeatureId as string | undefined
        const items = toolCall.arguments.items as Array<{
          name: string
          nature?: NodeNature
          description?: string
        }>
        if (!items || !Array.isArray(items) || items.length === 0) {
          return {
            success: false,
            result: null,
            error: 'items es requerido (array de {name, nature?, description?})',
          }
        }
        if (items.length > 15) {
          return { success: false, result: null, error: 'Maximo 15 items por llamada' }
        }

        const created: Array<{ id: string; name: string }> = []
        const failed: Array<{ name: string; error: string }> = []

        for (const item of items) {
          if (!item.name || typeof item.name !== 'string') {
            failed.push({ name: String(item.name || '(sin nombre)'), error: 'name es requerido' })
            continue
          }
          try {
            const feature = FeatureService.create(
              projectId,
              {
                name: item.name.trim(),
                description: item.description || '',
                keywords: [item.name.toLowerCase().trim()],
                nature: item.nature || undefined,
                parentFeatureId: parentFeatureId || undefined,
              },
              { skipActivityLog: true, actor: 'copilot' }
            )
            created.push({ id: feature.id, name: feature.name })
          } catch (err) {
            failed.push({
              name: item.name,
              error: err instanceof Error ? err.message : 'Error desconocido',
            })
          }
        }

        invalidateFeatureCache()
        if (created.length > 0) {
          notifyDataChanged(projectId, 'create')
          ActivityService.log({
            projectId,
            actionType: 'import_completed',
            actor: 'copilot',
            changes: { created: created.length, failed: failed.length },
          })
        }

        return {
          success: true,
          result: {
            totalCreated: created.length,
            totalFailed: failed.length,
            created,
            ...(failed.length > 0 ? { failed } : {}),
          },
        }
      }

      case 'bulk_update_status': {
        const featureId = toolCall.arguments.featureId as string
        if (!featureId) return { success: false, result: null, error: 'featureId es requerido' }
        const status = toolCall.arguments.status as string
        if (!status) return { success: false, result: null, error: 'status es requerido' }
        const includeRoot = toolCall.arguments.includeRoot !== false

        const allFeatures = getCachedFeatures(projectId)
        const tree = buildFeatureTree(allFeatures)
        const node = findNodeInTree(tree, featureId)
        if (!node) return { success: false, result: null, error: 'Elemento no encontrado' }

        // Collect all descendant IDs
        const idsToUpdate: string[] = []
        if (includeRoot) idsToUpdate.push(featureId)
        const collectIds = (n: FeatureTreeNode) => {
          for (const child of n.children) {
            idsToUpdate.push(child.feature.id)
            collectIds(child)
          }
        }
        collectIds(node)

        let updated = 0
        let skipped = 0
        for (const id of idsToUpdate) {
          const f = allFeatures.find((feat) => feat.id === id)
          if (f && f.status === status) {
            skipped++
            continue
          }
          try {
            FeatureService.update(
              projectId,
              id,
              { status: status as 'pending' | 'active' | 'completed' | 'paused' },
              { actor: 'copilot' }
            )
            updated++
          } catch {
            skipped++
          }
        }

        invalidateFeatureCache()
        notifyDataChanged(projectId, 'update')

        return {
          success: true,
          result: {
            rootName: node.feature.name,
            status,
            updated,
            skipped,
            totalProcessed: idsToUpdate.length,
          },
        }
      }

      case 'update_keywords': {
        const featureId = toolCall.arguments.featureId as string
        if (!featureId) return { success: false, result: null, error: 'featureId es requerido' }
        const keywords = toolCall.arguments.keywords as string[]
        if (!keywords || !Array.isArray(keywords)) {
          return { success: false, result: null, error: 'keywords es requerido (array de strings)' }
        }
        const mode = (toolCall.arguments.mode as string) || 'set'

        const feature = FeatureService.get(projectId, featureId)
        if (!feature) return { success: false, result: null, error: 'Elemento no encontrado' }

        const normalize = (kws: string[]) => [
          ...new Set(kws.map((k) => k.toLowerCase().trim()).filter(Boolean)),
        ]

        let finalKeywords: string[]
        if (mode === 'add') {
          finalKeywords = normalize([...feature.keywords, ...keywords])
        } else if (mode === 'remove') {
          const toRemove = new Set(normalize(keywords))
          finalKeywords = feature.keywords.filter((k) => !toRemove.has(k.toLowerCase().trim()))
        } else {
          finalKeywords = normalize(keywords)
        }

        FeatureService.update(
          projectId,
          featureId,
          { keywords: finalKeywords },
          { actor: 'copilot' }
        )
        invalidateFeatureCache()
        notifyDataChanged(projectId, 'update', featureId)

        return {
          success: true,
          result: {
            featureId,
            name: feature.name,
            mode,
            keywords: finalKeywords,
            previousCount: feature.keywords.length,
            newCount: finalKeywords.length,
          },
        }
      }

      case 'generate_keywords': {
        const featureId = toolCall.arguments.featureId as string
        if (!featureId) return { success: false, result: null, error: 'featureId es requerido' }
        const apply = toolCall.arguments.apply !== false

        const feature = FeatureService.get(projectId, featureId)
        if (!feature) return { success: false, result: null, error: 'Elemento no encontrado' }

        const allFeatures = getCachedFeatures(projectId)
        const tree = buildFeatureTree(allFeatures)
        const node = findNodeInTree(tree, featureId)

        const generated = await FeatureKeywordsService.generate({
          name: feature.name,
          description: feature.description || undefined,
          nature: feature.nature || undefined,
          parentName: node
            ? allFeatures.find((f) => f.id === feature.parentFeatureId)?.name
            : undefined,
          depth: node?.depth ?? 0,
        })

        if (apply) {
          FeatureService.update(
            projectId,
            featureId,
            {
              keywords: generated.keywords,
              patterns: generated.patterns,
            },
            { actor: 'copilot' }
          )
          invalidateFeatureCache()
          notifyDataChanged(projectId, 'update', featureId)
        }

        return {
          success: true,
          result: {
            featureId,
            name: feature.name,
            applied: apply,
            keywords: generated.keywords,
            patterns: generated.patterns,
            ...(generated.reasoning ? { reasoning: generated.reasoning } : {}),
          },
        }
      }

      case 'decompose_feature': {
        const featureId = toolCall.arguments.featureId as string
        if (!featureId) return { success: false, result: null, error: 'featureId es requerido' }
        const autoCreate = toolCall.arguments.autoCreate === true

        const decomposer = FeatureDecompositionService.getInstance()
        const decomposition = await decomposer.decompose({ projectId, featureId })

        if (!decomposition) {
          return {
            success: false,
            result: null,
            error: 'No se pudo descomponer el elemento (requiere IA configurada)',
          }
        }

        if (!autoCreate) {
          return {
            success: true,
            result: {
              parentName: decomposition.parentFeatureName,
              confidence: Math.round(decomposition.confidence * 100),
              reasoning: decomposition.reasoning,
              subtasks: decomposition.subtasks.map((s) => ({
                name: s.name,
                description: s.description,
                nature: s.suggestedNature,
                effort: s.estimatedEffort,
              })),
              hint: 'Usa decompose_feature con autoCreate=true para crear estos elementos',
            },
          }
        }

        const createResult = await decomposer.createSubtasks({
          projectId,
          parentFeatureId: featureId,
          subtasks: decomposition.subtasks,
        })

        invalidateFeatureCache()
        notifyDataChanged(projectId, 'create')

        return {
          success: true,
          result: {
            parentName: decomposition.parentFeatureName,
            totalCreated: createResult.totalCreated,
            totalFailed: createResult.totalFailed,
            created: createResult.created.map((c) => ({ name: c.name })),
            ...(createResult.totalFailed > 0 ? { failed: createResult.failed } : {}),
          },
        }
      }

      case 'bulk_delete': {
        const featureIds = toolCall.arguments.featureIds as string[]
        if (!featureIds || !Array.isArray(featureIds) || featureIds.length === 0) {
          return { success: false, result: null, error: 'featureIds es requerido (array de IDs)' }
        }
        if (featureIds.length > 50) {
          return { success: false, result: null, error: 'Maximo 50 elementos por llamada' }
        }

        const deleted = FeatureService.deleteMany(projectId, featureIds, 'copilot')
        invalidateFeatureCache()
        notifyDataChanged(projectId, 'delete')

        return {
          success: true,
          result: {
            totalDeleted: deleted,
            totalRequested: featureIds.length,
          },
        }
      }

      case 'duplicate_branch': {
        const featureId = toolCall.arguments.featureId as string
        if (!featureId) return { success: false, result: null, error: 'featureId es requerido' }
        const newName = toolCall.arguments.newName as string | undefined
        const newParentId = toolCall.arguments.newParentId as string | undefined

        const allFeatures = getCachedFeatures(projectId)
        const tree = buildFeatureTree(allFeatures)
        const sourceNode = findNodeInTree(tree, featureId)
        if (!sourceNode) return { success: false, result: null, error: 'Elemento no encontrado' }

        const totalDesc = countDescendants(sourceNode)
        if (totalDesc > 50) {
          return {
            success: false,
            result: null,
            error: `La rama tiene ${totalDesc} descendientes (max 50)`,
          }
        }

        // Recursive duplication via DFS
        const created: Array<{ name: string }> = []
        const duplicateNode = (
          node: FeatureTreeNode,
          parentId: string | undefined,
          customName?: string
        ): void => {
          const f = node.feature
          const dupName = customName || f.name
          try {
            const dup = FeatureService.create(
              projectId,
              {
                name: dupName,
                description: f.description || '',
                keywords: [...f.keywords],
                nature: f.nature || undefined,
                metadata: f.metadata ? { ...f.metadata } : undefined,
                parentFeatureId: parentId,
              },
              { skipActivityLog: true, skipCommitCalculation: true, actor: 'copilot' }
            )
            created.push({ name: dupName })
            for (const child of node.children) {
              duplicateNode(child, dup.id)
            }
          } catch {
            /* skip failed nodes */
          }
        }

        const targetParentId = newParentId || sourceNode.feature.parentFeatureId || undefined
        const rootName = newName || `${sourceNode.feature.name} (copia)`
        duplicateNode(sourceNode, targetParentId, rootName)

        invalidateFeatureCache()
        notifyDataChanged(projectId, 'create')

        if (created.length > 0) {
          ActivityService.log({
            projectId,
            actionType: 'import_completed',
            actor: 'copilot',
            changes: { duplicated: created.length, source: sourceNode.feature.name },
          })
        }

        return {
          success: true,
          result: {
            sourceName: sourceNode.feature.name,
            newRootName: rootName,
            totalCreated: created.length,
          },
        }
      }

      case 'run_pipeline': {
        const { CopilotPipelineRunner } = await import('./copilot-pipelines')
        const pipelineId = toolCall.arguments.pipelineId as string
        if (!pipelineId) return { success: false, result: null, error: 'pipelineId es requerido' }
        const pipeline = CopilotPipelineRunner.getPipeline(
          pipelineId as import('../../../../../shared/types/copilot-pipeline.types').PipelineId
        )
        if (!pipeline)
          return {
            success: false,
            result: null,
            error: `Pipeline no encontrado: ${pipelineId}. Disponibles: full_analysis, scaffold_module, documentation, enrichment, diagnostic`,
          }
        return {
          success: true,
          result: {
            pipelineId,
            name: pipeline.name,
            description: pipeline.description,
            note: 'Pipeline ejecutado automaticamente via deteccion. Si quieres ejecutarlo explicitamente, el usuario puede escribir el trigger directamente.',
          },
        }
      }

      case 'generate_document': {
        const { DocGeneratorService } = await import('../../doc-generator.service')
        const docType = toolCall.arguments.docType as string
        if (!docType)
          return {
            success: false,
            result: null,
            error:
              'docType es requerido. Opciones: prd, tech-spec, user-stories, api-spec, module-brief',
          }

        const project = ProjectService.get(projectId)
        if (!project) return { success: false, result: null, error: 'Proyecto no encontrado' }
        if (!project.folderPath)
          return {
            success: false,
            result: null,
            error:
              'El proyecto no tiene una carpeta vinculada. El usuario debe vincular una carpeta primero desde la seccion de carpeta del proyecto.',
          }

        const result = await DocGeneratorService.generate({
          projectId,
          projectName: project.name,
          folderPath: project.folderPath,
          docType:
            docType as import('../../../../../shared/constants/project-folder.constants').DocType,
          moduleId: toolCall.arguments.moduleId as string | undefined,
          includeAI: toolCall.arguments.includeAI !== false,
        })

        if (!result.success)
          return {
            success: false,
            result: null,
            error: result.error || 'Error al generar documento',
          }
        return {
          success: true,
          result: {
            docType,
            filePath: result.relativePath,
            message: `Documento generado: ${result.relativePath}`,
          },
        }
      }

      case 'analyze_mockup': {
        const { MockupAnalysisService } = await import('../../mockup-analysis.service')
        const imagePath = toolCall.arguments.imagePath as string
        if (!imagePath)
          return {
            success: false,
            result: null,
            error: 'imagePath es requerido (ruta absoluta de la imagen)',
          }

        const analysisResult = await MockupAnalysisService.analyzeAndCreate({
          projectId,
          imagePath,
          parentFeatureId: toolCall.arguments.parentFeatureId as string | undefined,
          autoCreate: toolCall.arguments.autoCreate === true,
        })

        if (!analysisResult.success)
          return {
            success: false,
            result: null,
            error: analysisResult.error || 'Error al analizar mockup',
          }

        if (analysisResult.createdFeatureIds?.length) {
          invalidateFeatureCache()
          notifyDataChanged(projectId, 'create')
        }

        return {
          success: true,
          result: {
            elementsFound: analysisResult.elements?.length || 0,
            elements: analysisResult.elements?.map((e) => ({
              name: e.name,
              nature: e.nature,
              children: e.children?.length || 0,
            })),
            createdCount: analysisResult.createdFeatureIds?.length || 0,
          },
        }
      }

      default:
        return { success: false, result: null, error: `Herramienta desconocida: ${toolCall.name}` }
    }
  } catch (error) {
    return {
      success: false,
      result: null,
      error: error instanceof Error ? error.message : 'Error ejecutando herramienta',
    }
  }
}
