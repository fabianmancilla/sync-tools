import { useState, useEffect } from 'react'
import { FolderOpen, Check, X, AlertCircle, Loader2, FolderGit2 } from 'lucide-react'
import { cn } from '../../lib/utils'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'

interface RepoPathEditorProps {
  value: string
  onChange: (path: string) => void
  disabled?: boolean
  className?: string
  /** Si hay syncRepos configurados, el path manual es opcional */
  hasSyncedRepos?: boolean
}

interface ValidationResult {
  valid: boolean
  error?: string
  isGitRepo?: boolean
}

export function RepoPathEditor({
  value,
  onChange,
  disabled = false,
  className,
  hasSyncedRepos = false,
}: RepoPathEditorProps) {
  const [localValue, setLocalValue] = useState(value)
  const [isEditing, setIsEditing] = useState(false)
  const [validating, setValidating] = useState(false)
  const [validation, setValidation] = useState<ValidationResult | null>(null)

  useEffect(() => {
    setLocalValue(value)
  }, [value])

  const validatePath = async (path: string): Promise<ValidationResult> => {
    // Si hay syncRepos y el path está vacío, es válido
    if (!path.trim()) {
      if (hasSyncedRepos) {
        return { valid: true }
      }
      return { valid: false, error: 'La ruta no puede estar vacía' }
    }

    try {
      // Intentar obtener el status git - si falla, no es un repo válido
      await window.api.invoke(IPC_CHANNELS.GIT_STATUS, path)
      return { valid: true, isGitRepo: true }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido'
      if (message.includes('does not exist') || message.includes('ENOENT')) {
        return { valid: false, error: 'La ruta no existe' }
      }
      if (message.includes('Not a git repository') || message.includes('not a git repository')) {
        return { valid: false, error: 'No es un repositorio Git válido' }
      }
      return { valid: false, error: message }
    }
  }

  const handleBrowse = async () => {
    try {
      const result = await window.api.invoke<{ canceled: boolean; path?: string }>(
        IPC_CHANNELS.SYSTEM_SELECT_FOLDER
      )

      if (!result.canceled && result.path) {
        setLocalValue(result.path)
        setValidating(true)
        const validationResult = await validatePath(result.path)
        setValidation(validationResult)
        setValidating(false)

        if (validationResult.valid) {
          onChange(result.path)
          setIsEditing(false)
        }
      }
    } catch (err) {
      console.error('Error selecting folder:', err)
    }
  }

  const handleSave = async () => {
    setValidating(true)
    const validationResult = await validatePath(localValue)
    setValidation(validationResult)
    setValidating(false)

    if (validationResult.valid) {
      onChange(localValue)
      setIsEditing(false)
    }
  }

  const handleCancel = () => {
    setLocalValue(value)
    setIsEditing(false)
    setValidation(null)
  }

  // Si no hay valor manual pero hay syncRepos, mostrar estado de auto-sync
  if (!isEditing && !value && hasSyncedRepos) {
    return (
      <div className={cn('space-y-2', className)}>
        <label className="text-sm font-medium">Repositorio local</label>
        <div className="flex items-center gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-2 text-sm text-green-700 dark:text-green-400">
            <Check className="h-4 w-4 shrink-0" />
            <span>Usando repositorios de GitHub sincronizados automáticamente</span>
          </div>
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            disabled={disabled}
            className="shrink-0 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent disabled:opacity-50"
            title="Configurar un repositorio local manualmente (opcional)"
          >
            Manual
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          El pipeline usará los repos clonados desde GitHub. Solo necesitas configurar esto si
          quieres usar un repositorio local diferente.
        </p>
      </div>
    )
  }

  if (!isEditing && value) {
    return (
      <div className={cn('space-y-2', className)}>
        <label className="text-sm font-medium">Repositorio local</label>
        <div className="flex items-center gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
            <FolderGit2 className="h-4 w-4 shrink-0" />
            <span className="truncate">{value}</span>
          </div>
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            disabled={disabled}
            className="shrink-0 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent disabled:opacity-50"
          >
            Cambiar
          </button>
          {hasSyncedRepos && (
            <button
              type="button"
              onClick={() => {
                onChange('')
                setLocalValue('')
              }}
              disabled={disabled}
              className="shrink-0 rounded-lg border border-destructive/30 px-3 py-2 text-sm text-destructive hover:bg-destructive/10 disabled:opacity-50"
              title="Quitar repositorio manual y usar los de GitHub"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {hasSyncedRepos && (
          <p className="text-xs text-muted-foreground">
            Tienes repos de GitHub configurados. Puedes quitar este path manual para usar los
            sincronizados automáticamente.
          </p>
        )}
      </div>
    )
  }

  return (
    <div className={cn('space-y-2', className)}>
      <label className="text-sm font-medium">Repositorio local</label>

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={localValue}
          onChange={(e) => {
            setLocalValue(e.target.value)
            setValidation(null)
          }}
          placeholder="/ruta/al/repositorio"
          disabled={disabled}
          className={cn(
            'flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50',
            validation && !validation.valid && 'border-destructive'
          )}
        />
        <button
          type="button"
          onClick={handleBrowse}
          disabled={disabled}
          className="flex shrink-0 items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent disabled:opacity-50"
          title="Examinar"
        >
          <FolderOpen className="h-4 w-4" />
          Examinar
        </button>
      </div>

      {validation && !validation.valid && (
        <div className="flex items-center gap-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" />
          <span>{validation.error}</span>
        </div>
      )}

      {validation?.valid && (
        <div className="flex items-center gap-2 text-sm text-green-600">
          <Check className="h-4 w-4" />
          <span>Repositorio Git válido</span>
        </div>
      )}

      {isEditing && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={disabled || validating}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {validating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            Guardar
          </button>
          <button
            type="button"
            onClick={handleCancel}
            disabled={disabled}
            className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50"
          >
            <X className="h-3.5 w-3.5" />
            Cancelar
          </button>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Ruta al repositorio Git local que deseas sincronizar.
      </p>
    </div>
  )
}
