// Homologation Types - Matching features locales con items Monday

/**
 * Acción sugerida para homologación
 */
export type HomologationAction = 'link' | 'create' | 'merge' | 'ignore'

/**
 * Fuente de una sugerencia de enriquecimiento
 */
export type EnrichmentSource = 'local' | 'monday' | 'inferred'

/**
 * Sugerencia de enriquecimiento de datos
 */
export interface EnrichmentSuggestion {
  field: string
  currentValue?: string
  suggestedValue: string
  source: EnrichmentSource
  confidence: number
}

/**
 * Sugerencia de homologación individual
 */
export interface HomologationSuggestion {
  id: string
  localFeatureId: string
  localFeatureName: string
  localFeatureProgress: number
  localFeatureKeywords: string[]
  action: HomologationAction
  mondayItemId?: string
  mondayItemName?: string
  mondayItemStatus?: string
  confidence: number // 0-1
  reason: string
  enrichmentSuggestions: EnrichmentSuggestion[]
  // Para merge: múltiples items Monday
  mergeTargets?: Array<{
    mondayItemId: string
    mondayItemName: string
  }>
}

/**
 * Estadísticas de homologación
 */
export interface HomologationStats {
  totalLocalFeatures: number
  totalMondayItems: number
  linkedFeatures: number
  unlinkedFeatures: number
  unlinkedMondayItems: number
  suggestedLinks: number
  suggestedCreations: number
  suggestedMerges: number
  suggestedIgnores: number
  averageConfidence: number
}

/**
 * Reporte completo de homologación
 */
export interface HomologationReport {
  projectId: string
  analyzedAt: string // ISO 8601
  suggestions: HomologationSuggestion[]
  stats: HomologationStats
  modelUsed?: string
  analysisTime?: number // ms
}

/**
 * Resultado de aplicar una sugerencia
 */
export interface HomologationApplyResult {
  suggestionId: string
  success: boolean
  action: HomologationAction
  featureId: string
  mondayItemId?: string
  error?: string
  createdItemId?: string // Si action='create'
}

/**
 * Parámetros para análisis de homologación
 */
export interface HomologationAnalyzeParams {
  projectId: string
  includeLinked?: boolean // Incluir features ya vinculadas (para re-evaluar)
  minConfidence?: number // Filtrar sugerencias con confianza menor
}

/**
 * Parámetros para aplicar sugerencia
 */
export interface HomologationApplyParams {
  projectId: string
  suggestionId: string
  // Permitir override de la acción sugerida
  overrideAction?: HomologationAction
  // Para create: datos adicionales
  createOptions?: {
    groupId?: string
    initialStatus?: string
    columnValues?: Record<string, unknown>
  }
}

/**
 * Parámetros para aplicar múltiples sugerencias
 */
export interface HomologationBulkApplyParams {
  projectId: string
  suggestionIds: string[]
  // Aplicar solo acciones específicas
  filterActions?: HomologationAction[]
}

/**
 * Resultado de aplicar múltiples sugerencias
 */
export interface HomologationBulkApplyResult {
  total: number
  successful: number
  failed: number
  results: HomologationApplyResult[]
}

// Sync Conflict Types

/**
 * Estrategia de resolución de conflicto
 */
export type SyncConflictResolution = 'use_local' | 'use_monday' | 'merge' | 'manual'

/**
 * Conflicto de sincronización detectado
 */
export interface SyncConflict {
  id: string
  projectId: string
  featureId: string
  featureName: string
  mondayItemId: string
  mondayItemName: string
  field: string
  localValue: string | number | null
  mondayValue: string | number | null
  detectedAt: string // ISO 8601
  resolvedAt?: string
  resolution?: SyncConflictResolution
  resolvedValue?: string | number | null
  resolvedBy?: 'user' | 'auto'
}

/**
 * Parámetros para resolver conflicto
 */
export interface ResolveConflictParams {
  conflictId: string
  resolution: SyncConflictResolution
  manualValue?: string | number // Solo si resolution='manual'
}

/**
 * Resultado de sincronización bidireccional
 */
export interface BidirectionalSyncResult {
  featureId: string
  mondayItemId: string
  direction: 'push' | 'pull'
  fieldsUpdated: string[]
  conflicts: SyncConflict[]
  success: boolean
  error?: string
  timestamp: string
}
