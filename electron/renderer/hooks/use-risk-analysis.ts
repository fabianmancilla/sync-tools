import { useCallback, useEffect, useMemo, useState } from 'react'
import type {
  RiskAnalysisResult,
  FeatureRiskScore,
} from '../../../shared/types/risk-analysis.types'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'

export function useRiskAnalysis(projectId: string | null | undefined, autoRun = true) {
  const [result, setResult] = useState<RiskAnalysisResult | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const analyze = useCallback(async () => {
    if (!projectId) return
    setIsLoading(true)
    setError(null)
    try {
      const res = await window.api.invoke<RiskAnalysisResult>(IPC_CHANNELS.RISK_ANALYSIS_RUN, {
        projectId,
      })
      if (res?.success) {
        setResult(res)
      } else {
        setError(res?.error ?? 'Error desconocido en el análisis de riesgo')
      }
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setIsLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    if (autoRun && projectId) {
      analyze()
    }
  }, [projectId, autoRun, analyze])

  /** O(1) lookup map: featureId → FeatureRiskScore */
  const riskScoreMap = useMemo<Record<string, FeatureRiskScore>>(() => {
    if (!result?.scores) return {}
    const map: Record<string, FeatureRiskScore> = {}
    for (const score of result.scores) {
      map[score.featureId] = score
    }
    return map
  }, [result?.scores])

  return {
    result,
    isLoading,
    error,
    analyze,
    riskScoreMap,
  }
}
