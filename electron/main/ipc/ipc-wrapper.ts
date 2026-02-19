import type { IpcMain, IpcMainInvokeEvent } from 'electron'

/**
 * Wraps an IPC handler with try/catch error logging.
 * Errors are logged with channel context and re-thrown to maintain existing renderer behavior.
 */
export function safeHandle(
  ipcMain: IpcMain,
  channel: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: (event: IpcMainInvokeEvent, ...args: any[]) => Promise<unknown> | unknown
): void {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      return await handler(event, ...args)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error(`[IPC:${channel}] ${message}`)
      throw error
    }
  })
}
