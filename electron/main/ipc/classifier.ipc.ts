import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import type {
  ProjectClassifier,
  CreateClassifierParams,
  UpdateClassifierParams,
} from '../../../shared/types/classifier.types'
import { ClassifierService } from '../services/classifier.service'
import { safeHandle } from './ipc-wrapper'

export function registerClassifierHandlers(ipcMain: IpcMain) {
  safeHandle(
    ipcMain,
    IPC_CHANNELS.CLASSIFIER_LIST,
    async (_event, projectId: string): Promise<ProjectClassifier[]> => {
      return ClassifierService.list(projectId)
    }
  )

  // Create a new classifier
  safeHandle(
    ipcMain,
    IPC_CHANNELS.CLASSIFIER_CREATE,
    async (
      _event,
      projectId: string,
      params: CreateClassifierParams
    ): Promise<ProjectClassifier> => {
      return ClassifierService.create(projectId, params)
    }
  )

  // Update a classifier
  safeHandle(
    ipcMain,
    IPC_CHANNELS.CLASSIFIER_UPDATE,
    async (
      _event,
      projectId: string,
      classifierId: string,
      params: UpdateClassifierParams
    ): Promise<ProjectClassifier | null> => {
      return ClassifierService.update(projectId, classifierId, params)
    }
  )

  // Delete a classifier
  safeHandle(
    ipcMain,
    IPC_CHANNELS.CLASSIFIER_DELETE,
    async (_event, projectId: string, classifierId: string): Promise<boolean> => {
      return ClassifierService.delete(projectId, classifierId)
    }
  )

  // Sync classifiers from existing features
  safeHandle(ipcMain, IPC_CHANNELS.CLASSIFIER_SYNC, async (_event, projectId: string): Promise<void> => {
    ClassifierService.syncFromFeatures(projectId)
  })
}
