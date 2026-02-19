import type { IpcMain } from 'electron'
import { shell, dialog, app } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import type { SelectFolderResult } from '../../../shared/types/ipc.types'
import type { SelectImportFileResult, ImportSourceType } from '../../../shared/types/import.types'
import { ImportService } from '../services/import/import.service'
import { safeHandle } from './ipc-wrapper'

function getFiltersForSourceType(sourceType?: ImportSourceType): Electron.FileFilter[] {
  if (sourceType === 'folder') return []

  switch (sourceType) {
    case 'json':
      return [{ name: 'JSON', extensions: ['json'] }]
    case 'csv':
      return [{ name: 'CSV', extensions: ['csv'] }]
    case 'markdown':
      return [{ name: 'Markdown', extensions: ['md', 'markdown'] }]
    default:
      return [
        { name: 'Todos los soportados', extensions: ['json', 'csv', 'md', 'markdown'] },
        { name: 'JSON', extensions: ['json'] },
        { name: 'CSV', extensions: ['csv'] },
        { name: 'Markdown', extensions: ['md', 'markdown'] },
      ]
  }
}

export function registerSystemHandlers(ipcMain: IpcMain) {
  // Open a path in the system file explorer
  safeHandle(ipcMain, IPC_CHANNELS.SYSTEM_OPEN_PATH, async (_event, path: string): Promise<void> => {
    await shell.openPath(path)
  })

  // Open folder selection dialog
  safeHandle(ipcMain, IPC_CHANNELS.SYSTEM_SELECT_FOLDER, async (): Promise<SelectFolderResult> => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory', 'createDirectory'],
    })

    return {
      canceled: result.canceled,
      path: result.filePaths[0],
    }
  })

  // Open file selection dialog for import
  safeHandle(
    ipcMain,
    IPC_CHANNELS.SYSTEM_SELECT_FILE,
    async (_event, sourceType?: ImportSourceType): Promise<SelectImportFileResult> => {
      const filters = getFiltersForSourceType(sourceType)

      const result = await dialog.showOpenDialog({
        properties: sourceType === 'folder' ? ['openDirectory'] : ['openFile'],
        filters,
      })

      if (result.canceled || !result.filePaths[0]) {
        return { canceled: true }
      }

      const filePath = result.filePaths[0]
      const isDirectory = sourceType === 'folder'
      const detectedType = ImportService.detectSourceType(filePath, isDirectory)

      return {
        canceled: false,
        path: filePath,
        type: detectedType ?? undefined,
      }
    }
  )

  // Get app version
  safeHandle(ipcMain, IPC_CHANNELS.SYSTEM_GET_VERSION, async (): Promise<string> => {
    return app.getVersion()
  })
}
