import type { IpcMain } from 'electron'
import { dialog } from 'electron'
import fs from 'fs'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { safeHandle } from './ipc-wrapper'
import { ExecutiveSummaryService } from '../services/executive-summary.service'
import type {
  ExecutiveSummaryParams,
  ExecutiveSummaryResult,
} from '../../../shared/types/executive-summary.types'

export function registerExecutiveSummaryHandlers(ipcMain: IpcMain): void {
  safeHandle(
    ipcMain,
    IPC_CHANNELS.EXECUTIVE_SUMMARY_GENERATE,
    async (_event, params: ExecutiveSummaryParams): Promise<ExecutiveSummaryResult> => {
      try {
        return await ExecutiveSummaryService.generate(params)
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error al generar resumen ejecutivo',
        }
      }
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.EXECUTIVE_SUMMARY_DOWNLOAD,
    async (
      _event,
      markdown: string,
      projectName: string
    ): Promise<{ success: boolean; error?: string }> => {
      try {
        const safeName =
          projectName.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\s\-_]/g, '').trim() || 'proyecto'

        const result = await dialog.showSaveDialog({
          defaultPath: `${safeName}-resumen-ejecutivo.md`,
          filters: [{ name: 'Markdown', extensions: ['md'] }],
        })

        if (result.canceled || !result.filePath) {
          return { success: false, error: 'cancelled' }
        }

        fs.writeFileSync(result.filePath, markdown, 'utf-8')
        return { success: true }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )
}
