import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { safeHandle } from './ipc-wrapper'
import { PipelineService } from '../services/pipeline.service'
import type { PipelineRunParams, PipelineRunResult } from '../../../shared/types/ipc.types'
import type { PipelineState, PipelineStage } from '../../../shared/types/pipeline.types'

export function registerPipelineHandlers(ipcMain: IpcMain) {
  // Run pipeline for a project
  safeHandle(
    ipcMain,
    IPC_CHANNELS.PIPELINE_RUN,
    async (_event, params: PipelineRunParams): Promise<PipelineRunResult> => {
      try {
        const report = await PipelineService.run({
          projectId: params.repoId,
          dryRun: params.dryRun ?? true,
        })

        return {
          success: true,
          report,
        }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        }
      }
    }
  )

  // Get current pipeline status
  safeHandle(
    ipcMain,
    IPC_CHANNELS.PIPELINE_STATUS,
    async (_event, projectId?: string): Promise<PipelineState> => {
      if (projectId) {
        return PipelineService.getState(projectId)
      }

      // Return state of active pipeline or idle
      const activeId = PipelineService.getActiveProjectId()
      if (activeId) {
        return PipelineService.getState(activeId)
      }

      return {
        stage: 'idle',
        progress: 0,
      }
    }
  )

  // Cancel running pipeline
  safeHandle(
    ipcMain,
    IPC_CHANNELS.PIPELINE_CANCEL,
    async (_event, projectId?: string): Promise<boolean> => {
      const targetId = projectId || PipelineService.getActiveProjectId()
      if (!targetId) {
        return false
      }
      return PipelineService.cancel(targetId)
    }
  )

  // Run a single stage of the pipeline
  safeHandle(
    ipcMain,
    IPC_CHANNELS.PIPELINE_RUN_STAGE,
    async (_event, projectId: string, stage: PipelineStage) => {
      return PipelineService.runStage(projectId, stage)
    }
  )
}
