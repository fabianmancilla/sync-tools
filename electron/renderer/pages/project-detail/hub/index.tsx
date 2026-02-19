import { useState, useCallback, useEffect, lazy, Suspense } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { useProjectContext } from '../../../hooks/use-project-context'
import { useSyncHub } from '../../../hooks/use-sync-hub'
import { usePipeline } from '../../../hooks/use-pipeline'
import { useSyncConflicts } from '../../../hooks/use-sync-conflicts'
import {
  StatsBar,
  SyncTable,
  HubToolbar,
  LinkDialog,
  HomologationPanel,
} from '../../../components/sync-hub'

const ConflictResolutionDialog = lazy(() =>
  import('../../../components/sync-hub/conflict-resolution-dialog').then((m) => ({
    default: m.ConflictResolutionDialog,
  }))
)
import type { SyncPlatform } from '../../../../../shared/types/sync-hub.types'

export function HubPage() {
  const { project, projectId } = useProjectContext()
  const { state, loading, error, refresh, link, unlink, createItem, syncItem } =
    useSyncHub(projectId)
  const { run: runPipeline, isRunning: isPipelineRunning } = usePipeline(projectId || undefined)
  const { conflicts, loadConflicts } = useSyncConflicts(projectId)

  const [actionLoading, setActionLoading] = useState(false)

  // Link dialog state
  const [linkDialogOpen, setLinkDialogOpen] = useState(false)
  const [linkDialogPlatform, setLinkDialogPlatform] = useState<SyncPlatform>('github')
  const [linkDialogFeatureId, setLinkDialogFeatureId] = useState('')
  const [linkDialogFeatureName, setLinkDialogFeatureName] = useState('')

  // Homologation panel state
  const [showHomologationPanel, setShowHomologationPanel] = useState(false)

  // Conflict dialog state
  const [showConflictDialog, setShowConflictDialog] = useState(false)

  // Load conflicts on mount and when state changes
  useEffect(() => {
    if (projectId) {
      loadConflicts()
    }
  }, [projectId, loadConflicts])

  // Handlers
  const handleRefresh = useCallback(async () => {
    await refresh()
  }, [refresh])

  const handleRunPipeline = useCallback(async () => {
    if (projectId) {
      await runPipeline(projectId, false)
      // Refresh after pipeline completes
      setTimeout(() => refresh(), 1000)
    }
  }, [projectId, runPipeline, refresh])

  const handleShowSuggestions = useCallback(() => {
    setShowHomologationPanel(true)
  }, [])

  const handleShowConflicts = useCallback(() => {
    setShowConflictDialog(true)
  }, [])

  const handleLink = useCallback(
    (featureId: string, platform: SyncPlatform) => {
      // Find feature name for dialog
      const item = state?.items.find((i) => i.featureId === featureId)
      setLinkDialogFeatureId(featureId)
      setLinkDialogFeatureName(item?.featureName || featureId)
      setLinkDialogPlatform(platform)
      setLinkDialogOpen(true)
    },
    [state?.items]
  )

  const handleLinkConfirm = useCallback(
    async (targetId: string | number) => {
      setActionLoading(true)
      try {
        await link({
          featureId: linkDialogFeatureId,
          platform: linkDialogPlatform,
          targetId,
        })
      } finally {
        setActionLoading(false)
      }
    },
    [link, linkDialogFeatureId, linkDialogPlatform]
  )

  const handleUnlink = useCallback(
    async (featureId: string, platform: SyncPlatform) => {
      setActionLoading(true)
      try {
        await unlink(featureId, platform)
      } finally {
        setActionLoading(false)
      }
    },
    [unlink]
  )

  const handleCreate = useCallback(
    async (featureId: string, platform: SyncPlatform) => {
      setActionLoading(true)
      try {
        const result = await createItem({ featureId, platform })
        if (!result.success) {
          alert(`Error: ${result.error}`)
        }
      } finally {
        setActionLoading(false)
      }
    },
    [createItem]
  )

  const handleSync = useCallback(
    async (featureId: string, platform: SyncPlatform) => {
      setActionLoading(true)
      try {
        await syncItem(featureId, 'push', [platform])
      } finally {
        setActionLoading(false)
      }
    },
    [syncItem]
  )

  if (!project || !projectId) {
    return null
  }

  if (loading && !state) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Sync Hub</h1>
          <p className="text-muted-foreground">
            Visualiza y sincroniza elementos con Monday y GitHub
          </p>
        </div>
        <HubToolbar
          pipelineStatus={state?.pipelineStatus || 'idle'}
          isRefreshing={loading || actionLoading}
          conflictCount={conflicts.length}
          onRefresh={handleRefresh}
          onRunPipeline={handleRunPipeline}
          onShowSuggestions={handleShowSuggestions}
          onShowConflicts={handleShowConflicts}
        />
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 mt-0.5 flex-shrink-0" />
          <div>
            <div className="font-medium">Error al cargar datos</div>
            <div className="text-sm opacity-90">{error}</div>
          </div>
        </div>
      )}

      {/* Configuration warnings */}
      {!project.githubOwner && !project.mondayBoardId && (
        <div className="bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 mt-0.5 flex-shrink-0" />
          <div>
            <div className="font-medium">Integraciones no configuradas</div>
            <div className="text-sm opacity-90">
              Configura Monday o GitHub en la pestaña Settings para habilitar la sincronización.
            </div>
          </div>
        </div>
      )}

      {/* Stats Bar */}
      {state && <StatsBar stats={state.stats} />}

      {/* Main Table */}
      {state && (
        <SyncTable
          items={state.items}
          onLink={handleLink}
          onUnlink={handleUnlink}
          onCreate={handleCreate}
          onSync={handleSync}
        />
      )}

      {/* Empty state */}
      {state && state.items.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <p>No hay elementos para mostrar.</p>
          <p className="text-sm mt-1">
            Crea elementos en el Mapa del Proyecto para comenzar a sincronizar.
          </p>
        </div>
      )}

      {/* Pipeline running indicator */}
      {isPipelineRunning && (
        <div className="fixed bottom-4 right-4 bg-primary text-primary-foreground px-4 py-2 rounded-lg shadow-lg flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Pipeline en ejecución...</span>
        </div>
      )}

      {/* Link Dialog */}
      <LinkDialog
        open={linkDialogOpen}
        onOpenChange={setLinkDialogOpen}
        platform={linkDialogPlatform}
        featureId={linkDialogFeatureId}
        featureName={linkDialogFeatureName}
        boardId={project.mondayBoardId}
        githubOwner={project.githubOwner}
        githubRepo={project.githubRepo}
        mondayToken={project.mondayToken}
        githubToken={project.githubToken}
        onLink={handleLinkConfirm}
        loading={actionLoading}
      />

      {/* Homologation Panel */}
      <HomologationPanel
        projectId={projectId}
        isOpen={showHomologationPanel}
        onClose={() => setShowHomologationPanel(false)}
        onApplied={() => refresh()}
      />

      {/* Conflict Resolution Dialog */}
      <Suspense fallback={null}>
        <ConflictResolutionDialog
          open={showConflictDialog}
          onOpenChange={setShowConflictDialog}
          projectId={projectId}
          onResolved={() => {
            refresh()
            loadConflicts()
          }}
        />
      </Suspense>
    </div>
  )
}
