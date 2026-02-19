export type RiskCategory = 'low' | 'medium' | 'high'

export interface RiskScoreBreakdown {
  complexity: number // 0-1
  activity: number // 0-1
  coverage: number // 0-1 (1 = sin cobertura = máximo riesgo)
}

export interface FeatureRiskScore {
  featureId: string
  featureName: string
  breadcrumb: string
  score: number // 0-1
  category: RiskCategory
  breakdown: RiskScoreBreakdown
  explanation: string
}

export interface RiskAnalysisStats {
  totalAnalyzed: number
  byCategory: Record<RiskCategory, number>
  averageScore: number
  topRisks: FeatureRiskScore[]
  analysisTimeMs: number
}

export interface RiskAnalysisResult {
  success: boolean
  error?: string
  scores: FeatureRiskScore[]
  stats: RiskAnalysisStats
  analyzedAt: string
}

export interface RiskAnalysisParams {
  projectId: string
}
