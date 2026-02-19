import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { DependencyAnalysisService } from '../services/dependency-analysis.service'
import type { DependencyAnalysisParams } from '../../../shared/types/dependency-analysis.types'
import { safeHandle } from './ipc-wrapper'

export function registerDependencyAnalysisHandlers(ipcMain: IpcMain): void {
  safeHandle(
    ipcMain,
    IPC_CHANNELS.DEPENDENCY_ANALYSIS_RUN,
    async (_event, params: DependencyAnalysisParams) => {
      return DependencyAnalysisService.analyze(params)
    }
  )
}
