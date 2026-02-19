import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import type { AppConfig } from '../../../shared/types/config.types'
import Store from 'electron-store'
import { safeHandle } from './ipc-wrapper'

const store = new Store<{ appConfig: AppConfig }>({
  defaults: {
    appConfig: {
      hitl_mode: 'low_confidence',
      theme: 'system',
    },
  },
})

export function registerConfigHandlers(ipcMain: IpcMain) {
  safeHandle(ipcMain, IPC_CHANNELS.CONFIG_GET_APP, async (): Promise<AppConfig> => {
    return store.get('appConfig')
  })

  safeHandle(
    ipcMain,
    IPC_CHANNELS.CONFIG_SET_APP,
    async (_event, config: Partial<AppConfig>): Promise<AppConfig> => {
      const currentConfig = store.get('appConfig')
      const newConfig = { ...currentConfig, ...config }
      store.set('appConfig', newConfig)
      return newConfig
    }
  )
}
