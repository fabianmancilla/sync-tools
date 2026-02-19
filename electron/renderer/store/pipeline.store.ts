import { create } from 'zustand'
import type { PipelineState, SyncReport } from '../../../shared/types'

interface PipelineStoreState {
  // State per project
  states: Map<string, PipelineState>

  // Current active pipeline
  activePipelineId: string | null

  // Latest report
  lastReport: SyncReport | null
  lastError: string | null

  // UI
  showingReport: boolean

  // Actions
  updateState: (projectId: string, state: PipelineState) => void
  setActivePipeline: (projectId: string | null) => void
  setLastReport: (report: SyncReport | null) => void
  setLastError: (error: string | null) => void
  setShowingReport: (showing: boolean) => void

  // Async Actions
  runPipeline: (projectId: string, dryRun?: boolean) => Promise<SyncReport | null>
  cancelPipeline: (projectId?: string) => Promise<boolean>
  refreshStatus: (projectId?: string) => Promise<void>

  // Getters
  getState: (projectId: string) => PipelineState
  isRunning: (projectId?: string) => boolean
}

const defaultState: PipelineState = {
  stage: 'idle',
  progress: 0,
}

export const usePipelineStore = create<PipelineStoreState>((set, get) => ({
  // Initial state
  states: new Map(),
  activePipelineId: null,
  lastReport: null,
  lastError: null,
  showingReport: false,

  // Update state for a project
  updateState: (projectId, state) => {
    set((prev) => {
      const newStates = new Map(prev.states)
      newStates.set(projectId, state)
      return { states: newStates }
    })
  },

  setActivePipeline: (projectId) => set({ activePipelineId: projectId }),
  setLastReport: (report) => set({ lastReport: report }),
  setLastError: (error) => set({ lastError: error }),
  setShowingReport: (showing) => set({ showingReport: showing }),

  // Get state for a project
  getState: (projectId) => {
    return get().states.get(projectId) || defaultState
  },

  // Check if pipeline is running
  isRunning: (projectId) => {
    if (projectId) {
      const state = get().states.get(projectId)
      if (!state) return false
      return state.stage !== 'idle' && state.stage !== 'done' && state.stage !== 'error'
    }
    return get().activePipelineId !== null
  },

  // Run pipeline
  runPipeline: async (projectId, dryRun = true) => {
    set({ lastError: null, lastReport: null, activePipelineId: projectId })

    // Set initial state
    get().updateState(projectId, {
      stage: 'detecting',
      currentRepo: projectId,
      progress: 0,
    })

    try {
      const result = await window.api.invoke<{
        success: boolean
        report?: SyncReport
        error?: string
      }>('pipeline:run', { repoId: projectId, dryRun })

      if (result?.success) {
        set({ lastReport: result.report ?? null, activePipelineId: null })
        get().updateState(projectId, {
          stage: 'done',
          currentRepo: projectId,
          progress: 100,
          lastRun: new Date().toISOString(),
        })
        return result.report ?? null
      } else {
        set({ lastError: result?.error ?? 'Unknown error', activePipelineId: null })
        get().updateState(projectId, {
          stage: 'error',
          currentRepo: projectId,
          progress: 0,
          error: result?.error,
        })
        return null
      }
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Pipeline failed'
      set({ lastError: error, activePipelineId: null })
      get().updateState(projectId, {
        stage: 'error',
        currentRepo: projectId,
        progress: 0,
        error,
      })
      return null
    }
  },

  // Cancel pipeline
  cancelPipeline: async (projectId) => {
    try {
      const result = await window.api.invoke<boolean>('pipeline:cancel', projectId)

      if (result && projectId) {
        get().updateState(projectId, {
          stage: 'idle',
          progress: 0,
        })
        set({ activePipelineId: null })
      }

      return result ?? false
    } catch {
      return false
    }
  },

  // Refresh status
  refreshStatus: async (projectId) => {
    try {
      const status = await window.api.invoke<PipelineState>('pipeline:status', projectId)

      if (projectId && status) {
        get().updateState(projectId, status)
      } else if (status?.currentRepo) {
        get().updateState(status.currentRepo, status)
      }
    } catch {
      // Ignore refresh errors
    }
  },
}))

// Subscribe to pipeline state changes from main process
if (typeof window !== 'undefined' && window.api) {
  window.api.on('pipeline:state-changed', (...args: unknown[]) => {
    const state = args[1] as PipelineState
    if (state?.currentRepo) {
      usePipelineStore.getState().updateState(state.currentRepo, state)
    }
  })
}
