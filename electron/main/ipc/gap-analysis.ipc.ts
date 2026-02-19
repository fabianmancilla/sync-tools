import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { GapAnalysisService } from '../services/gap-analysis.service'
import type { GapAnalysisParams } from '../../../shared/types/gap-analysis.types'
import { safeHandle } from './ipc-wrapper'

export function registerGapAnalysisHandlers(ipcMain: IpcMain): void {
  safeHandle(ipcMain, IPC_CHANNELS.GAP_ANALYSIS_RUN, async (_event, params: GapAnalysisParams) => {
    return GapAnalysisService.analyze(params.projectId, params.skipAI)
  })
}
