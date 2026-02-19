import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { RiskAnalysisService } from '../services/risk-analysis.service'
import type { RiskAnalysisParams } from '../../../shared/types/risk-analysis.types'
import { safeHandle } from './ipc-wrapper'

export function registerRiskAnalysisHandlers(ipcMain: IpcMain): void {
  safeHandle(ipcMain, IPC_CHANNELS.RISK_ANALYSIS_RUN, async (_event, params: RiskAnalysisParams) => {
    return RiskAnalysisService.analyze(params.projectId)
  })
}
