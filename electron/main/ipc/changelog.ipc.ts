import type { IpcMain } from 'electron'
import { dialog } from 'electron'
import fs from 'fs'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { safeHandle } from './ipc-wrapper'
import { ChangelogService } from '../services/changelog.service'
import type { ChangelogParams, ChangelogResult } from '../../../shared/types/changelog.types'

export function registerChangelogHandlers(ipcMain: IpcMain): void {
  safeHandle(
    ipcMain,
    IPC_CHANNELS.CHANGELOG_GENERATE,
    async (_event, params: ChangelogParams): Promise<ChangelogResult> => {
      try {
        return ChangelogService.generate(params)
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error al generar changelog',
          totalEvents: 0,
          startDate: params.startDate,
          endDate: params.endDate,
        }
      }
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.CHANGELOG_DOWNLOAD,
    async (
      _event,
      markdown: string,
      projectName: string
    ): Promise<{ success: boolean; error?: string }> => {
      try {
        const safeName =
          projectName.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\s\-_]/g, '').trim() || 'proyecto'

        const result = await dialog.showSaveDialog({
          defaultPath: `${safeName}-changelog.md`,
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
