// Mockup Analysis Types

import type { NodeNature } from '../constants/nature.constants'

export interface InferredUIElement {
  name: string
  nature: NodeNature
  description?: string
  children?: InferredUIElement[]
}

export interface MockupAnalysisParams {
  projectId: string
  imagePath: string // Absolute path to image file
  parentFeatureId?: string // Parent feature to nest under
  autoCreate?: boolean // Whether to auto-create features in DB
}

export interface MockupAnalysisResult {
  success: boolean
  error?: string
  elements?: InferredUIElement[]
  createdFeatureIds?: string[] // IDs of features created (if autoCreate)
}

export interface MockupCreateFromAnalysisParams {
  projectId: string
  parentFeatureId?: string
  elements: InferredUIElement[]
}
