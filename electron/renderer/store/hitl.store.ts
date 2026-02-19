import { create } from 'zustand'
import type { HITLAction, HITLSettings, HITLQueueSummary } from '../../../shared/types/hitl.types'

interface HITLState {
  // Data
  actions: HITLAction[]
  settings: HITLSettings
  summary: HITLQueueSummary

  // UI State
  loading: boolean
  executing: boolean
  error: string | null

  // Actions
  setActions: (actions: HITLAction[]) => void
  setSettings: (settings: HITLSettings) => void
  setSummary: (summary: HITLQueueSummary) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void

  // Async Actions
  fetchQueue: (projectId: string) => Promise<void>
  fetchSettings: (projectId: string) => Promise<void>
  updateSettings: (projectId: string, settings: Partial<HITLSettings>) => Promise<void>
  approveAction: (projectId: string, actionId: string) => Promise<void>
  rejectAction: (projectId: string, actionId: string, reason?: string) => Promise<void>
  approveAll: (projectId: string) => Promise<void>
  rejectAll: (projectId: string) => Promise<void>
  executeApproved: (projectId: string) => Promise<{ success: boolean; error?: string }>
  clearQueue: (projectId: string) => Promise<void>
}

const defaultSettings: HITLSettings = {
  mode: 'low_confidence',
  confidenceThreshold: 0.7,
  autoExpireHours: 24,
}

const defaultSummary: HITLQueueSummary = {
  total: 0,
  pending: 0,
  approved: 0,
  rejected: 0,
  expired: 0,
  executed: 0,
}

export const useHITLStore = create<HITLState>((set, get) => ({
  // Initial state
  actions: [],
  settings: defaultSettings,
  summary: defaultSummary,
  loading: false,
  executing: false,
  error: null,

  // Setters
  setActions: (actions) => set({ actions }),
  setSettings: (settings) => set({ settings }),
  setSummary: (summary) => set({ summary }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),

  // Fetch pending actions for a project
  fetchQueue: async (projectId: string) => {
    set({ loading: true, error: null })
    try {
      const result = await window.api.invoke<{ actions: HITLAction[]; summary: HITLQueueSummary }>(
        'hitl:getQueue',
        projectId
      )
      set({
        actions: result?.actions ?? [],
        summary: result?.summary ?? defaultSummary,
        loading: false,
      })
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to load HITL queue',
        loading: false,
      })
    }
  },

  // Fetch HITL settings for a project
  fetchSettings: async (projectId: string) => {
    try {
      const settings = await window.api.invoke<HITLSettings | null>('hitl:getSettings', projectId)
      set({ settings: settings ?? defaultSettings })
    } catch (_err) {
      set({ settings: defaultSettings })
    }
  },

  // Update HITL settings
  updateSettings: async (projectId: string, updates: Partial<HITLSettings>) => {
    set({ loading: true, error: null })
    try {
      const settings = await window.api.invoke<HITLSettings>(
        'hitl:updateSettings',
        projectId,
        updates
      )
      set({ settings: settings ?? get().settings, loading: false })
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to update settings',
        loading: false,
      })
    }
  },

  // Approve a single action
  approveAction: async (projectId: string, actionId: string) => {
    set({ loading: true, error: null })
    try {
      await window.api.invoke('hitl:approve', projectId, actionId)

      // Update local state
      const actions = get().actions.map((a) =>
        a.id === actionId
          ? { ...a, status: 'approved' as const, reviewedAt: new Date().toISOString() }
          : a
      )
      const pending = actions.filter((a) => a.status === 'pending').length

      set({
        actions,
        summary: { ...get().summary, pending, approved: get().summary.approved + 1 },
        loading: false,
      })
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to approve action',
        loading: false,
      })
    }
  },

  // Reject a single action
  rejectAction: async (projectId: string, actionId: string, reason?: string) => {
    set({ loading: true, error: null })
    try {
      await window.api.invoke('hitl:reject', projectId, actionId, reason)

      // Update local state
      const actions = get().actions.map((a) =>
        a.id === actionId
          ? {
              ...a,
              status: 'rejected' as const,
              reviewedAt: new Date().toISOString(),
              rejectionReason: reason,
            }
          : a
      )
      const pending = actions.filter((a) => a.status === 'pending').length

      set({
        actions,
        summary: { ...get().summary, pending, rejected: get().summary.rejected + 1 },
        loading: false,
      })
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to reject action',
        loading: false,
      })
    }
  },

  // Approve all pending actions
  approveAll: async (projectId: string) => {
    set({ loading: true, error: null })
    try {
      await window.api.invoke('hitl:approveAll', projectId)

      const pendingCount = get().actions.filter((a) => a.status === 'pending').length
      const actions = get().actions.map((a) =>
        a.status === 'pending'
          ? { ...a, status: 'approved' as const, reviewedAt: new Date().toISOString() }
          : a
      )

      set({
        actions,
        summary: {
          ...get().summary,
          pending: 0,
          approved: get().summary.approved + pendingCount,
        },
        loading: false,
      })
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to approve all',
        loading: false,
      })
    }
  },

  // Reject all pending actions
  rejectAll: async (projectId: string) => {
    set({ loading: true, error: null })
    try {
      await window.api.invoke('hitl:rejectAll', projectId)

      const pendingCount = get().actions.filter((a) => a.status === 'pending').length
      const actions = get().actions.map((a) =>
        a.status === 'pending'
          ? { ...a, status: 'rejected' as const, reviewedAt: new Date().toISOString() }
          : a
      )

      set({
        actions,
        summary: {
          ...get().summary,
          pending: 0,
          rejected: get().summary.rejected + pendingCount,
        },
        loading: false,
      })
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to reject all',
        loading: false,
      })
    }
  },

  // Execute all approved actions
  executeApproved: async (projectId: string) => {
    set({ executing: true, error: null })
    try {
      const result = await window.api.invoke<{
        success: boolean
        error?: string
        report?: unknown
      }>('hitl:executeApproved', projectId)

      if (result.success) {
        // Refresh queue after execution
        await get().fetchQueue(projectId)
      }

      set({ executing: false })
      return { success: result.success, error: result.error }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to execute approved actions'
      set({ error: errorMsg, executing: false })
      return { success: false, error: errorMsg }
    }
  },

  // Clear all actions from queue
  clearQueue: async (projectId: string) => {
    set({ loading: true, error: null })
    try {
      await window.api.invoke('hitl:clear', projectId)
      set({
        actions: [],
        summary: defaultSummary,
        loading: false,
      })
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to clear queue',
        loading: false,
      })
    }
  },
}))
