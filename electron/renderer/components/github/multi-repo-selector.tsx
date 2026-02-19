import { useState, useMemo, useEffect, useCallback } from 'react'
import {
  Github,
  Check,
  X,
  Plus,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  AlertCircle,
  Loader2,
  Trash2,
  HardDrive,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { useGitRemoteInfo, useGitHubRepoAccess } from '../../hooks/use-github'
import { useRepoSync } from '../../hooks/use-repo-sync'
import { RepoBranchSelector } from './repo-branch-selector'
import { SyncRepoStatus } from './sync-repo-status'
import type { SyncRepo } from '../../../../shared/types/project.types'

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}

interface MultiRepoSelectorProps {
  projectId: string | null
  value: SyncRepo[]
  onChange: (repos: SyncRepo[]) => void
  disabled?: boolean
  className?: string
  token?: string
}

export function MultiRepoSelector({
  projectId,
  value,
  onChange,
  disabled = false,
  className,
  token,
}: MultiRepoSelectorProps) {
  const { detect, loading: detectLoading } = useGitRemoteInfo(projectId)
  const { checkAccess } = useGitHubRepoAccess()
  const { listClones, cleanup, getTotalSize, sync } = useRepoSync()

  const [isExpanded, setIsExpanded] = useState(true)
  const [isAdding, setIsAdding] = useState(false)
  const [newOwner, setNewOwner] = useState('')
  const [newRepo, setNewRepo] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [orphanedClones, setOrphanedClones] = useState<
    Array<{ owner: string; repo: string; path: string }>
  >([])
  const [cleaningUp, setCleaningUp] = useState(false)
  const [totalSize, setTotalSize] = useState<number>(0)
  const [syncingAll, setSyncingAll] = useState(false)
  const [syncProgress, setSyncProgress] = useState<{ current: number; total: number } | null>(null)

  const repoKeys = useMemo(() => new Set(value.map((r) => `${r.owner}/${r.repo}`)), [value])

  // Cargar tamaño total de clones
  const loadTotalSize = useCallback(async () => {
    try {
      const result = await getTotalSize()
      setTotalSize(result.totalBytes)
    } catch {
      setTotalSize(0)
    }
  }, [getTotalSize])

  // Detectar clones huérfanos
  const checkOrphanedClones = useCallback(async () => {
    try {
      const allClones = await listClones()
      const enabledRepoKeys = new Set(
        value.filter((r) => r.enabled).map((r) => `${r.owner}/${r.repo}`)
      )
      const orphaned = allClones.filter((c) => !enabledRepoKeys.has(`${c.owner}/${c.repo}`))
      setOrphanedClones(orphaned)
    } catch {
      setOrphanedClones([])
    }
  }, [listClones, value])

  // Verificar clones huérfanos y tamaño al cambiar los repos
  useEffect(() => {
    checkOrphanedClones()
    loadTotalSize()
  }, [checkOrphanedClones, loadTotalSize])

  const handleCleanup = async () => {
    if (cleaningUp) return
    setCleaningUp(true)

    try {
      const activeRepos = value
        .filter((r) => r.enabled)
        .map((r) => ({ owner: r.owner, repo: r.repo }))
      await cleanup(activeRepos)
      await checkOrphanedClones()
      await loadTotalSize()
    } finally {
      setCleaningUp(false)
    }
  }

  const handleSyncAll = async () => {
    if (syncingAll) return
    setSyncingAll(true)

    const enabledRepos = value.filter((r) => r.enabled)
    const total = enabledRepos.length
    setSyncProgress({ current: 0, total })

    try {
      for (let i = 0; i < enabledRepos.length; i++) {
        const repo = enabledRepos[i]
        setSyncProgress({ current: i + 1, total })
        await sync(repo.owner, repo.repo, { branch: repo.branch || repo.defaultBranch, token })
      }
      // Actualizar tamaño después de sincronizar todos
      await loadTotalSize()
    } finally {
      setSyncingAll(false)
      setSyncProgress(null)
    }
  }

  const enabledReposCount = useMemo(() => value.filter((r) => r.enabled).length, [value])

  const handleAutoDetect = async () => {
    if (!projectId) return

    const result = await detect()
    if (result?.owner && result?.repo) {
      const key = `${result.owner}/${result.repo}`
      if (!repoKeys.has(key)) {
        // Verificar acceso
        setVerifying(true)
        try {
          const accessResult = await checkAccess(token, result.owner, result.repo)
          onChange([
            ...value,
            {
              owner: result.owner,
              repo: result.repo,
              fullName: `${result.owner}/${result.repo}`,
              enabled: true,
              isPrivate: accessResult.repoInfo?.private,
              defaultBranch: accessResult.repoInfo?.default_branch,
            },
          ])
        } catch {
          // Agregar de todos modos sin info adicional
          onChange([
            ...value,
            {
              owner: result.owner,
              repo: result.repo,
              fullName: `${result.owner}/${result.repo}`,
              enabled: true,
            },
          ])
        } finally {
          setVerifying(false)
        }
      }
    }
  }

  const handleAddRepo = async () => {
    const owner = newOwner.trim()
    const repo = newRepo.trim()

    if (!owner || !repo) {
      setAddError('Ingresa owner y nombre del repositorio')
      return
    }

    const key = `${owner}/${repo}`
    if (repoKeys.has(key)) {
      setAddError('Este repositorio ya está agregado')
      return
    }

    setAddError(null)
    setVerifying(true)

    try {
      const accessResult = await checkAccess(token, owner, repo)

      if (!accessResult.accessible) {
        setAddError(accessResult.error || 'No se puede acceder al repositorio')
        setVerifying(false)
        return
      }

      onChange([
        ...value,
        {
          owner,
          repo,
          fullName: `${owner}/${repo}`,
          enabled: true,
          isPrivate: accessResult.repoInfo?.private,
          defaultBranch: accessResult.repoInfo?.default_branch,
        },
      ])

      setNewOwner('')
      setNewRepo('')
      setIsAdding(false)
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Error al verificar el repositorio')
    } finally {
      setVerifying(false)
    }
  }

  const handleToggleEnabled = (fullName: string, enabled: boolean) => {
    onChange(value.map((r) => (r.fullName === fullName ? { ...r, enabled } : r)))
  }

  const handleBranchChange = (fullName: string, branch: string | null) => {
    onChange(
      value.map((r) => (r.fullName === fullName ? { ...r, branch: branch || undefined } : r))
    )
  }

  const handleRemoveRepo = (fullName: string) => {
    onChange(value.filter((r) => r.fullName !== fullName))
  }

  const handleCancelAdd = () => {
    setIsAdding(false)
    setNewOwner('')
    setNewRepo('')
    setAddError(null)
  }

  if (disabled) {
    return (
      <div
        className={cn(
          'rounded-lg border border-dashed border-border bg-muted/30 p-4 text-sm text-muted-foreground text-center',
          className
        )}
      >
        Configura un token de GitHub para agregar repositorios
      </div>
    )
  }

  return (
    <div className={cn('space-y-4', className)}>
      {/* Selected repos */}
      {value.length > 0 && (
        <div className="rounded-lg border border-border bg-card p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium">
                {value.length} repositorio{value.length !== 1 ? 's' : ''} configurado
                {value.length !== 1 ? 's' : ''}
              </span>
              {totalSize > 0 && (
                <span
                  className="flex items-center gap-1 text-xs text-muted-foreground"
                  title="Espacio en disco usado por clones locales"
                >
                  <HardDrive className="h-3 w-3" />
                  {formatBytes(totalSize)}
                </span>
              )}
              {enabledReposCount > 0 && (
                <button
                  type="button"
                  onClick={handleSyncAll}
                  disabled={syncingAll || cleaningUp}
                  className={cn(
                    'flex items-center gap-1.5 rounded px-2 py-1 text-xs transition-colors',
                    'bg-primary/10 text-primary',
                    'hover:bg-primary/20 disabled:opacity-50'
                  )}
                  title={`Sincronizar ${enabledReposCount} repositorio${enabledReposCount !== 1 ? 's' : ''} habilitado${enabledReposCount !== 1 ? 's' : ''}`}
                >
                  {syncingAll ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span>
                        {syncProgress
                          ? `${syncProgress.current}/${syncProgress.total}`
                          : 'Sincronizando...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-3 w-3" />
                      <span>Sync All</span>
                    </>
                  )}
                </button>
              )}
              {orphanedClones.length > 0 && (
                <button
                  type="button"
                  onClick={handleCleanup}
                  disabled={cleaningUp || syncingAll}
                  className={cn(
                    'flex items-center gap-1.5 rounded px-2 py-1 text-xs transition-colors',
                    'bg-amber-500/10 text-amber-600 dark:text-amber-400',
                    'hover:bg-amber-500/20 disabled:opacity-50'
                  )}
                  title={`Eliminar ${orphanedClones.length} clone${orphanedClones.length !== 1 ? 's' : ''} huérfano${orphanedClones.length !== 1 ? 's' : ''}`}
                >
                  {cleaningUp ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Trash2 className="h-3 w-3" />
                  )}
                  <span>Limpiar {orphanedClones.length}</span>
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="text-muted-foreground hover:text-foreground p-1"
            >
              {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          </div>

          {isExpanded && (
            <div className="space-y-2">
              {value.map((repo) => (
                <div
                  key={repo.fullName}
                  className={cn(
                    'flex items-center gap-3 rounded-md border px-3 py-2 text-sm',
                    repo.enabled
                      ? 'border-primary/30 bg-primary/5'
                      : 'border-border bg-muted/30 opacity-60'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleEnabled(repo.fullName, !repo.enabled)}
                    className={cn(
                      'w-5 h-5 rounded border flex items-center justify-center transition-colors',
                      repo.enabled
                        ? 'bg-primary border-primary text-primary-foreground'
                        : 'border-border hover:border-primary/50'
                    )}
                  >
                    {repo.enabled && <Check className="h-3 w-3" />}
                  </button>

                  <Github className="h-4 w-4 text-muted-foreground flex-shrink-0" />

                  <a
                    href={`https://github.com/${repo.fullName}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 truncate hover:underline"
                  >
                    {repo.fullName}
                  </a>

                  {repo.isPrivate && (
                    <span className="text-xs px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600">
                      Privado
                    </span>
                  )}

                  <SyncRepoStatus
                    owner={repo.owner}
                    repo={repo.repo}
                    branch={repo.branch || repo.defaultBranch}
                    token={token}
                    disabled={!repo.enabled}
                    projectId={projectId ?? undefined}
                  />

                  <RepoBranchSelector
                    owner={repo.owner}
                    repo={repo.repo}
                    value={repo.branch || repo.defaultBranch || null}
                    onChange={(branch) => handleBranchChange(repo.fullName, branch)}
                    token={token}
                    disabled={!repo.enabled}
                  />

                  <button
                    type="button"
                    onClick={() => handleRemoveRepo(repo.fullName)}
                    className="text-muted-foreground hover:text-destructive p-1"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add repo form */}
      {isAdding ? (
        <div className="rounded-lg border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Github className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">Agregar repositorio</span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="owner"
              value={newOwner}
              onChange={(e) => setNewOwner(e.target.value)}
              className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              disabled={verifying}
            />
            <span className="text-muted-foreground">/</span>
            <input
              type="text"
              placeholder="repo"
              value={newRepo}
              onChange={(e) => setNewRepo(e.target.value)}
              className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              disabled={verifying}
              onKeyDown={(e) => e.key === 'Enter' && handleAddRepo()}
            />
          </div>

          {addError && (
            <div className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4" />
              {addError}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddRepo}
              disabled={verifying}
              className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {verifying ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Verificando...
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Agregar
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleCancelAdd}
              disabled={verifying}
              className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-2 rounded-lg border border-dashed border-border px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground hover:border-primary/50 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Agregar repositorio
          </button>

          {projectId && (
            <button
              type="button"
              onClick={handleAutoDetect}
              disabled={detectLoading || verifying}
              className="flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-colors disabled:opacity-50"
            >
              <RefreshCw
                className={cn('h-4 w-4', (detectLoading || verifying) && 'animate-spin')}
              />
              Auto-detectar del proyecto
            </button>
          )}
        </div>
      )}

      {value.length === 0 && !isAdding && (
        <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 text-center">
          <Github className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">No hay repositorios configurados</p>
          <p className="text-xs text-muted-foreground mt-1">
            Agrega repositorios manualmente o auto-detecta del proyecto actual
          </p>
        </div>
      )}
    </div>
  )
}
