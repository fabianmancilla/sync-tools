import { BrowserWindow, Notification } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'

export interface HITLNotificationPayload {
  projectId: string
  projectName: string
  pendingCount: number
  newActions: number
}

class NotificationService {
  private lastNotifiedCounts: Map<string, number> = new Map()

  /**
   * Notifica al renderer sobre acciones HITL pendientes
   */
  notifyHITLPending(payload: HITLNotificationPayload): void {
    const { projectId, projectName, pendingCount, newActions } = payload

    // Notificar al renderer (toast in-app)
    const windows = BrowserWindow.getAllWindows()
    for (const win of windows) {
      win.webContents.send(IPC_CHANNELS.HITL_PENDING_NOTIFICATION, payload)
    }

    // Notificación nativa de Electron si la app no tiene foco
    const focusedWindow = BrowserWindow.getFocusedWindow()
    if (!focusedWindow && Notification.isSupported()) {
      const notification = new Notification({
        title: `Acciones pendientes - ${projectName}`,
        body: `${newActions} nueva${newActions !== 1 ? 's' : ''} acción${newActions !== 1 ? 'es' : ''} requiere${newActions === 1 ? '' : 'n'} revisión (${pendingCount} total)`,
        silent: false,
      })

      notification.on('click', () => {
        // Enfocar la ventana y navegar a review
        const win = BrowserWindow.getAllWindows()[0]
        if (win) {
          win.show()
          win.focus()
          win.webContents.send('navigate', `/projects/${projectId}/review`)
        }
      })

      notification.show()
    }

    this.lastNotifiedCounts.set(projectId, pendingCount)
  }

  /**
   * Resetea el conteo de notificaciones para un proyecto
   */
  resetCount(projectId: string): void {
    this.lastNotifiedCounts.delete(projectId)
  }

  /**
   * Obtiene el último conteo notificado
   */
  getLastCount(projectId: string): number {
    return this.lastNotifiedCounts.get(projectId) || 0
  }
}

export const notificationService = new NotificationService()
