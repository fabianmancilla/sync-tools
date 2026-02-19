export type GapType =
  | 'empty_module'
  | 'view_without_screens'
  | 'orphan_action'
  | 'incomplete_flow'
  | 'hierarchy_imbalance'
  | 'missing_pattern'

export type GapSeverity = 'high' | 'medium' | 'low'

export interface GapIssue {
  id: string
  type: GapType
  severity: GapSeverity
  featureId: string
  featureName: string
  breadcrumb: string
  message: string
  suggestion: string
  relatedFeatureIds?: string[]
}

export interface GapAnalysisStats {
  totalFeatures: number
  totalModules: number
  totalIssues: number
  bySeverity: Record<GapSeverity, number>
  byType: Record<GapType, number>
  analysisTimeMs: number
}

export interface GapAnalysisResult {
  success: boolean
  error?: string
  issues: GapIssue[]
  stats: GapAnalysisStats
  aiEnhanced: boolean
  analyzedAt: string
}

export interface GapAnalysisParams {
  projectId: string
  skipAI?: boolean
}
