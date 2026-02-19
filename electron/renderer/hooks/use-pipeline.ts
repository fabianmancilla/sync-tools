import { useCallback, useEffect, useState } from 'react'
import type { PipelineState, SyncReport } from '../../../shared/types'

const IPC = {
  PIPELINE_RUN: 'pipeline:run',
  PIPELINE_STATUS: 'pipeline:status',
  PIPELINE_CANCEL: 'pipeline:cancel',
}

interface UsePipelineReturn {
  state: PipelineState
  report: SyncReport | null
  error: string | null
  isRunning: boolean
  run: (projectId: string, dryRun?: boolean) => Promise<void>
  cancel: (projectId?: string) => Promise<boolean>
  refresh: () => Promise<void>
}

/**
 * Hook for managing pipeline execution
 */
export function usePipeline(projectId?: string): UsePipelineReturn {
  const [state, setState] = useState<PipelineState>({
    stage: 'idle',
    progress: 0,
  })
  const [report, setReport] = useState<SyncReport | null>(null)
  const [error, setError] = useState<string | null>(null)

  const isRunning = state.stage !== 'idle' && state.stage !== 'done' && state.stage !== 'error'

  // Refresh pipeline status
  const refresh = useCallback(async () => {
    try {
      const status = await window.api.invoke<PipelineState>(IPC.PIPELINE_STATUS, projectId)
      if (status) setState(status)
    } catch {
      // Ignore refresh errors
    }
  }, [projectId])

  // Run pipeline
  const run = useCallback(
    async (targetProjectId: string, dryRun = true) => {
      setError(null)
      setReport(null)

      try {
        const result = await window.api.invoke<{
          success: boolean
          report?: SyncReport
          error?: string
        }>(IPC.PIPELINE_RUN, {
          repoId: targetProjectId,
          dryRun,
        })

        if (result?.success) {
          setReport(result.report ?? null)
        } else {
          setError(result?.error || 'Pipeline failed')
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Pipeline execution failed')
      }

      // Refresh state after run
      await refresh()
    },
    [refresh]
  )

  // Cancel pipeline
  const cancel = useCallback(
    async (targetProjectId?: string): Promise<boolean> => {
      try {
        const result = await window.api.invoke<boolean>(IPC.PIPELINE_CANCEL, targetProjectId)
        await refresh()
        return result ?? false
      } catch {
        return false
      }
    },
    [refresh]
  )

  // Subscribe to pipeline state changes
  useEffect(() => {
    const handleStateChange = (...args: unknown[]) => {
      const newState = args[1] as PipelineState
      // Only update if it's for our project or we're tracking all
      if (!projectId || newState.currentRepo === projectId) {
        setState(newState)
      }
    }

    // Initial refresh
    refresh()

    // Listen for state changes
    window.api.on('pipeline:state-changed', handleStateChange)

    return () => {
      window.api.off('pipeline:state-changed', handleStateChange)
    }
  }, [projectId, refresh])

  // Poll for status while running
  useEffect(() => {
    if (!isRunning) return

    const interval = setInterval(refresh, 1000)
    return () => clearInterval(interval)
  }, [isRunning, refresh])

  return {
    state,
    report,
    error,
    isRunning,
    run,
    cancel,
    refresh,
  }
}

/**
 * Hook for pipeline state only (no operations)
 */
export function usePipelineState(projectId?: string) {
  const [state, setState] = useState<PipelineState>({
    stage: 'idle',
    progress: 0,
  })

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const status = await window.api.invoke<PipelineState>(IPC.PIPELINE_STATUS, projectId)
        if (status) setState(status)
      } catch {
        // Ignore errors
      }
    }

    fetchStatus()

    const handleStateChange = (...args: unknown[]) => {
      const newState = args[1] as PipelineState
      if (!projectId || newState.currentRepo === projectId) {
        setState(newState)
      }
    }

    window.api.on('pipeline:state-changed', handleStateChange)

    return () => {
      window.api.off('pipeline:state-changed', handleStateChange)
    }
  }, [projectId])

  return state
}
