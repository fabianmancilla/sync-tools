export type DependencyType = 'co_commit' | 'co_change' | 'semantic'

export type DependencyStrength = 'strong' | 'moderate' | 'weak'

export interface DependencyEvidence {
  sharedCommits?: number
  coChangeCount?: number
  sharedKeywords?: string[]
  reason?: string
}

export interface FeatureDependency {
  sourceFeatureId: string
  targetFeatureId: string
  sourceName: string
  targetName: string
  type: DependencyType
  strength: DependencyStrength
  score: number
  evidence: DependencyEvidence
}

export interface DependencyAnalysisStats {
  totalFeatures: number
  totalDependencies: number
  byType: Record<DependencyType, number>
  byStrength: Record<DependencyStrength, number>
  analysisTimeMs: number
}

export interface DependencyAnalysisResult {
  success: boolean
  error?: string
  dependencies: FeatureDependency[]
  stats: DependencyAnalysisStats
  aiEnhanced: boolean
  analyzedAt: string
}

export interface DependencyAnalysisParams {
  projectId: string
  featureId?: string
  minScore?: number
  skipAI?: boolean
}
