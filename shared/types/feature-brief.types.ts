import type { FeatureStatus } from './feature.types'
import type { NodeNature } from '../constants/nature.constants'

export interface FeatureBriefParams {
  projectId: string
  featureId: string
  includeAI?: boolean
}

export interface CoverageStats {
  withDescription: number
  withNature: number
  withKeywords: number
  total: number
}

export interface FeatureBriefMetadata {
  name: string
  hierarchyPath: string
  levelName: string
  status: FeatureStatus
  nature?: NodeNature
  childrenCount: number
  totalDescendants: number
  coverage: CoverageStats
}

export interface FeatureBriefResult {
  success: boolean
  error?: string
  markdown?: string
  metadata?: FeatureBriefMetadata
  aiEnhanced?: boolean
  generatedAt?: string
}
