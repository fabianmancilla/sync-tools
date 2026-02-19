import { useEffect, useState } from 'react'
import { Settings, RefreshCw, Loader2, Play, Trash2 } from 'lucide-react'
import { useProjectContext } from '../../../hooks/use-project-context'
import { useHITLStore } from '../../../store/hitl.store'
import { ReviewQueue } from '../../../components/hitl'
import { Button } from '../../../components/ui/button'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '../../../components/ui/alert-dialog'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../../../components/ui/dialog'
import { Label } from '../../../components/ui/label'
import { cn } from '../../../lib/utils'
import type { HITLMode } from '../../../../../shared/types/hitl.types'

const HITL_MODES: { value: HITLMode; label: string; description: string }[] = [
  {
    value: 'off',
    label: 'Desactivado',
    description: 'Las acciones se ejecutan automáticamente sin revisión',
  },
  {
    value: 'low_confidence',
    label: 'Baja confianza',
    description: 'Solo revisar acciones con confianza menor al umbral',
  },
  {
    value: 'always',
    label: 'Siempre',
    description: 'Todas las acciones requieren aprobación manual',
  },
]

export function ReviewPage() {
  const { project, projectId } = useProjectContext()
  const {
    actions,
    summary,
    settings,
    loading,
    executing,
    error,
    fetchQueue,
    fetchSettings,
    updateSettings,
    approveAction,
    rejectAction,
    approveAll,
    rejectAll,
    executeApproved,
    clearQueue,
  } = useHITLStore()

  const [showSettings, setShowSettings] = useState(false)
  const [showClearConfirm, setShowClearConfirm] = useState(false)
  const [localSettings, setLocalSettings] = useState(settings)

  useEffect(() => {
    if (projectId) {
      fetchQueue(projectId)
      fetchSettings(projectId)
    }
  }, [projectId, fetchQueue, fetchSettings])

  useEffect(() => {
    setLocalSettings(settings)
  }, [settings])

  const handleRefresh = () => {
    if (projectId) {
      fetchQueue(projectId)
    }
  }

  const handleSaveSettings = async () => {
    if (projectId) {
      await updateSettings(projectId, localSettings)
      setShowSettings(false)
    }
  }

  const handleExecuteApproved = async () => {
    if (projectId) {
      const result = await executeApproved(projectId)
      if (!result.success && result.error) {
        // Error ya manejado por el store
      }
    }
  }

  const handleClearQueue = () => {
    setShowClearConfirm(true)
  }

  const handleConfirmClear = async () => {
    if (projectId) {
      await clearQueue(projectId)
    }
    setShowClearConfirm(false)
  }

  const approvedCount = actions.filter((a) => a.status === 'approved').length

  if (!project || !projectId) {
    return null
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Revisión</h1>
          <p className="text-muted-foreground">Revisa y aprueba acciones antes de sincronizar</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={loading}>
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowSettings(true)}>
            <Settings className="h-4 w-4 mr-2" />
            Configurar
          </Button>
        </div>
      </div>

      {/* Current mode indicator */}
      <div className="bg-card border border-border rounded-lg p-4 flex items-center justify-between">
        <div>
          <span className="text-sm text-muted-foreground">Modo HITL:</span>
          <span className="ml-2 font-medium">
            {HITL_MODES.find((m) => m.value === settings.mode)?.label}
          </span>
        </div>
        {settings.mode === 'low_confidence' && (
          <span className="text-sm text-muted-foreground">
            Umbral: {Math.round(settings.confidenceThreshold * 100)}%
          </span>
        )}
      </div>

      {/* Execute approved actions */}
      {approvedCount > 0 && (
        <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4 flex items-center justify-between">
          <div>
            <span className="text-sm font-medium text-green-700 dark:text-green-400">
              {approvedCount} accion{approvedCount !== 1 ? 'es' : ''} aprobada
              {approvedCount !== 1 ? 's' : ''} lista{approvedCount !== 1 ? 's' : ''} para ejecutar
            </span>
          </div>
          <Button
            size="sm"
            onClick={handleExecuteApproved}
            disabled={executing}
            className="bg-green-600 hover:bg-green-700"
          >
            {executing ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Play className="w-4 h-4 mr-2" />
            )}
            Ejecutar aprobadas
          </Button>
        </div>
      )}

      {/* Clear queue option */}
      {summary.total > 0 && summary.pending === 0 && (
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClearQueue}
            className="text-muted-foreground"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Limpiar historial
          </Button>
        </div>
      )}

      {error && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive rounded-lg p-4">
          {error}
        </div>
      )}

      <ReviewQueue
        actions={actions}
        summary={summary}
        loading={loading}
        onApprove={(actionId) => approveAction(projectId, actionId)}
        onReject={(actionId, reason) => rejectAction(projectId, actionId, reason)}
        onApproveAll={() => approveAll(projectId)}
        onRejectAll={() => rejectAll(projectId)}
      />

      {/* Settings Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Configuración HITL</DialogTitle>
            <DialogDescription>
              Configura cuándo se requiere revisión humana antes de sincronizar
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Mode selection */}
            <div className="space-y-3">
              <Label>Modo de revisión</Label>
              <div className="space-y-2">
                {HITL_MODES.map((mode) => (
                  <button
                    key={mode.value}
                    onClick={() => setLocalSettings({ ...localSettings, mode: mode.value })}
                    className={cn(
                      'w-full text-left p-3 rounded-lg border transition-colors',
                      localSettings.mode === mode.value
                        ? 'border-primary bg-primary/5'
                        : 'border-border hover:border-primary/50'
                    )}
                  >
                    <div className="font-medium">{mode.label}</div>
                    <div className="text-sm text-muted-foreground">{mode.description}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Confidence threshold */}
            {localSettings.mode === 'low_confidence' && (
              <div className="space-y-3">
                <div className="flex justify-between">
                  <Label>Umbral de confianza</Label>
                  <span className="text-sm text-muted-foreground">
                    {Math.round(localSettings.confidenceThreshold * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={localSettings.confidenceThreshold * 100}
                  onChange={(e) =>
                    setLocalSettings({
                      ...localSettings,
                      confidenceThreshold: parseInt(e.target.value) / 100,
                    })
                  }
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  Acciones con confianza menor a{' '}
                  {Math.round(localSettings.confidenceThreshold * 100)}% requerirán revisión
                </p>
              </div>
            )}

            {/* Auto-expire */}
            <div className="space-y-3">
              <Label>Expiración automática</Label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="1"
                  max="168"
                  value={localSettings.autoExpireHours}
                  onChange={(e) =>
                    setLocalSettings({
                      ...localSettings,
                      autoExpireHours: parseInt(e.target.value) || 24,
                    })
                  }
                  className="w-20 px-3 py-1.5 bg-background border border-border rounded-md text-sm"
                />
                <span className="text-sm text-muted-foreground">horas</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Las acciones pendientes expirarán después de este tiempo
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSettings(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSaveSettings}>Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showClearConfirm} onOpenChange={setShowClearConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Limpiar cola de revisión</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminarán todas las acciones pendientes de la cola. Esta acción no se puede
              deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmClear}>Eliminar todo</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
