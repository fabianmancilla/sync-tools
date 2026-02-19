import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { safeHandle } from './ipc-wrapper'
import { SettingsService, type AppSettings } from '../services/settings.service'

export function registerSettingsHandlers(ipcMain: IpcMain) {
  safeHandle(ipcMain, IPC_CHANNELS.SETTINGS_GET, async (): Promise<AppSettings> => {
    return SettingsService.getAll()
  })

  safeHandle(
    ipcMain,
    IPC_CHANNELS.SETTINGS_SET,
    async (_event, settings: Partial<AppSettings>): Promise<{ success: boolean }> => {
      try {
        SettingsService.setAll(settings)
        return { success: true }
      } catch (error) {
        console.error('Error saving settings:', error)
        return { success: false }
      }
    }
  )
}
