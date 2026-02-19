import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { safeHandle } from './ipc-wrapper'
import { hitlService } from '../services/hitl.service'
import { PipelineService } from '../services/pipeline.service'
import type { HITLSettings, HITLAction } from '../../../shared/types/hitl.types'

export function registerHITLHandlers(ipcMain: IpcMain) {
  // Get queue and summary for a project
  safeHandle(ipcMain, IPC_CHANNELS.HITL_GET_QUEUE, async (_event, projectId: string) => {
    return hitlService.getQueue(projectId)
  })

  // Get HITL settings for a project
  safeHandle(ipcMain, IPC_CHANNELS.HITL_GET_SETTINGS, async (_event, projectId: string) => {
    return hitlService.getSettings(projectId)
  })

  // Update HITL settings for a project
  safeHandle(
    ipcMain,
    IPC_CHANNELS.HITL_UPDATE_SETTINGS,
    async (_event, projectId: string, settings: Partial<HITLSettings>) => {
      return hitlService.updateSettings(projectId, settings)
    }
  )

  // Approve a single action
  safeHandle(ipcMain, IPC_CHANNELS.HITL_APPROVE, async (_event, projectId: string, actionId: string) => {
    hitlService.approve(projectId, actionId)
    return { success: true }
  })

  // Reject a single action
  safeHandle(
    ipcMain,
    IPC_CHANNELS.HITL_REJECT,
    async (_event, projectId: string, actionId: string, reason?: string) => {
      hitlService.reject(projectId, actionId, reason)
      return { success: true }
    }
  )

  // Approve all pending actions
  safeHandle(ipcMain, IPC_CHANNELS.HITL_APPROVE_ALL, async (_event, projectId: string) => {
    const count = hitlService.approveAll(projectId)
    return { success: true, count }
  })

  // Reject all pending actions
  safeHandle(ipcMain, IPC_CHANNELS.HITL_REJECT_ALL, async (_event, projectId: string) => {
    const count = hitlService.rejectAll(projectId)
    return { success: true, count }
  })

  // Clear all actions for a project
  safeHandle(ipcMain, IPC_CHANNELS.HITL_CLEAR, async (_event, projectId: string) => {
    const count = hitlService.clear(projectId)
    return { success: true, count }
  })

  // Execute all approved actions
  safeHandle(ipcMain, IPC_CHANNELS.HITL_EXECUTE_APPROVED, async (_event, projectId: string) => {
    try {
      const report = await PipelineService.executeApprovedActions(projectId)
      return { success: true, report }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  })
}

// Helper to add actions to the queue (called from pipeline)
export function addToHITLQueue(
  projectId: string,
  actions: Omit<HITLAction, 'id' | 'status' | 'createdAt' | 'projectId'>[]
): HITLAction[] {
  return actions.map((action) =>
    hitlService.addAction({
      ...action,
      projectId,
    })
  )
}

// Helper to check if action requires HITL review
export function shouldRequireHITL(projectId: string, confidence: number): boolean {
  return hitlService.shouldRequireReview(projectId, confidence)
}
