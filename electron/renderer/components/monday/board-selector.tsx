import { useEffect, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, AlertCircle, Building2, ChevronDown } from 'lucide-react'
import { cn } from '../../lib/utils'
import { useMondayBoards } from '../../hooks/use-monday'
import type { MondayBoard } from '../../../../shared/types/monday.types'

interface BoardSelectorProps {
  value: string | null
  onChange: (board: { id: string; name: string } | null) => void
  disabled?: boolean
  error?: string
  className?: string
  token?: string
}

export function BoardSelector({
  value,
  onChange,
  disabled = false,
  error: externalError,
  className,
  token,
}: BoardSelectorProps) {
  const { boards, loading, error: loadError, refresh } = useMondayBoards()
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({})

  // Calcular posición del dropdown cuando se abre
  useEffect(() => {
    if (isOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      setDropdownStyle({
        position: 'fixed',
        top: rect.bottom + 4,
        left: rect.left,
        width: rect.width,
        zIndex: 9999,
      })
    }
  }, [isOpen])

  // Only load boards when not disabled
  useEffect(() => {
    if (!disabled) {
      refresh(token)
    }
  }, [refresh, disabled, token])

  // Don't show load errors if disabled (token not configured)
  const error = disabled ? externalError : externalError || loadError

  const selectedBoard = boards.find((b) => b.id === value)

  const filteredBoards = boards.filter(
    (board) =>
      board.name.toLowerCase().includes(search.toLowerCase()) ||
      board.workspace?.name.toLowerCase().includes(search.toLowerCase())
  )

  // Agrupar por workspace
  const groupedBoards = filteredBoards.reduce(
    (acc, board) => {
      const workspace = board.workspace?.name || 'Sin workspace'
      if (!acc[workspace]) {
        acc[workspace] = []
      }
      acc[workspace].push(board)
      return acc
    },
    {} as Record<string, MondayBoard[]>
  )

  const handleSelect = (board: MondayBoard) => {
    onChange({ id: board.id, name: board.name })
    setIsOpen(false)
    setSearch('')
  }

  const handleClear = () => {
    onChange(null)
    setIsOpen(false)
    setSearch('')
  }

  // Show loading only when not disabled and actually loading
  if (loading && !disabled) {
    return (
      <div
        className={cn(
          'flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm text-muted-foreground',
          className
        )}
      >
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Cargando tableros...</span>
      </div>
    )
  }

  // Show error only when not disabled and there's an error
  if (error && boards.length === 0 && !disabled) {
    return (
      <div
        className={cn(
          'flex h-10 items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 px-3 text-sm text-destructive',
          className
        )}
      >
        <AlertCircle className="h-4 w-4" />
        <span>{error}</span>
        <button
          type="button"
          onClick={() => refresh(token)}
          className="ml-auto text-xs underline hover:no-underline"
        >
          Reintentar
        </button>
      </div>
    )
  }

  return (
    <div className={cn('relative', className)}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex h-10 w-full items-center justify-between rounded-lg border border-border bg-background px-3 text-sm',
          'hover:bg-accent/50 focus:outline-none focus:ring-1 focus:ring-ring',
          'disabled:cursor-not-allowed disabled:opacity-50',
          error && 'border-destructive/50'
        )}
      >
        {selectedBoard ? (
          <div className="flex items-center gap-2 truncate">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            <span className="truncate">{selectedBoard.name}</span>
            {selectedBoard.workspace && (
              <span className="text-xs text-muted-foreground">
                ({selectedBoard.workspace.name})
              </span>
            )}
          </div>
        ) : (
          <span className="text-muted-foreground">Seleccionar tablero...</span>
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
              <div className="p-2 border-b border-border">
                <input
                  type="text"
                  placeholder="Buscar tablero..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  autoFocus
                />
              </div>

              <div className="max-h-64 overflow-y-auto p-1">
                {value && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="w-full rounded-md px-3 py-2 text-left text-sm text-muted-foreground hover:bg-accent"
                  >
                    Quitar selección
                  </button>
                )}

                {Object.keys(groupedBoards).length === 0 ? (
                  <div className="px-3 py-4 text-center text-sm text-muted-foreground">
                    No se encontraron tableros
                  </div>
                ) : (
                  Object.entries(groupedBoards).map(([workspace, workspaceBoards]) => (
                    <div key={workspace}>
                      <div className="px-3 py-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                        {workspace}
                      </div>
                      {workspaceBoards.map((board) => (
                        <button
                          key={board.id}
                          type="button"
                          onClick={() => handleSelect(board)}
                          className={cn(
                            'w-full rounded-md px-3 py-2 text-left text-sm hover:bg-accent',
                            board.id === value && 'bg-accent'
                          )}
                        >
                          <div className="flex items-center gap-2">
                            <Building2 className="h-4 w-4 text-muted-foreground" />
                            <span>{board.name}</span>
                          </div>
                          {board.description && (
                            <p className="mt-0.5 text-xs text-muted-foreground line-clamp-1 pl-6">
                              {board.description}
                            </p>
                          )}
                        </button>
                      ))}
                    </div>
                  ))
                )}
              </div>
            </div>
          </>,
          document.body
        )}

      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  )
}
