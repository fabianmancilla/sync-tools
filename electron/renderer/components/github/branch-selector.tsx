import { useEffect, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, AlertCircle, GitBranch, ChevronDown, Check, Star } from 'lucide-react'
import { cn } from '../../lib/utils'
import { useGitHubBranches } from '../../hooks/use-github'

interface BranchSelectorProps {
  projectId: string | null
  owner: string | null
  repo: string | null
  value: string | null
  onChange: (branch: string | null) => void
  disabled?: boolean
  token?: string
  className?: string
}

export function BranchSelector({
  projectId,
  owner,
  repo,
  value,
  onChange,
  disabled = false,
  token,
  className,
}: BranchSelectorProps) {
  const { branches, loading, error, refresh } = useGitHubBranches(projectId, owner, repo, token)
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({})

  // Calcular posición del dropdown
  useEffect(() => {
    if (isOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      const spaceBelow = window.innerHeight - rect.bottom
      const spaceAbove = rect.top
      const dropdownHeight = 300 // altura aproximada del dropdown

      // Si no hay suficiente espacio abajo, mostrar arriba
      const showAbove = spaceBelow < dropdownHeight && spaceAbove > spaceBelow

      setDropdownStyle({
        position: 'fixed',
        ...(showAbove ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
        left: rect.left,
        width: rect.width,
        zIndex: 9999,
      })
    }
  }, [isOpen])

  // Auto-seleccionar rama por defecto si no hay valor
  useEffect(() => {
    if (!value && branches.length > 0 && !disabled) {
      const defaultBranch = branches.find((b) => b.isDefault) || branches[0]
      if (defaultBranch) {
        onChange(defaultBranch.name)
      }
    }
  }, [branches, value, disabled, onChange])

  const selectedBranch = branches.find((b) => b.name === value)

  const filteredBranches = branches.filter((branch) =>
    branch.name.toLowerCase().includes(search.toLowerCase())
  )

  const handleSelect = (branchName: string) => {
    onChange(branchName)
    setIsOpen(false)
    setSearch('')
  }

  // No mostrar si no hay owner/repo
  if (!owner || !repo) {
    return null
  }

  if (loading && branches.length === 0) {
    return (
      <div className={cn('space-y-2', className)}>
        <label className="text-sm font-medium">Rama de sincronización</label>
        <div className="flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Cargando ramas...</span>
        </div>
      </div>
    )
  }

  if (error && branches.length === 0) {
    return (
      <div className={cn('space-y-2', className)}>
        <label className="text-sm font-medium">Rama de sincronización</label>
        <div className="flex h-10 items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 px-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" />
          <span className="flex-1 truncate">{error}</span>
          <button type="button" onClick={refresh} className="text-xs underline hover:no-underline">
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={cn('space-y-2', className)}>
      <label className="text-sm font-medium">Rama de sincronización</label>

      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex h-10 w-full items-center justify-between rounded-lg border border-border bg-background px-3 text-sm',
          'hover:bg-accent/50 focus:outline-none focus:ring-1 focus:ring-ring',
          'disabled:cursor-not-allowed disabled:opacity-50'
        )}
      >
        {selectedBranch ? (
          <div className="flex items-center gap-2 truncate">
            <GitBranch className="h-4 w-4 text-muted-foreground" />
            <span className="truncate">{selectedBranch.name}</span>
            {selectedBranch.isDefault && (
              <span className="rounded bg-primary/10 px-1.5 py-0.5 text-xs text-primary">
                default
              </span>
            )}
            {selectedBranch.isCurrent && (
              <span className="rounded bg-green-500/10 px-1.5 py-0.5 text-xs text-green-600">
                actual
              </span>
            )}
          </div>
        ) : (
          <span className="text-muted-foreground">Seleccionar rama...</span>
        )}
        <ChevronDown
          className={cn(
            'h-4 w-4 text-muted-foreground transition-transform',
            isOpen && 'rotate-180'
          )}
        />
      </button>

      {isOpen &&
        createPortal(
          <>
            <div
              className="fixed inset-0"
              style={{ zIndex: 9998 }}
              onClick={() => {
                setIsOpen(false)
                setSearch('')
              }}
            />
            <div
              className="rounded-lg border border-border bg-background shadow-lg"
              style={dropdownStyle}
            >
              <div className="border-b border-border p-2">
                <input
                  type="text"
                  placeholder="Buscar rama..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  autoFocus
                />
              </div>

              <div className="max-h-64 overflow-y-auto p-1">
                {filteredBranches.length === 0 ? (
                  <div className="px-3 py-4 text-center text-sm text-muted-foreground">
                    No se encontraron ramas
                  </div>
                ) : (
                  filteredBranches.map((branch) => (
                    <button
                      key={branch.name}
                      type="button"
                      onClick={() => handleSelect(branch.name)}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-accent',
                        branch.name === value && 'bg-accent'
                      )}
                    >
                      <GitBranch className="h-4 w-4 text-muted-foreground" />
                      <span className="flex-1 truncate">{branch.name}</span>

                      {branch.isDefault && (
                        <Star className="h-3.5 w-3.5 text-amber-500" title="Rama por defecto" />
                      )}
                      {branch.isCurrent && (
                        <span className="rounded bg-green-500/10 px-1.5 py-0.5 text-xs text-green-600">
                          actual
                        </span>
                      )}
                      {branch.name === value && <Check className="h-4 w-4 text-primary" />}
                    </button>
                  ))
                )}
              </div>
            </div>
          </>,
          document.body
        )}

      <p className="text-xs text-muted-foreground">
        Selecciona la rama de donde se sincronizarán los cambios.
      </p>
    </div>
  )
}
