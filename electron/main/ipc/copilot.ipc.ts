import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { safeHandle } from './ipc-wrapper'
import { CopilotService } from '../services/ai/copilot/copilot.service'
import { createStreamBuffer } from '../../../shared/lib/ipc-buffer'
import type {
  CopilotSendMessagePayload,
  CopilotSendMessageResult,
  CopilotStreamChunk,
  MultiToolAction,
} from '../../../shared/types/copilot.types'

export function registerCopilotHandlers(ipcMain: IpcMain): void {
  safeHandle(
    ipcMain,
    IPC_CHANNELS.COPILOT_SEND_MESSAGE,
    async (event, payload: CopilotSendMessagePayload): Promise<CopilotSendMessageResult> => {
      const buffer = createStreamBuffer<CopilotStreamChunk>(
        (merged) => {
          try {
            if (!event.sender.isDestroyed()) {
              event.sender.send(IPC_CHANNELS.COPILOT_STREAM_CHUNK, merged)
            }
          } catch {
            // Window closed during streaming
          }
        },
        {
          intervalMs: 50,
          merge: (chunks) => ({
            type: 'text' as const,
            content: chunks.map((c) => c.content || '').join(''),
          }),
        }
      )

      try {
        const service = CopilotService.getInstance()

        const assistantMessage = await service.sendMessage(
          payload.projectId,
          payload.message,
          payload.selectedFeatureId,
          (chunk) => {
            if (event.sender.isDestroyed()) return
            if (chunk.type === 'text') {
              buffer.push(chunk)
            } else {
              // Flush pending text before sending discrete events immediately
              buffer.flush()
              try {
                if (!event.sender.isDestroyed()) {
                  event.sender.send(IPC_CHANNELS.COPILOT_STREAM_CHUNK, chunk)
                }
              } catch {
                // Window closed during streaming
              }
            }
          },
          undefined, // signal
          payload.modelOverride
        )

        buffer.destroy()
        return { success: true, assistantMessage }
      } catch (error) {
        buffer.destroy()
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error en el copilot',
        }
      }
    }
  )

  safeHandle(ipcMain, IPC_CHANNELS.COPILOT_GET_HISTORY, async (_event, projectId: string) => {
    const historyKey = projectId || '__global__'
    return CopilotService.getInstance().getHistory(historyKey)
  })

  safeHandle(ipcMain, IPC_CHANNELS.COPILOT_CLEAR_HISTORY, async (_event, projectId: string) => {
    const historyKey = projectId || '__global__'
    CopilotService.getInstance().clearHistory(historyKey)
    return { success: true }
  })

  safeHandle(ipcMain, IPC_CHANNELS.COPILOT_STOP_GENERATION, async (_event, projectId: string) => {
    const historyKey = projectId || '__global__'
    CopilotService.getInstance().stopGeneration(historyKey)
    return { success: true }
  })

  safeHandle(
    ipcMain,
    IPC_CHANNELS.COPILOT_CONFIRM_ACTION,
    async (_event, projectId: string, confirmed: boolean) => {
      const historyKey = projectId || '__global__'
      CopilotService.getInstance().confirmAction(historyKey, confirmed)
      return { success: true }
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.COPILOT_MULTI_TOOL_ACTION,
    async (_event, projectId: string, action: MultiToolAction) => {
      const historyKey = projectId || '__global__'
      CopilotService.getInstance().multiToolAction(historyKey, action)
      return { success: true }
    }
  )
}
