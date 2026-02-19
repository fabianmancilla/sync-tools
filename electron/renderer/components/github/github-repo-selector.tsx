import { useEffect, useState } from 'react'
import { Loader2, AlertCircle, Github, RefreshCw, Check, X, Pencil } from 'lucide-react'
import { cn } from '../../lib/utils'
import { useGitRemoteInfo, useGitHubRepoAccess } from '../../hooks/use-github'

interface GitHubRepoSelectorProps {
  projectId: string | null
  value: { owner: string | null; repo: string | null }
  onChange: (value: { owner: string | null; repo: string | null }) => void
  disabled?: boolean
  className?: string
  token?: string
}

export function GitHubRepoSelector({
  projectId,
  value,
  onChange,
  disabled = false,
  className,
  token,
}: GitHubRepoSelectorProps) {
  const {
    remoteInfo: _remoteInfo,
    loading: detectLoading,
    error: detectError,
    detect,
  } = useGitRemoteInfo(projectId)
  const { result: accessResult, loading: accessLoading, checkAccess } = useGitHubRepoAccess()

  const [isEditing, setIsEditing] = useState(false)
  const [editOwner, setEditOwner] = useState('')
  const [editRepo, setEditRepo] = useState('')
  const [hasAutoDetected, setHasAutoDetected] = useState(false)

  // Auto-detectar al montar si no hay valores y no está disabled
  useEffect(() => {
    if (projectId && !value.owner && !value.repo && !hasAutoDetected && !disabled) {
      handleAutoDetect()
    }
  }, [projectId, disabled])

  // Verificar acceso cuando hay owner/repo y no está disabled
  useEffect(() => {
    if (value.owner && value.repo && !disabled) {
      checkAccess(token, value.owner, value.repo)
    }
  }, [value.owner, value.repo, checkAccess, disabled, token])

  const handleAutoDetect = async () => {
    if (!projectId) return

    const result = await detect()
    setHasAutoDetected(true)

    if (result?.owner && result?.repo) {
      onChange({ owner: result.owner, repo: result.repo })
    }
  }

  const handleStartEdit = () => {
    setEditOwner(value.owner || '')
    setEditRepo(value.repo || '')
    setIsEditing(true)
  }

  const handleSaveEdit = () => {
    const owner = editOwner.trim() || null
    const repo = editRepo.trim() || null
    onChange({ owner, repo })
    setIsEditing(false)
  }

  const handleCancelEdit = () => {
    setIsEditing(false)
  }

  const handleClear = () => {
    onChange({ owner: null, repo: null })
  }

  const hasValue = value.owner && value.repo
  const _isLoading = detectLoading || accessLoading

  if (isEditing) {
    return (
      <div className={cn('space-y-3', className)}>
        <div className="flex items-center gap-2">
          <Github className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Repositorio GitHub</span>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="owner"
            value={editOwner}
            onChange={(e) => setEditOwner(e.target.value)}
            className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            disabled={disabled}
          />
          <span className="text-muted-foreground">/</span>
          <input
            type="text"
            placeholder="repo"
            value={editRepo}
            onChange={(e) => setEditRepo(e.target.value)}
            className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            disabled={disabled}
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSaveEdit}
            disabled={disabled}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            Guardar
          </button>
          <button
            type="button"
            onClick={handleCancelEdit}
            disabled={disabled}
            className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50"
          >
            <X className="h-3.5 w-3.5" />
            Cancelar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Github className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Repositorio GitHub</span>
        </div>

        {projectId && (
          <button
            type="button"
            onClick={handleAutoDetect}
            disabled={disabled || detectLoading}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', detectLoading && 'animate-spin')} />
            Auto-detectar
          </button>
        )}
      </div>

      {detectLoading ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          <span className="text-muted-foreground">Detectando repositorio...</span>
        </div>
      ) : hasValue ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2">
            <Github className="h-4 w-4 text-muted-foreground" />
            <a
              href={`https://github.com/${value.owner}/${value.repo}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium hover:underline"
            >
              {value.owner}/{value.repo}
            </a>

            {accessLoading ? (
              <Loader2 className="ml-auto h-4 w-4 animate-spin text-muted-foreground" />
            ) : accessResult?.accessible ? (
              <div className="ml-auto flex items-center gap-1.5 text-xs text-green-600">
                <Check className="h-3.5 w-3.5" />
                Accesible
              </div>
            ) : accessResult?.error ? (
              <div className="ml-auto flex items-center gap-1.5 text-xs text-destructive">
                <AlertCircle className="h-3.5 w-3.5" />
                Sin acceso
              </div>
            ) : null}

            <button
              type="button"
              onClick={handleStartEdit}
              disabled={disabled}
              className="p-1 hover:bg-accent rounded disabled:opacity-50"
              title="Editar"
            >
              <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={disabled}
              className="p-1 hover:bg-accent rounded disabled:opacity-50"
              title="Quitar"
            >
              <X className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          </div>

          {accessResult?.repoInfo && (
            <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                {accessResult.repoInfo.private && (
                  <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-600">
                    Privado
                  </span>
                )}
                <span>Branch: {accessResult.repoInfo.default_branch}</span>
              </div>
              {accessResult.repoInfo.description && (
                <p className="mt-1 line-clamp-2">{accessResult.repoInfo.description}</p>
              )}
            </div>
          )}

          {accessResult?.error && <p className="text-xs text-destructive">{accessResult.error}</p>}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 px-3 py-3 text-sm text-muted-foreground">
            <span>No hay repositorio configurado</span>
          </div>

          {detectError && (
            <p className="text-xs text-muted-foreground">
              No se pudo detectar automáticamente: {detectError}
            </p>
          )}

          <button
            type="button"
            onClick={handleStartEdit}
            disabled={disabled}
            className="flex items-center gap-1.5 text-sm text-primary hover:underline disabled:opacity-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            Configurar manualmente
          </button>
        </div>
      )}
    </div>
  )
}
