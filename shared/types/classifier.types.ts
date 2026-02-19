// Classifier types for dynamic hierarchy support

/**
 * Definición de un clasificador para un proyecto.
 * Los clasificadores permiten agrupar features por dimensiones como módulo, sección, fase, etc.
 */
export interface ProjectClassifier {
  id: string
  projectId: string
  name: string // key interno: "module", "business_line"
  displayName: string // UI: "Módulo", "Línea de Negocio"
  orderIndex: number // Para ordenar jerarquía: 0=raíz, 1, 2...
  values: string[] // Valores únicos detectados: ["Auth", "Payments", "Users"]
  createdAt: string
}

/**
 * Valores de clasificadores asignados a una feature.
 * Ejemplo: { "module": "Auth", "section": "Login", "phase": "MVP" }
 */
export type FeatureClassifiers = Record<string, string>

/**
 * Metadata flexible para preservar campos adicionales de la importación.
 * Ejemplo: { "priority": "Alta", "estimate": 5, "assignee": "Juan", "blocked": false }
 */
export type FeatureMetadata = Record<string, string | number | boolean>

/**
 * Parámetros para crear un clasificador
 */
export interface CreateClassifierParams {
  name: string
  displayName: string
  orderIndex?: number
  values?: string[]
}

/**
 * Parámetros para actualizar un clasificador
 */
export interface UpdateClassifierParams {
  displayName?: string
  orderIndex?: number
  values?: string[]
}

/**
 * Clasificador sugerido por el análisis de IA
 */
export interface SuggestedClassifier {
  csvColumn: string // Nombre de columna en CSV original
  suggestedName: string // Key normalizado para almacenar
  displayName: string // Nombre para mostrar en UI
  uniqueValues: string[] // Valores únicos encontrados
  cardinality: number // Cantidad de valores únicos
  isHierarchical: boolean // Si parece formar parte de jerarquía
  orderIndex: number // Orden sugerido (0=más general)
  confidence: number // 0-1 confianza de la sugerencia
  reasoning?: string // Explicación de la IA
}

/**
 * Nodo del árbol de jerarquía para preview
 */
export interface HierarchyNode {
  value: string // Valor del clasificador en este nodo
  classifier: string // Nombre del clasificador
  children: HierarchyNode[] // Nodos hijos
  featureCount: number // Cantidad de features en este nodo (incluyendo hijos)
}

/**
 * Configuración de clasificador para la importación
 */
export interface ClassifierConfig {
  csvColumn: string
  name: string
  displayName: string
  orderIndex: number
  enabled: boolean // Si incluir en la importación
}

/**
 * Estadísticas de una columna CSV para análisis
 */
export interface ColumnStats {
  column: string
  totalRows: number
  uniqueCount: number
  cardinality: number // uniqueCount / totalRows
  samples: string[] // Primeros N valores únicos
  isEmpty: boolean // Si la mayoría de valores están vacíos
}

// ============================================================================
// TIPOS PARA ANÁLISIS CSV UNIFICADO (CsvAnalyzerService)
// ============================================================================

import type { ColumnMappingTarget } from '../constants/import-patterns'

/**
 * Estado del análisis de IA para feedback en UI
 */
export type AnalysisStage =
  | 'idle'
  | 'reading'
  | 'parsing'
  | 'statistics'
  | 'ai-classification'
  | 'hierarchy-detection'
  | 'complete'
  | 'error'

/**
 * Progreso del análisis para mostrar en UI
 */
export interface AnalysisProgress {
  stage: AnalysisStage
  progress: number // 0-100
  message: string
}

/**
 * Columna analizada con su clasificación y estadísticas
 */
export interface AnalyzedColumn {
  // Identificación
  csvColumn: string // Nombre original en CSV
  normalizedName: string // snake_case para almacenar
  displayName: string // Title Case para UI

  // Clasificación
  suggestedMapping: ColumnMappingTarget
  confidence: number // 0-1
  reasoning?: string // Explicación de IA

  // Estadísticas
  stats: {
    uniqueCount: number
    cardinality: number // uniqueCount / totalRows
    samples: string[] // Hasta 10 valores de muestra
    isEmpty: boolean // >50% vacío
    isNumericOnly: boolean // Solo contiene números
    hasTechnicalValues: boolean // frontend, backend, etc.
  }

  // Solo para classifier
  hierarchyOrder?: number // 0 = nivel más alto
}

/**
 * Resultado del análisis CSV unificado
 */
export interface CsvAnalysisResult {
  success: boolean

  // Análisis de columnas
  columns: AnalyzedColumn[]

  // Estructura detectada
  suggestedHierarchy: string[] // Columnas en orden jerárquico (de general a específico)
  suggestedMetadata: string[] // Columnas de metadata

  // Preview inicial
  hierarchyPreview: HierarchyNode[]

  // Feedback de IA
  aiUsed: boolean
  aiProvider?: string // "gemini", "lmstudio", etc.
  aiWarnings: string[]
  overallConfidence: number // 0-1 promedio de confianza

  // Datos del CSV
  totalRows: number
  headers: string[]
  sampleRows: string[][] // Primeras 5 filas para preview

  error?: string
}

/**
 * Configuración de importación definida por el usuario
 */
export interface ImportConfiguration {
  // Campos básicos (obligatorio: nameColumn)
  nameColumn: string
  descriptionColumn?: string
  keywordsColumn?: string
  patternsColumn?: string
  natureColumn?: string

  // Clasificadores jerárquicos (en orden, de general a específico)
  classifiers: ClassifierConfig[]

  // Metadata seleccionada para importar
  metadata: string[]

  // Columnas ignoradas (implícitas, las que no están en ningún otro lugar)
}

/**
 * Parámetros para el IPC IMPORT_ANALYZE_CSV
 */
export interface AnalyzeCsvParams {
  filePath: string
}

/**
 * Parámetros para el IPC IMPORT_PARSE_WITH_CONFIG
 */
export interface ParseWithConfigParams {
  filePath: string
  config: ImportConfiguration
}
