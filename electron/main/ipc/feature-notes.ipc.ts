import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { FeatureNotesService } from '../services/feature-notes.service'
import { safeHandle } from './ipc-wrapper'

export function registerFeatureNotesHandlers(ipcMain: IpcMain): void {
  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_NOTES_LIST,
    async (_event, projectId: string, featureId: string) => {
      return FeatureNotesService.list(projectId, featureId)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_NOTES_CREATE,
    async (
      _event,
      projectId: string,
      featureId: string,
      content: string,
      source: 'user' | 'copilot' = 'user'
    ) => {
      return FeatureNotesService.create(projectId, featureId, content, source)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_NOTES_UPDATE,
    async (_event, noteId: string, content: string) => {
      return FeatureNotesService.update(noteId, content)
    }
  )

  safeHandle(ipcMain, IPC_CHANNELS.FEATURE_NOTES_DELETE, async (_event, noteId: string) => {
    return FeatureNotesService.delete(noteId)
  })
}
