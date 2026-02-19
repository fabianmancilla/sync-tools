import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { ActivityService } from '../services/activity.service'
import type { ActivityQueryParams } from '../../../shared/types/activity.types'
import { safeHandle } from './ipc-wrapper'

export function registerActivityHandlers(ipcMain: IpcMain): void {
  safeHandle(
    ipcMain,
    IPC_CHANNELS.ACTIVITY_GET_BY_PROJECT,
    async (_event, params: ActivityQueryParams) => {
      return ActivityService.getByProject(params)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.ACTIVITY_GET_BY_FEATURE,
    async (_event, projectId: string, featureId: string) => {
      return ActivityService.getByFeature(projectId, featureId)
    }
  )
}
