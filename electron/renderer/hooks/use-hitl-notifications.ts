import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'

interface HITLNotificationPayload {
  projectId: string
  projectName: string
  pendingCount: number
  newActions: number
}

/**
 * Hook que escucha notificaciones de acciones HITL pendientes
 * y muestra toasts con opción de navegar a la página de revisión
 */
export function useHITLNotifications() {
  const navigate = useNavigate()

  useEffect(() => {
    const handleNotification = (...args: unknown[]) => {
      const payload = args[1] as HITLNotificationPayload
      const { projectId, projectName, pendingCount, newActions } = payload

      toast.warning(
        `${newActions} nueva${newActions !== 1 ? 's' : ''} acción${newActions !== 1 ? 'es' : ''} pendiente${newActions !== 1 ? 's' : ''}`,
        {
          description: `Proyecto: ${projectName} (${pendingCount} total)`,
          duration: 10000,
          action: {
            label: 'Revisar',
            onClick: () => navigate(`/projects/${projectId}/review`),
          },
        }
      )
    }

    const handleNavigate = (...args: unknown[]) => {
      const path = args[1] as string
      navigate(path)
    }

    // Suscribirse a notificaciones HITL
    const unsubscribeHITL = window.api.on(
      IPC_CHANNELS.HITL_PENDING_NOTIFICATION,
      handleNotification
    )

    // Suscribirse a navegación (desde notificación nativa de Electron)
    const unsubscribeNav = window.api.on('navigate', handleNavigate)

    return () => {
      unsubscribeHITL()
      unsubscribeNav()
    }
  }, [navigate])
}
