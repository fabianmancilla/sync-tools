import type { IpcMain } from 'electron'
import { dialog } from 'electron'
import fs from 'fs'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { safeHandle } from './ipc-wrapper'
import { ExportService } from '../services/export.service'
import { FeatureService } from '../services/feature.service'
import type { ExportFormat, ExportProjectResult } from '../../../shared/types/export.types'

export function registerExportHandlers(ipcMain: IpcMain) {
  safeHandle(
    ipcMain,
    IPC_CHANNELS.EXPORT_PROJECT,
    async (
      _event,
      projectId: string,
      format: ExportFormat,
      projectName: string
    ): Promise<ExportProjectResult> => {
      try {
        const features = FeatureService.list(projectId)
        if (features.length === 0) {
          return { success: false, error: 'El proyecto no tiene elementos para exportar' }
        }

        const content =
          format === 'csv'
            ? ExportService.generateCsv(projectId)
            : ExportService.generateJson(projectId, projectName)

        const safeName =
          projectName.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\s\-_]/g, '').trim() || 'proyecto'
        const ext = format === 'csv' ? 'csv' : 'json'
        const defaultName = `${safeName}-export.${ext}`

        const result = await dialog.showSaveDialog({
          defaultPath: defaultName,
          filters:
            format === 'csv'
              ? [{ name: 'CSV', extensions: ['csv'] }]
              : [{ name: 'JSON', extensions: ['json'] }],
        })

        if (result.canceled || !result.filePath) {
          return { success: false, error: 'cancelled' }
        }

        // BOM for CSV so Excel handles UTF-8 accents correctly
        const bom = format === 'csv' ? '\uFEFF' : ''
        fs.writeFileSync(result.filePath, bom + content, 'utf-8')

        return {
          success: true,
          filePath: result.filePath,
          featureCount: features.length,
        }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido al exportar',
        }
      }
    }
  )
}
