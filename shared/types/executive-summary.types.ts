import type { FeatureStatus } from './feature.types'
import type { RiskCategory } from './risk-analysis.types'
import type { GapType, GapSeverity } from './gap-analysis.types'

export interface ExecutiveSummaryParams {
  projectId: string
  projectName: string
  includeAI?: boolean
}

export interface ExecutiveSummaryStats {
  totalFeatures: number
  totalModules: number
  maxDepth: number
  statusDistribution: Record<FeatureStatus, number>
  natureDistribution: Record<string, number>
  overallProgress: number
  coveragePercent: number
}

export interface ExecutiveSummaryTopRisk {
  featureName: string
  breadcrumb: string
  score: number
  category: RiskCategory
  explanation: string
}

export interface ExecutiveSummaryTopGap {
  type: GapType
  severity: GapSeverity
  featureName: string
  message: string
  suggestion: string
}

export interface ExecutiveSummaryResult {
  success: boolean
  error?: string
  markdown?: string
  stats?: ExecutiveSummaryStats
  aiEnhanced?: boolean
  generatedAt?: string
}
