import { useCallback, useEffect, useMemo, useState } from 'react'
import type { GapAnalysisResult, GapIssue } from '../../../shared/types/gap-analysis.types'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'

const DISMISSED_KEY = (projectId: string) => `ignored-gaps-${projectId}`

function loadDismissed(projectId: string): Set<string> {
  try {
    const stored = localStorage.getItem(DISMISSED_KEY(projectId))
    if (stored) return new Set(JSON.parse(stored))
  } catch {
    /* ignore */
  }
  return new Set()
}

function saveDismissed(projectId: string, dismissed: Set<string>) {
  localStorage.setItem(DISMISSED_KEY(projectId), JSON.stringify([...dismissed]))
}

export function useGapAnalysis(projectId: string | null | undefined, autoRun = true) {
  const [result, setResult] = useState<GapAnalysisResult | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState<Set<string>>(() =>
    projectId ? loadDismissed(projectId) : new Set()
  )

  const analyze = useCallback(
    async (skipAI = true) => {
      if (!projectId) return
      setIsLoading(true)
      setError(null)
      try {
        const res = await window.api.invoke<GapAnalysisResult>(IPC_CHANNELS.GAP_ANALYSIS_RUN, {
          projectId,
          skipAI,
        })
        if (res?.success) {
          setResult(res)
        } else {
          setError(res?.error ?? 'Error desconocido en el análisis')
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
      setDismissed(loadDismissed(projectId))
      analyze()
    }
  }, [projectId, autoRun, analyze])

  const visibleIssues = useMemo<GapIssue[]>(() => {
    if (!result?.issues) return []
    return result.issues.filter((i) => !dismissed.has(i.id))
  }, [result?.issues, dismissed])

  const dismissIssue = useCallback(
    (issueId: string) => {
      if (!projectId) return
      setDismissed((prev) => {
        const next = new Set(prev)
        next.add(issueId)
        saveDismissed(projectId, next)
        return next
      })
    },
    [projectId]
  )

  const restoreDismissed = useCallback(() => {
    if (!projectId) return
    setDismissed(new Set())
    saveDismissed(projectId, new Set())
  }, [projectId])

  return {
    result,
    visibleIssues,
    isLoading,
    error,
    dismissedCount: dismissed.size,
    analyze,
    dismissIssue,
    restoreDismissed,
  }
}
