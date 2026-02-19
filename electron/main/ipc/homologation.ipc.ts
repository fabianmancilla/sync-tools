import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { safeHandle } from './ipc-wrapper'
import { HomologationService } from '../services/sync/homologation.service'
import type {
  HomologationReport,
  HomologationApplyResult,
  HomologationBulkApplyResult,
  HomologationAnalyzeParams,
  HomologationApplyParams,
  HomologationBulkApplyParams,
} from '../../../shared/types/homologation.types'

export function registerHomologationHandlers(ipcMain: IpcMain) {
  // Analizar y sugerir matches
  safeHandle(
    ipcMain,
    IPC_CHANNELS.HOMOLOGATION_ANALYZE,
    async (
      _event,
      params: HomologationAnalyzeParams
    ): Promise<{ success: boolean; report?: HomologationReport; error?: string }> => {
      try {
        const service = HomologationService.getInstance()
        const report = await service.analyze(params)
        return { success: true, report }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  // Aplicar una sugerencia
  safeHandle(
    ipcMain,
    IPC_CHANNELS.HOMOLOGATION_APPLY,
    async (
      _event,
      params: HomologationApplyParams
    ): Promise<{ success: boolean; result?: HomologationApplyResult; error?: string }> => {
      try {
        const service = HomologationService.getInstance()
        const result = await service.apply(params)
        return { success: true, result }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  // Aplicar múltiples sugerencias
  safeHandle(
    ipcMain,
    IPC_CHANNELS.HOMOLOGATION_BULK_APPLY,
    async (
      _event,
      params: HomologationBulkApplyParams
    ): Promise<{ success: boolean; result?: HomologationBulkApplyResult; error?: string }> => {
      try {
        const service = HomologationService.getInstance()
        const result = await service.bulkApply(params)
        return { success: true, result }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  // Obtener último reporte
  safeHandle(
    ipcMain,
    IPC_CHANNELS.HOMOLOGATION_GET_REPORT,
    async (
      _event,
      projectId: string
    ): Promise<{ success: boolean; report?: HomologationReport | null; error?: string }> => {
      try {
        const service = HomologationService.getInstance()
        const report = service.getReport(projectId)
        return { success: true, report }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )
}
