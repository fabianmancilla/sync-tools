// Feature types for local feature mapping

import type { FeatureClassifiers, FeatureMetadata } from './classifier.types'
import type { NodeNature } from '../constants/nature.constants'

export interface CommitRef {
  hash: string
  shortHash: string
  message: string
  date: string
  author: string
  matchedKeywords: string[]
}

export type FeatureStatus = 'pending' | 'active' | 'completed' | 'paused'

export interface LocalFeature {
  id: string
  name: string
  description: string
  keywords: string[]
  patterns?: string[]
  mondayItemId?: string
  mondayItemName?: string
  progress: number
  status: FeatureStatus
  commits: CommitRef[]
  classifiers: FeatureClassifiers // Clasificadores dinámicos: { module: "Auth", section: "Login" }
  metadata: FeatureMetadata // Metadata adicional: { priority: "Alta", estimate: 5 }
  // AI progress fields
  aiProgressEstimate?: number // 0-100, estimación de progreso por IA
  aiLastAnalyzed?: string // ISO 8601, última vez que se analizó con IA
  aiConfidence?: number // 0-1, confianza de la estimación
  // Node nature (second classification dimension)
  nature?: NodeNature
  // Ordering
  sortOrder?: number
  // Parent-child relationships
  parentFeatureId?: string
  decompositionStatus?: 'none' | 'pending' | 'completed'
  createdAt: string
  updatedAt: string
}

export interface LocalFeatureCreateParams {
  name: string
  description?: string
  keywords: string[]
  patterns?: string[]
  classifiers?: FeatureClassifiers
  metadata?: FeatureMetadata
  nature?: NodeNature
  parentFeatureId?: string
}

export interface LocalFeatureUpdateParams {
  name?: string
  description?: string
  keywords?: string[]
  patterns?: string[]
  status?: FeatureStatus
  progress?: number
  mondayItemId?: string
  mondayItemName?: string
  classifiers?: FeatureClassifiers
  metadata?: FeatureMetadata
  nature?: NodeNature | null
}

export interface KeywordsGenerationParams {
  name: string
  description?: string
  nature?: NodeNature
  parentName?: string
  depth: number
}

export interface KeywordsGenerationResult {
  keywords: string[]
  patterns: string[]
  reasoning?: string
}

export interface FeatureMatchResult {
  featureId: string
  featureName: string
  commits: CommitRef[]
  totalCommits: number
}

export interface FeatureMatchPreview {
  matched: FeatureMatchResult[]
  unmatched: CommitRef[]
  totalCommits: number
}

export interface FeatureLinkParams {
  mondayItemId: string
  mondayItemName?: string
}
