import { create } from 'zustand'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import {
  TOTAL_CHECKLIST_STEPS,
  type ChecklistStepId,
} from '../../../shared/constants/checklist.constants'
import type { AppSettings } from '../../../shared/types/settings.types'

interface ChecklistState {
  completedSteps: Set<ChecklistStepId>
  dismissed: boolean
  collapsed: boolean
  isLoaded: boolean
  showCelebration: boolean
  completedCount: number
  isAllComplete: boolean

  load: () => Promise<void>
  completeStep: (stepId: ChecklistStepId) => void
  dismiss: () => void
  toggleCollapsed: () => void
  reset: () => void
  hideCelebration: () => void
}

export const useChecklistStore = create<ChecklistState>((set, get) => ({
  completedSteps: new Set(),
  dismissed: false,
  collapsed: false,
  isLoaded: false,
  showCelebration: false,
  completedCount: 0,
  isAllComplete: false,

  load: async () => {
    try {
      const settings: AppSettings = await window.api.invoke(IPC_CHANNELS.SETTINGS_GET)
      const steps = new Set((settings.completedChecklistSteps ?? []) as ChecklistStepId[])
      const dismissed = settings.checklistDismissed ?? false
      set({
        completedSteps: steps,
        dismissed,
        isLoaded: true,
        completedCount: steps.size,
        isAllComplete: steps.size >= TOTAL_CHECKLIST_STEPS,
      })
    } catch {
      set({ isLoaded: true })
    }
  },

  completeStep: (stepId) => {
    const { completedSteps, dismissed } = get()
    if (completedSteps.has(stepId) || dismissed) return

    const next = new Set(completedSteps)
    next.add(stepId)
    const allComplete = next.size >= TOTAL_CHECKLIST_STEPS

    set({
      completedSteps: next,
      completedCount: next.size,
      isAllComplete: allComplete,
      showCelebration: allComplete,
    })

    window.api
      .invoke(IPC_CHANNELS.SETTINGS_SET, {
        completedChecklistSteps: [...next],
      })
      .catch(() => {})
  },

  dismiss: () => {
    set({ dismissed: true, showCelebration: false })
    window.api
      .invoke(IPC_CHANNELS.SETTINGS_SET, {
        checklistDismissed: true,
      })
      .catch(() => {})
  },

  toggleCollapsed: () => {
    set((s) => ({ collapsed: !s.collapsed }))
  },

  reset: () => {
    set({
      completedSteps: new Set(),
      dismissed: false,
      collapsed: false,
      completedCount: 0,
      isAllComplete: false,
      showCelebration: false,
    })
    window.api
      .invoke(IPC_CHANNELS.SETTINGS_SET, {
        completedChecklistSteps: [],
        checklistDismissed: false,
      })
      .catch(() => {})
  },

  hideCelebration: () => {
    set({ showCelebration: false })
  },
}))
