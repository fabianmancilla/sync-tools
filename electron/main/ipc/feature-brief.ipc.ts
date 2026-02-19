import type { IpcMain } from 'electron'
import { dialog } from 'electron'
import fs from 'fs'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { safeHandle } from './ipc-wrapper'
import { FeatureBriefService } from '../services/feature-brief.service'
import type {
  FeatureBriefParams,
  FeatureBriefResult,
} from '../../../shared/types/feature-brief.types'

export function registerFeatureBriefHandlers(ipcMain: IpcMain): void {
  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_BRIEF_GENERATE,
    async (_event, params: FeatureBriefParams): Promise<FeatureBriefResult> => {
      try {
        return await FeatureBriefService.generate(params)
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error al generar feature brief',
        }
      }
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_BRIEF_DOWNLOAD,
    async (
      _event,
      markdown: string,
      featureName: string
    ): Promise<{ success: boolean; error?: string }> => {
      try {
        const safeName =
          featureName.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\s\-_]/g, '').trim() || 'feature-brief'

        const result = await dialog.showSaveDialog({
          defaultPath: `${safeName}-brief.md`,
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
