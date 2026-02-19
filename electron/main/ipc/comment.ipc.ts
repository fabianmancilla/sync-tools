import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { CommentService } from '../services/comment.service'
import type {
  FeatureCommentCreateParams,
  FeatureCommentUpdateParams,
} from '../../../shared/types/comment.types'
import { safeHandle } from './ipc-wrapper'
import { commentCreateSchema, commentUpdateSchema } from './ipc-schemas'

export function registerCommentHandlers(ipcMain: IpcMain): void {
  safeHandle(
    ipcMain,
    IPC_CHANNELS.COMMENT_LIST,
    async (_event, projectId: string, featureId: string) => {
      return CommentService.list(projectId, featureId)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.COMMENT_CREATE,
    async (_event, params: FeatureCommentCreateParams) => {
      commentCreateSchema.parse(params)
      return CommentService.create(params)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.COMMENT_UPDATE,
    async (_event, commentId: string, params: FeatureCommentUpdateParams) => {
      commentUpdateSchema.parse(params)
      return CommentService.update(commentId, params)
    }
  )

  safeHandle(ipcMain, IPC_CHANNELS.COMMENT_DELETE, async (_event, commentId: string) => {
    return CommentService.delete(commentId)
  })

  safeHandle(ipcMain, IPC_CHANNELS.COMMENT_COUNTS, async (_event, projectId: string) => {
    return CommentService.getCountsByProject(projectId)
  })
}
