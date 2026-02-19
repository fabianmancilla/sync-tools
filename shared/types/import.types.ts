// Import types for feature import from multiple sources

import type { FeatureClassifiers, FeatureMetadata, ClassifierConfig } from './classifier.types'
import type { NodeNature } from '../constants/nature.constants'

export type ImportSourceType = 'json' | 'csv' | 'markdown' | 'folder'

export interface ImportSource {
  type: ImportSourceType
  path: string
}

export interface ParsedFeature {
  name: string
  description: string
  keywords: string[]
  patterns?: string[]
  source: string // origen: nombre de archivo, sección, carpeta
  classifiers?: FeatureClassifiers // Clasificadores importados
  metadata?: FeatureMetadata // Metadata adicional importada
  nature?: NodeNature // Naturaleza del nodo (segunda dimensión)
}

export interface ParseResult {
  success: boolean
  features: ParsedFeature[]
  warnings: string[]
  errors: string[]
  sourceInfo: {
    type: ImportSourceType
    path: string
    parsedAt: string
  }
}

export interface ImportOptions {
  mode: 'replace' | 'merge'
  skipDuplicates: boolean
  classifierConfig?: ClassifierConfig[]
}

export type ImportErrorType =
  | 'duplicate'
  | 'missing_required'
  | 'invalid_value'
  | 'parent_not_found'
  | 'other'

export interface ImportError {
  rowIndex: number
  featureName: string
  errorType: ImportErrorType
  message: string
  originalData: ParsedFeature
}

export interface ImportResult {
  success: boolean
  cancelled?: boolean
  imported: number
  importedFeatures: number // solo hojas del CSV
  createdContainers: number // contenedores jerárquicos creados automáticamente
  skipped: number
  replaced: number
  errors: ImportError[]
  featureIds: string[] // IDs de features creadas
}

export interface ImportProgress {
  phase: 'containers' | 'features' | 'finalizing'
  current: number
  total: number
  featureName: string
  globalCurrent: number
  globalTotal: number
  startedAt: number
}

export interface ImportFeaturesParams {
  projectId: string
  features: ParsedFeature[]
  options: ImportOptions
}

export interface ParseSourceParams {
  source: ImportSource
}

export interface SelectImportFileResult {
  canceled: boolean
  path?: string
  type?: ImportSourceType
}
