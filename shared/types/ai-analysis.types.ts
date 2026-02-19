// AI Code Analysis Types
import type { NodeNature } from '../constants/nature.constants'

/**
 * Tipo de cambio detectado en un commit
 */
export type ChangeType = 'feature' | 'bugfix' | 'refactor' | 'docs' | 'chore' | 'test'

/**
 * Relevancia de un commit con una feature
 */
export interface FeatureRelevance {
  featureId: string
  featureName: string
  relevance: number // 0-1
  reason: string
}

/**
 * Resultado del análisis de un commit individual
 */
export interface CodeAnalysisResult {
  commitHash: string
  shortHash: string
  analyzedAt: string // ISO 8601
  changeType: ChangeType
  progressImpact: number // 0-100, cuánto avanza el proyecto
  affectedAreas: string[] // Módulos/componentes afectados
  summary: string // Resumen en español
  relatedFeatures: FeatureRelevance[]
  confidence: number // 0-1
  modelUsed: string
  tokensUsed?: number
}

/**
 * Desglose del progreso estimado
 */
export interface ProgressBreakdown {
  codeCompletion: number // 0-100
  testCoverage: number // 0-100
  documentation: number // 0-100
}

/**
 * Estimación de progreso de una feature usando IA
 */
export interface AIProgressEstimate {
  featureId: string
  featureName: string
  estimatedProgress: number // 0-100
  manualProgress: number // 0-100, para comparación
  confidence: number // 0-1
  basedOnCommits: number
  breakdown: ProgressBreakdown
  reasoning: string
  lastAnalyzedAt: string // ISO 8601
}

/**
 * Resultado de análisis de rango de commits
 */
export interface RangeAnalysisResult {
  projectId: string
  fromCommit: string
  toCommit: string
  analyzedAt: string
  totalCommits: number
  commitAnalyses: CodeAnalysisResult[]
  featuresAffected: AIProgressEstimate[]
  orphanCommits: string[] // Commits sin feature asociada
  summary: string
}

/**
 * Subtarea sugerida en descomposición
 */
export interface SuggestedSubtask {
  name: string
  description: string
  estimatedEffort: 'small' | 'medium' | 'large'
  suggestedStatus: string
  suggestedGroup?: string
  dependencies: string[]
  mondayItemId?: string // Si ya fue creada en Monday
  suggestedNature?: NodeNature
}

/**
 * Resultado de descomposición de feature
 */
export interface DecompositionResult {
  parentFeatureId: string
  parentFeatureName: string
  subtasks: SuggestedSubtask[]
  reasoning: string
  suggestedAt: string // ISO 8601
  appliedAt?: string // ISO 8601, si fue aplicada
  confidence: number
}

/**
 * Cache entry para análisis de IA
 */
export interface AIAnalysisCacheEntry {
  id: string
  projectId: string
  commitHash: string
  analysisType: 'commit' | 'progress' | 'decomposition' | 'decomposition-v2' | 'homologation'
  result: string // JSON stringified
  modelUsed: string
  tokensUsed?: number
  createdAt: string
  expiresAt?: string
}

/**
 * Parámetros para análisis de commit
 */
export interface AnalyzeCommitParams {
  projectId: string
  commitHash: string
  includeFullDiff?: boolean
  maxDiffLines?: number
}

/**
 * Parámetros para estimación de progreso
 */
export interface EstimateProgressParams {
  projectId: string
  featureId: string
  forceReanalyze?: boolean
  maxCommits?: number
}

/**
 * Parámetros para descomposición
 */
export interface DecomposeFeatureParams {
  projectId: string
  featureId: string
  createInMonday?: boolean
  targetGroupId?: string
}

/**
 * Parámetros para crear subtareas
 */
export interface CreateSubtasksParams {
  projectId: string
  parentFeatureId: string
  subtasks: SuggestedSubtask[]
  createInMonday?: boolean
  targetGroupId?: string
}

/**
 * Resultado de creación de subtareas
 */
export interface CreateSubtasksResult {
  parentFeatureId: string
  created: Array<{
    localFeatureId: string
    mondayItemId?: string
    name: string
  }>
  failed: Array<{
    name: string
    error: string
  }>
  totalCreated: number
  totalFailed: number
}

/**
 * Relación entre features (parent-child)
 */
export interface FeatureRelationship {
  id: string
  projectId: string
  parentFeatureId: string
  childFeatureId: string
  parentFeatureName?: string
  childFeatureName?: string
  relationshipType: 'subtask' | 'dependency' | 'related'
  createdAt: string
}

/**
 * Resultado de obtener relaciones
 */
export interface GetRelationshipsResult {
  projectId: string
  featureId: string
  asParent: FeatureRelationship[]
  asChild: FeatureRelationship[]
}

/**
 * Parámetros para vincular parent
 */
export interface LinkParentParams {
  projectId: string
  childFeatureId: string
  parentFeatureId: string
  relationshipType?: 'subtask' | 'dependency' | 'related'
}

/**
 * Resultado de operación de relación
 */
export interface RelationshipOperationResult {
  success: boolean
  relationshipId?: string
  error?: string
}
