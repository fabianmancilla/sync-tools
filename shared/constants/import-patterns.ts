/**
 * Patrones unificados para detección de columnas CSV
 * Usado por CsvAnalyzerService y como fallback heurístico
 *
 * IMPORTANTE: Mantener sincronizado entre español e inglés
 */

// Columnas que identifican features (exactamente 1 requerida)
export const NAME_PATTERNS = [
  'name',
  'nombre',
  'feature',
  'title',
  'titulo',
  'featurename',
  'feature_name',
  'taskname',
  'task_name',
  'task',
  'item',
  'elemento',
] as const

// Columnas de descripción
export const DESCRIPTION_PATTERNS = [
  'description',
  'descripcion',
  'desc',
  'details',
  'detalle',
  'detail',
  'summary',
  'resumen',
  'overview',
  'vision',
] as const

// Columnas que agrupan features (jerarquía)
export const CLASSIFIER_PATTERNS = [
  // Estructura
  'module',
  'modulo',
  'section',
  'seccion',
  'area',
  'phase',
  'fase',
  'category',
  'categoria',
  'type',
  'tipo',
  'group',
  'grupo',
  // Organizacional
  'department',
  'departamento',
  'team',
  'equipo',
  'project',
  'proyecto',
  'domain',
  'dominio',
  // Agile
  'epic',
  'component',
  'componente',
  // Sub-niveles
  'submodule',
  'submodulo',
  'subsection',
  'subseccion',
  'businessline',
  'business_line',
  'lineanegocio',
  'linea_negocio',
  'lineadenegocio',
] as const

// Columnas de metadata (datos útiles pero no agrupan)
export const METADATA_PATTERNS = [
  // Planificación
  'priority',
  'prioridad',
  'status',
  'estado',
  'assignee',
  'asignado',
  'encargado',
  'owner',
  'propietario',
  'responsible',
  'responsable',
  'assigned',
  'assignedto',
  'assigned_to',
  // Estimación - INCLUYE "estimado" que faltaba
  'estimate',
  'estimacion',
  'estimado',
  'estimation',
  'estimated',
  'hours',
  'horas',
  'points',
  'puntos',
  'storypoints',
  'story_points',
  'effort',
  'esfuerzo',
  'complexity',
  'complejidad',
  'size',
  'tamano',
  // Riesgo y bloqueo
  'risk',
  'riesgo',
  'blocked',
  'bloqueado',
  'blocker',
  'impediment',
  'impedimento',
  // Fechas
  'duedate',
  'due_date',
  'fechaentrega',
  'fecha_entrega',
  'startdate',
  'start_date',
  'fechainicio',
  'fecha_inicio',
  'enddate',
  'end_date',
  'fechafin',
  'fecha_fin',
  'deadline',
  'plazo',
  'milestone',
  'hito',
  'sprint',
  // Referencias
  'notes',
  'notas',
  'comments',
  'comentarios',
  'dependencies',
  'dependencias',
  'reference',
  'referencia',
  'prd',
  'prdreference',
  'prd_reference',
  'referenciaprd',
  // Aceptación
  'acceptancecriteria',
  'acceptance_criteria',
  'criteriosaceptacion',
  'criterios_aceptacion',
  'acceptance',
  'aceptacion',
  'criteria',
  'criterios',
  // Revisión
  'reviewer',
  'revisor',
  'approver',
  'aprobador',
  // Costos
  'cost',
  'costo',
  'budget',
  'presupuesto',
  // Técnicos que no agrupan
  'environment',
  'entorno',
  'platform',
  'plataforma',
  'version',
] as const

// Columnas de keywords/tags
export const KEYWORDS_PATTERNS = [
  'keywords',
  'tags',
  'palabrasclave',
  'palabras_clave',
  'etiquetas',
  'labels',
  'topics',
  'temas',
] as const

// Columnas de patrones de archivos
export const FILE_PATTERNS_PATTERNS = [
  'patterns',
  'patrones',
  'paths',
  'rutas',
  'files',
  'archivos',
  'filepaths',
  'file_paths',
  'filepath',
  'glob',
  'globs',
] as const

// Columnas de naturaleza de nodo (pantalla, componente, acción, flujo, estado, regla)
export const NATURE_PATTERNS = [
  'nature',
  'naturaleza',
  'nodenature',
  'node_nature',
  'naturetype',
  'nature_type',
  'tiponodo',
  'tipo_nodo',
  'elementtype',
  'element_type',
  'tipoElemento',
  'tipo_elemento',
] as const

// Columnas a ignorar siempre (IDs técnicos, timestamps)
export const IGNORE_PATTERNS = [
  'id',
  'uuid',
  'uid',
  'key',
  'index',
  'row',
  'line',
  'prd_id',
  'prdid',
  'task_id',
  'taskid',
  'item_id',
  'itemid',
  'record_id',
  'recordid',
  'createdat',
  'created_at',
  'updatedat',
  'updated_at',
  'creado',
  'actualizado',
  'fecha_creacion',
  'fecha_actualizacion',
  'rownum',
  'row_number',
  'rownumber',
  'seq',
  'sequence',
  'order',
  'orden',
  'sortorder',
  'sort_order',
] as const

// Tipos exportados
export type NamePattern = (typeof NAME_PATTERNS)[number]
export type DescriptionPattern = (typeof DESCRIPTION_PATTERNS)[number]
export type ClassifierPattern = (typeof CLASSIFIER_PATTERNS)[number]
export type MetadataPattern = (typeof METADATA_PATTERNS)[number]
export type KeywordsPattern = (typeof KEYWORDS_PATTERNS)[number]
export type FilePatternsPattern = (typeof FILE_PATTERNS_PATTERNS)[number]
export type IgnorePattern = (typeof IGNORE_PATTERNS)[number]
export type NaturePattern = (typeof NATURE_PATTERNS)[number]

// Tipo de mapeo para una columna
export type ColumnMappingTarget =
  | 'name'
  | 'description'
  | 'keywords'
  | 'patterns'
  | 'nature'
  | 'classifier'
  | 'metadata'
  | 'ignore'

/**
 * Normaliza un nombre de columna para comparación
 * Remueve guiones, guiones bajos, espacios y convierte a minúsculas
 */
export function normalizeColumnName(column: string): string {
  return column.toLowerCase().replace(/[_\-\s]/g, '')
}

/**
 * Divide un nombre de columna en palabras individuales
 * Maneja camelCase, snake_case, kebab-case y espacios
 */
function splitIntoWords(column: string): string[] {
  return column
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .split(/[_\-\s]+/)
    .filter((w) => w.length > 0)
}

/**
 * Verifica si una columna coincide con algún patrón de la lista
 * Usa matching inteligente: exacto, por palabra, y substring solo para patrones largos (≥4 chars)
 */
export function matchesPattern(columnName: string, patterns: readonly string[]): boolean {
  const normalized = normalizeColumnName(columnName)
  const words = splitIntoWords(columnName)

  return patterns.some((p) => {
    const np = normalizeColumnName(p)
    // Match exacto completo
    if (normalized === np) return true
    // Match por palabra (cada palabra del nombre se compara exactamente con el patrón)
    if (words.some((w) => w === np)) return true
    // Substring solo para patrones de 4+ chars (evita falsos positivos con "id", "key", "row", etc.)
    if (np.length >= 4 && normalized.includes(np)) return true
    return false
  })
}

/**
 * Detecta el tipo de mapeo sugerido para una columna basado en patrones.
 * Usa dos fases: primero matches exactos (prioridad por especificidad),
 * luego fuzzy (por palabra/substring largo). Esto evita que patrones cortos
 * de IGNORE como "id" o "key" ganen sobre matches exactos de otras categorías.
 */
export function detectColumnMapping(
  columnName: string
): { target: ColumnMappingTarget; confidence: number } | null {
  const normalized = normalizeColumnName(columnName)
  const words = splitIntoWords(columnName)

  // Categorías en orden de prioridad
  const categories: Array<{
    target: ColumnMappingTarget
    patterns: readonly string[]
    exactConfidence: number
    fuzzyConfidence: number
  }> = [
    { target: 'ignore', patterns: IGNORE_PATTERNS, exactConfidence: 1.0, fuzzyConfidence: 0.9 },
    { target: 'name', patterns: NAME_PATTERNS, exactConfidence: 1.0, fuzzyConfidence: 0.85 },
    {
      target: 'description',
      patterns: DESCRIPTION_PATTERNS,
      exactConfidence: 1.0,
      fuzzyConfidence: 0.85,
    },
    {
      target: 'keywords',
      patterns: KEYWORDS_PATTERNS,
      exactConfidence: 1.0,
      fuzzyConfidence: 0.85,
    },
    {
      target: 'patterns',
      patterns: FILE_PATTERNS_PATTERNS,
      exactConfidence: 1.0,
      fuzzyConfidence: 0.85,
    },
    { target: 'nature', patterns: NATURE_PATTERNS, exactConfidence: 1.0, fuzzyConfidence: 0.85 },
    { target: 'metadata', patterns: METADATA_PATTERNS, exactConfidence: 1.0, fuzzyConfidence: 0.8 },
    {
      target: 'classifier',
      patterns: CLASSIFIER_PATTERNS,
      exactConfidence: 1.0,
      fuzzyConfidence: 0.75,
    },
  ]

  // Fase 1: Match exacto completo (normalizado) — la categoría con match exacto gana
  for (const cat of categories) {
    if (cat.patterns.some((p) => normalizeColumnName(p) === normalized)) {
      return { target: cat.target, confidence: cat.exactConfidence }
    }
  }

  // Fase 2: Match fuzzy (por palabra o substring largo) — respeta orden de prioridad
  for (const cat of categories) {
    const hasFuzzy = cat.patterns.some((p) => {
      const np = normalizeColumnName(p)
      if (words.some((w) => w === np)) return true
      if (np.length >= 4 && normalized.includes(np)) return true
      return false
    })
    if (hasFuzzy) {
      return { target: cat.target, confidence: cat.fuzzyConfidence }
    }
  }

  return null
}

/**
 * Verifica si una columna parece contener solo valores numéricos sin contexto
 * Útil para detectar fases como "1, 2, 3" que deberían tener nombres descriptivos
 */
export function hasOnlyNumericValues(samples: string[]): boolean {
  if (samples.length === 0) return false
  return samples.every((v) => /^\d+(\.\d+)?$/.test(v.trim()) || v.trim() === '')
}

/**
 * Verifica si una columna tiene valores que parecen técnicos
 * (frontend, backend, api, database, etc.)
 */
export function hasTechnicalValues(samples: string[]): boolean {
  const technicalKeywords = [
    'frontend',
    'backend',
    'api',
    'database',
    'db',
    'ui',
    'ux',
    'infra',
    'infrastructure',
    'devops',
    'testing',
    'qa',
    'mobile',
    'web',
    'desktop',
    'server',
    'client',
    'service',
    'microservice',
  ]

  const normalizedSamples = samples.map((s) => s.toLowerCase().trim()).filter((s) => s)
  if (normalizedSamples.length === 0) return false

  // Requiere que al menos 30% de los samples (mínimo 2) sean técnicos
  // para evitar falsos positivos con valores como "Web Integration" o "Database Module"
  const technicalCount = normalizedSamples.filter((s) =>
    technicalKeywords.some((kw) => s === kw || s.split(/[\s,;|]+/).includes(kw))
  ).length

  return technicalCount >= Math.max(2, Math.ceil(normalizedSamples.length * 0.3))
}
