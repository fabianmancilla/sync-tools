import { useState, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Database,
  Calendar,
  Edit3,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { cn } from '../../lib/utils'
import { useSyncConflicts } from '../../hooks/use-sync-conflicts'
import type {
  SyncConflict,
  SyncConflictResolution,
} from '../../../../shared/types/homologation.types'

interface ConflictResolutionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
  onResolved?: () => void
}

export function ConflictResolutionDialog({
  open,
  onOpenChange,
  projectId,
  onResolved,
}: ConflictResolutionDialogProps) {
  const {
    conflicts,
    loading,
    resolving,
    error,
    loadConflicts,
    resolveConflict,
    resolveAllWith,
    clearError,
  } = useSyncConflicts(projectId)

  const [expandedConflict, setExpandedConflict] = useState<string | null>(null)
  const [manualValues, setManualValues] = useState<Record<string, string>>({})

  // Cargar conflictos al abrir
  useEffect(() => {
    if (open && projectId) {
      loadConflicts()
    }
  }, [open, projectId, loadConflicts])

  // Limpiar estado al cerrar
  useEffect(() => {
    if (!open) {
      setExpandedConflict(null)
      setManualValues({})
      clearError()
    }
  }, [open, clearError])

  const handleResolve = useCallback(
    async (conflict: SyncConflict, resolution: SyncConflictResolution) => {
      const manualValue = resolution === 'manual' ? manualValues[conflict.id] : undefined

      if (resolution === 'manual' && !manualValue) {
        toast.error('Ingresa un valor manual')
        return
      }

      const success = await resolveConflict(conflict.id, resolution, manualValue)

      if (success) {
        toast.success('Conflicto resuelto', {
          description: getResolutionLabel(resolution),
        })
        onResolved?.()
      }
    },
    [resolveConflict, manualValues, onResolved]
  )

  const handleResolveAll = useCallback(
    async (resolution: SyncConflictResolution) => {
      const result = await resolveAllWith(resolution)

      if (result.success > 0) {
        toast.success(`${result.success} conflictos resueltos`, {
          description: result.failed > 0 ? `${result.failed} fallaron` : undefined,
        })
        onResolved?.()
      }

      if (result.failed > 0 && result.success === 0) {
        toast.error(`${result.failed} conflictos fallaron`)
      }
    },
    [resolveAllWith, onResolved]
  )

  const handleClose = () => {
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Conflictos de Sincronización
          </DialogTitle>
          <DialogDescription>
            Se detectaron diferencias entre los datos locales y Monday. Selecciona cómo resolver
            cada conflicto.
          </DialogDescription>
        </DialogHeader>

        {/* Error */}
        {error && (
          <div className="mx-1 p-3 bg-destructive/10 border border-destructive/30 rounded-lg flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-destructive mt-0.5" />
            <div className="flex-1">
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="link" size="sm" className="p-0 h-auto text-xs" onClick={clearError}>
                Cerrar
              </Button>
            </div>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground mb-4" />
            <p className="text-sm text-muted-foreground">Cargando conflictos...</p>
          </div>
        )}

        {/* No conflicts */}
        {!loading && conflicts.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <Check className="w-12 h-12 mb-4 text-green-500" />
            <p className="font-medium">Sin conflictos</p>
            <p className="text-sm">No hay conflictos de sincronización pendientes</p>
          </div>
        )}

        {/* Conflicts list */}
        {!loading && conflicts.length > 0 && (
          <>
            {/* Bulk actions */}
            <div className="flex items-center justify-between px-1 py-2 border-b border-border">
              <span className="text-sm text-muted-foreground">
                {conflicts.length} conflicto{conflicts.length !== 1 ? 's' : ''} pendiente
                {conflicts.length !== 1 ? 's' : ''}
              </span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={loadConflicts} disabled={loading}>
                  <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
                  Recargar
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleResolveAll('use_local')}
                  disabled={!!resolving}
                >
                  <Database className="w-4 h-4 text-blue-500" />
                  Usar todos local
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleResolveAll('use_monday')}
                  disabled={!!resolving}
                >
                  <Calendar className="w-4 h-4 text-purple-500" />
                  Usar todos Monday
                </Button>
              </div>
            </div>

            {/* Conflicts */}
            <div className="flex-1 overflow-y-auto divide-y divide-border">
              {conflicts.map((conflict) => (
                <ConflictCard
                  key={conflict.id}
                  conflict={conflict}
                  isExpanded={expandedConflict === conflict.id}
                  isResolving={resolving === conflict.id}
                  manualValue={manualValues[conflict.id] || ''}
                  onToggleExpand={() =>
                    setExpandedConflict(expandedConflict === conflict.id ? null : conflict.id)
                  }
                  onManualValueChange={(value) =>
                    setManualValues((prev) => ({
                      ...prev,
                      [conflict.id]: value,
                    }))
                  }
                  onResolve={(resolution) => handleResolve(conflict, resolution)}
                />
              ))}
            </div>
          </>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface ConflictCardProps {
  conflict: SyncConflict
  isExpanded: boolean
  isResolving: boolean
  manualValue: string
  onToggleExpand: () => void
  onManualValueChange: (value: string) => void
  onResolve: (resolution: SyncConflictResolution) => void
}

function ConflictCard({
  conflict,
  isExpanded,
  isResolving,
  manualValue,
  onToggleExpand,
  onManualValueChange,
  onResolve,
}: ConflictCardProps) {
  return (
    <div className="p-4">
      {/* Header */}
      <div className="flex items-start gap-3 cursor-pointer" onClick={onToggleExpand}>
        {isExpanded ? (
          <ChevronDown className="w-4 h-4 mt-1 text-muted-foreground" />
        ) : (
          <ChevronRight className="w-4 h-4 mt-1 text-muted-foreground" />
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium truncate">{conflict.featureName}</span>
            <span className="text-xs text-muted-foreground">•</span>
            <span className="text-sm text-muted-foreground truncate">
              {conflict.mondayItemName}
            </span>
          </div>

          <div className="flex items-center gap-2 mt-1">
            <span className="px-2 py-0.5 bg-amber-500/20 text-amber-700 dark:text-amber-400 rounded text-xs font-medium">
              {getFieldLabel(conflict.field)}
            </span>
            <span className="text-xs text-muted-foreground">
              Detectado: {new Date(conflict.detectedAt).toLocaleString()}
            </span>
          </div>
        </div>

        {isResolving && <Loader2 className="w-4 h-4 animate-spin text-primary" />}
      </div>

      {/* Expanded content */}
      {isExpanded && (
        <div className="mt-4 ml-7 space-y-4">
          {/* Value comparison */}
          <div className="grid grid-cols-[1fr_auto_1fr] gap-4 items-center">
            {/* Local value */}
            <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <Database className="w-4 h-4 text-blue-500" />
                <span className="text-xs font-medium text-blue-700 dark:text-blue-400">Local</span>
              </div>
              <p className="text-sm font-mono break-all">{formatValue(conflict.localValue)}</p>
            </div>

            {/* Arrow */}
            <div className="flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
            </div>

            {/* Monday value */}
            <div className="p-3 bg-purple-500/10 border border-purple-500/30 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <Calendar className="w-4 h-4 text-purple-500" />
                <span className="text-xs font-medium text-purple-700 dark:text-purple-400">
                  Monday
                </span>
              </div>
              <p className="text-sm font-mono break-all">{formatValue(conflict.mondayValue)}</p>
            </div>
          </div>

          {/* Manual value input */}
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">
              Valor manual (opcional)
            </label>
            <Input
              value={manualValue}
              onChange={(e) => onManualValueChange(e.target.value)}
              placeholder="Ingresa un valor personalizado..."
              className="h-8"
            />
          </div>

          {/* Resolution buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation()
                onResolve('use_local')
              }}
              disabled={isResolving}
              className="text-blue-600 dark:text-blue-400 border-blue-500/50 hover:bg-blue-500/10"
            >
              <Database className="w-4 h-4" />
              Usar Local
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation()
                onResolve('use_monday')
              }}
              disabled={isResolving}
              className="text-purple-600 dark:text-purple-400 border-purple-500/50 hover:bg-purple-500/10"
            >
              <Calendar className="w-4 h-4" />
              Usar Monday
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation()
                onResolve('manual')
              }}
              disabled={isResolving || !manualValue}
              className="text-amber-600 dark:text-amber-400 border-amber-500/50 hover:bg-amber-500/10"
            >
              <Edit3 className="w-4 h-4" />
              Usar Manual
            </Button>

            <Button
              size="sm"
              variant="ghost"
              onClick={(e) => {
                e.stopPropagation()
                onResolve('merge')
              }}
              disabled={isResolving}
              className="text-muted-foreground"
            >
              <X className="w-4 h-4" />
              Omitir
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function getFieldLabel(field: string): string {
  const labels: Record<string, string> = {
    status: 'Estado',
    progress: 'Progreso',
    description: 'Descripción',
    classifier: 'Clasificador',
    metadata: 'Metadata',
  }
  return labels[field] || field
}

function formatValue(value: string | number | null): string {
  if (value === null || value === undefined) return '(vacío)'
  if (typeof value === 'number') return String(value)
  if (value === '') return '(vacío)'
  return value
}

function getResolutionLabel(resolution: SyncConflictResolution): string {
  const labels: Record<SyncConflictResolution, string> = {
    use_local: 'Valor local aplicado',
    use_monday: 'Valor de Monday aplicado',
    manual: 'Valor manual aplicado',
    merge: 'Conflicto omitido',
  }
  return labels[resolution]
}
