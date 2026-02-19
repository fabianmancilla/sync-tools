import type { RiskCategory } from '../types/risk-analysis.types'

export const RISK_CATEGORY_CONFIG: Record<
  RiskCategory,
  { label: string; colorClass: string; dotClass: string }
> = {
  high: { label: 'Alto', colorClass: 'text-red-500', dotClass: 'bg-red-500' },
  medium: { label: 'Medio', colorClass: 'text-amber-500', dotClass: 'bg-amber-500' },
  low: { label: 'Bajo', colorClass: 'text-green-500', dotClass: 'bg-green-500' },
}

export const RISK_CATEGORY_ORDER: Record<RiskCategory, number> = {
  high: 0,
  medium: 1,
  low: 2,
}

/** Thresholds para categorizar el score final */
export const RISK_THRESHOLDS = {
  low: 0.3,
  medium: 0.6,
} as const

/** Ventana de actividad en días para calcular change_frequency */
export const RISK_ACTIVITY_WINDOW_DAYS = 14

/** Máximo de cambios esperados en la ventana para normalizar a 1.0 */
export const RISK_MAX_EXPECTED_CHANGES = 15

/** Pesos relativos de cada dimensión en la fórmula final */
export const RISK_DIMENSION_WEIGHTS = {
  complexity: 0.4,
  activity: 0.3,
  coverage: 0.3,
} as const

/** Multiplicador de riesgo para features completadas (reduce 70%) */
export const COMPLETED_RISK_MULTIPLIER = 0.3

/** Multiplicador de riesgo para features pausadas (reduce 30%) */
export const PAUSED_RISK_MULTIPLIER = 0.7

/** Máximo de features en topRisks del resultado */
export const MAX_TOP_RISKS = 10

/** TTL del cache de análisis de riesgo (5 minutos) */
export const RISK_ANALYSIS_CACHE_TTL = 300_000

/** Thresholds para normalización de complejidad */
export const COMPLEXITY_NORMALIZATION = {
  maxDescendants: 30,
  maxDepth: 5,
  maxNatures: 6,
} as const

export function getRiskCategory(score: number): RiskCategory {
  if (score >= RISK_THRESHOLDS.medium) return 'high'
  if (score >= RISK_THRESHOLDS.low) return 'medium'
  return 'low'
}
