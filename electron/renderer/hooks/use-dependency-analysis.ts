import { useCallback, useEffect, useMemo, useState } from 'react'
import type {
  DependencyAnalysisResult,
  FeatureDependency,
} from '../../../shared/types/dependency-analysis.types'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'

export function useDependencyAnalysis(projectId: string | null | undefined, autoRun = true) {
  const [result, setResult] = useState<DependencyAnalysisResult | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const analyze = useCallback(
    async (skipAI = true) => {
      if (!projectId) return
      setIsLoading(true)
      setError(null)
      try {
        const res = await window.api.invoke<DependencyAnalysisResult>(
          IPC_CHANNELS.DEPENDENCY_ANALYSIS_RUN,
          { projectId, skipAI }
        )
        if (res?.success) {
          setResult(res)
        } else {
          setError(res?.error ?? 'Error desconocido en el análisis de dependencias')
        }
      } catch (err) {
        setError((err as Error).message)
      } finally {
        setIsLoading(false)
      }
    },
    [projectId]
  )

  useEffect(() => {
    if (autoRun && projectId) {
      analyze()
    }
  }, [projectId, autoRun, analyze])

  /** O(1) lookup: featureId → array de dependencias donde participa */
  const dependencyMap = useMemo<Record<string, FeatureDependency[]>>(() => {
    if (!result?.dependencies) return {}
    const map: Record<string, FeatureDependency[]> = {}
    for (const dep of result.dependencies) {
      if (!map[dep.sourceFeatureId]) map[dep.sourceFeatureId] = []
      map[dep.sourceFeatureId].push(dep)
      if (!map[dep.targetFeatureId]) map[dep.targetFeatureId] = []
      map[dep.targetFeatureId].push(dep)
    }
    return map
  }, [result?.dependencies])

  return {
    result,
    isLoading,
    error,
    analyze,
    dependencyMap,
  }
}
