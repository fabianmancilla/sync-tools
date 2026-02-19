import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS, type IPCChannel } from '../../shared/constants/ipc-channels'

// API object to expose
const api = {
  // Invoke a handler in main process and wait for result
  invoke: <T>(channel: IPCChannel | string, ...args: unknown[]): Promise<T> => {
    return ipcRenderer.invoke(channel, ...args)
  },

  // Send a message to main process (no response)
  send: (channel: IPCChannel | string, ...args: unknown[]): void => {
    ipcRenderer.send(channel, ...args)
  },

  // Listen for messages from main process
  on: (channel: string, callback: (...args: unknown[]) => void): (() => void) => {
    const subscription = (_event: Electron.IpcRendererEvent, ...args: unknown[]) =>
      callback(...args)
    ipcRenderer.on(channel, subscription)
    return () => {
      ipcRenderer.removeListener(channel, subscription)
    }
  },

  // Remove a specific listener
  off: (channel: string, callback: (...args: unknown[]) => void): void => {
    ipcRenderer.removeListener(channel, callback)
  },

  // Listen for a single message from main process
  once: (channel: string, callback: (...args: unknown[]) => void): void => {
    ipcRenderer.once(channel, (_event, ...args) => callback(...args))
  },

  // Remove all listeners for a channel
  removeAllListeners: (channel: string): void => {
    ipcRenderer.removeAllListeners(channel)
  },

  // Expose channel names for type safety
  channels: IPC_CHANNELS,
}

// Expose as both 'api' and 'electronAPI' for flexibility
contextBridge.exposeInMainWorld('api', api)
contextBridge.exposeInMainWorld('electronAPI', api)

// TypeScript type declaration for the exposed API
type API = typeof api

declare global {
  interface Window {
    api: API
    electronAPI: API
  }
}
