import { useState, useEffect, useCallback, lazy, Suspense } from 'react'
import {
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Download,
  Loader2,
  FolderSync,
  Clock,
  AlertTriangle,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { useRepoSync, useRepoSyncWithConflicts, type RepoSyncInfo } from '../../hooks/use-repo-sync'
const ConflictResolutionDialog = lazy(() =>
  import('../sync-hub/conflict-resolution-dialog').then((m) => ({
    default: m.ConflictResolutionDialog,
  }))
)
import type { SyncRepoStatus as SyncStatus } from '../../../../shared/types/project.types'

interface SyncRepoStatusProps {
  owner: string
  repo: string
  branch?: string
  token?: string
  disabled?: boolean
  className?: string
  projectId?: string
  onSyncComplete?: (info: RepoSyncInfo) => void
  onConflictsChange?: (count: number) => void
}

const statusConfig: Record<
  SyncStatus,
  { icon: typeof CheckCircle2; color: string; label: string }
> = {
  not_cloned: { icon: Download, color: 'text-muted-foreground', label: 'No sincronizado' },
  cloning: { icon: Loader2, color: 'text-blue-500', label: 'Clonando...' },
  synced: { icon: CheckCircle2, color: 'text-green-500', label: 'Sincronizado' },
  syncing: { icon: RefreshCw, color: 'text-blue-500', label: 'Sincronizando...' },
  error: { icon: AlertCircle, color: 'text-destructive', label: 'Error' },
}

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'ahora'
  if (diffMins < 60) return `hace ${diffMins}m`
  if (diffHours < 24) return `hace ${diffHours}h`
  return `hace ${diffDays}d`
}

export function SyncRepoStatus({
  owner,
  repo,
  branch,
  token,
  disabled = false,
  className,
  projectId,
  onSyncComplete,
  onConflictsChange,
}: SyncRepoStatusProps) {
  // Usar hook con conflictos si hay projectId, sino el básico
  const repoSyncBasic = useRepoSync()
  const repoSyncWithConflicts = useRepoSyncWithConflicts({
    projectId: projectId ?? null,
    onConflictsDetected: onConflictsChange,
  })

  const repoSync = projectId ? repoSyncWithConflicts : repoSyncBasic
  const { sync, getStatus, isSyncing } = repoSync
  const conflictCount = projectId ? repoSyncWithConflicts.conflictCount : 0

  const [info, setInfo] = useState<RepoSyncInfo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [localSyncing, setLocalSyncing] = useState(false)
  const [showConflictDialog, setShowConflictDialog] = useState(false)

  const currentlySyncing = localSyncing || isSyncing(owner, repo)
  const effectiveStatus: SyncStatus = currentlySyncing
    ? info?.exists
      ? 'syncing'
      : 'cloning'
    : info?.status || 'not_cloned'

  const config = statusConfig[effectiveStatus]
  const Icon = config.icon

  // Cargar estado inicial
  const loadStatus = useCallback(async () => {
    try {
      const status = await getStatus(owner, repo)
      setInfo(status)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al obtener estado')
    }
  }, [owner, repo, getStatus])

  useEffect(() => {
    loadStatus()
  }, [loadStatus])

  const handleSync = async () => {
    if (currentlySyncing || disabled) return

    setLocalSyncing(true)
    setError(null)

    try {
      const result = await sync(owner, repo, { branch, token })

      if (!result.success) {
        setError(result.error || 'Error al sincronizar')
      }

      // Recargar estado
      const newStatus = await getStatus(owner, repo)
      setInfo(newStatus)
      onSyncComplete?.(newStatus)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al sincronizar')
    } finally {
      setLocalSyncing(false)
    }
  }

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {/* Status badge */}
      <div
        className={cn('flex items-center gap-1.5 text-xs', config.color)}
        title={error || config.label}
      >
        <Icon
          className={cn(
            'h-3.5 w-3.5',
            (effectiveStatus === 'syncing' || effectiveStatus === 'cloning') && 'animate-spin'
          )}
        />
        {info?.latestCommitDate && effectiveStatus === 'synced' && (
          <span className="text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatTimeAgo(info.latestCommitDate)}
          </span>
        )}
      </div>

      {/* Badge de conflictos */}
      {projectId && conflictCount > 0 && (
        <button
          type="button"
          onClick={() => setShowConflictDialog(true)}
          className={cn(
            'flex items-center gap-1 rounded px-2 py-1 text-xs transition-colors',
            'bg-amber-500/20 text-amber-700 dark:text-amber-400',
            'hover:bg-amber-500/30'
          )}
          title={`${conflictCount} conflicto${conflictCount !== 1 ? 's' : ''} pendiente${conflictCount !== 1 ? 's' : ''}`}
        >
          <AlertTriangle className="h-3 w-3" />
          <span>{conflictCount}</span>
        </button>
      )}

      {/* Sync button */}
      <button
        type="button"
        onClick={handleSync}
        disabled={currentlySyncing || disabled}
        className={cn(
          'flex items-center gap-1 rounded px-2 py-1 text-xs transition-colors',
          'border border-border hover:bg-accent hover:text-accent-foreground',
          'disabled:opacity-50 disabled:cursor-not-allowed'
        )}
        title={info?.exists ? 'Actualizar desde remoto' : 'Clonar repositorio'}
      >
        {currentlySyncing ? (
          <>
            <Loader2 className="h-3 w-3 animate-spin" />
            <span className="sr-only">Sincronizando</span>
          </>
        ) : (
          <>
            <FolderSync className="h-3 w-3" />
            <span>Sync</span>
          </>
        )}
      </button>

      {/* Error tooltip */}
      {error && (
        <div className="text-xs text-destructive max-w-[150px] truncate" title={error}>
          {error}
        </div>
      )}

      {/* Diálogo de resolución de conflictos */}
      {projectId && (
        <Suspense fallback={null}>
          <ConflictResolutionDialog
            open={showConflictDialog}
            onOpenChange={setShowConflictDialog}
            projectId={projectId}
            onResolved={() => {
              onConflictsChange?.(0)
              repoSyncWithConflicts.loadConflicts()
            }}
          />
        </Suspense>
      )}
    </div>
  )
}

/**
 * Componente compacto solo con el badge de estado
 */
export function SyncStatusBadge({
  status,
  lastSync,
  className,
}: {
  status: SyncStatus
  lastSync?: string
  className?: string
}) {
  const config = statusConfig[status]
  const Icon = config.icon

  return (
    <div
      className={cn('flex items-center gap-1 text-xs', config.color, className)}
      title={config.label}
    >
      <Icon
        className={cn('h-3 w-3', (status === 'syncing' || status === 'cloning') && 'animate-spin')}
      />
      {lastSync && status === 'synced' && (
        <span className="text-muted-foreground">{formatTimeAgo(lastSync)}</span>
      )}
    </div>
  )
}
