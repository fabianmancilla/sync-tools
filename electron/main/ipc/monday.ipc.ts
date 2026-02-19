import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import {
  MondayService,
  type MondayBoard,
  type MondayColumn,
  type MondayItem,
  type MondayTestResult,
} from '../services/monday.service'
import { safeHandle } from './ipc-wrapper'

export function registerMondayHandlers(ipcMain: IpcMain) {
  safeHandle(
    ipcMain,
    IPC_CHANNELS.MONDAY_TEST,
    async (_event, token?: string): Promise<MondayTestResult> => {
      const service = new MondayService(token)

      if (!service.hasToken()) {
        return {
          success: false,
          error: 'No API token configured',
        }
      }

      return service.testConnection()
    }
  )

  // Get all boards
  safeHandle(
    ipcMain,
    IPC_CHANNELS.MONDAY_BOARDS,
    async (_event, token?: string, limit = 50): Promise<MondayBoard[]> => {
      const service = new MondayService(token)

      if (!service.hasToken()) {
        throw new Error('Monday API token not configured')
      }

      return service.getBoards(limit)
    }
  )

  // Get items from a board
  safeHandle(
    ipcMain,
    IPC_CHANNELS.MONDAY_ITEMS,
    async (
      _event,
      token: string | undefined,
      boardId: string,
      limit = 100
    ): Promise<MondayItem[]> => {
      const service = new MondayService(token)

      if (!service.hasToken()) {
        throw new Error('Monday API token not configured')
      }

      return service.getBoardItems(boardId, limit)
    }
  )

  // Get a specific board by ID
  safeHandle(
    ipcMain,
    IPC_CHANNELS.MONDAY_BOARD,
    async (_event, token: string | undefined, boardId: string): Promise<MondayBoard | null> => {
      const service = new MondayService(token)

      if (!service.hasToken()) {
        throw new Error('Monday API token not configured')
      }

      return service.getBoard(boardId)
    }
  )

  // Get columns for a board
  safeHandle(
    ipcMain,
    IPC_CHANNELS.MONDAY_COLUMNS,
    async (_event, token: string | undefined, boardId: string): Promise<MondayColumn[]> => {
      const service = new MondayService(token)

      if (!service.hasToken()) {
        throw new Error('Monday API token not configured')
      }

      return service.getBoardColumns(boardId)
    }
  )
}
