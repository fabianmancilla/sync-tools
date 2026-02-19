import { useEffect, useState, useMemo } from 'react'
import {
  Loader2,
  AlertCircle,
  Building2,
  Search,
  Check,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { useMondayBoards } from '../../hooks/use-monday'
import type { MondayBoard } from '../../../../shared/types/monday.types'
import type { SyncBoard } from '../../../../shared/types/project.types'

interface MultiBoardSelectorProps {
  value: SyncBoard[]
  onChange: (boards: SyncBoard[]) => void
  disabled?: boolean
  className?: string
  token?: string
  maxHeight?: string
}

export function MultiBoardSelector({
  value,
  onChange,
  disabled = false,
  className,
  token,
  maxHeight = '400px',
}: MultiBoardSelectorProps) {
  const { boards, loading, error, refresh } = useMondayBoards()
  const [search, setSearch] = useState('')
  const [isExpanded, setIsExpanded] = useState(true)

  useEffect(() => {
    if (!disabled && token) {
      refresh(token)
    }
  }, [refresh, disabled, token])

  const filteredBoards = useMemo(() => {
    if (!search) return boards
    const lower = search.toLowerCase()
    return boards.filter(
      (board) =>
        board.name.toLowerCase().includes(lower) ||
        board.workspace?.name?.toLowerCase().includes(lower)
    )
  }, [boards, search])

  // Agrupar por workspace
  const groupedBoards = useMemo(() => {
    return filteredBoards.reduce(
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
  }, [filteredBoards])

  const selectedIds = useMemo(() => new Set(value.map((b) => b.id)), [value])

  const handleToggleBoard = (board: MondayBoard) => {
    if (selectedIds.has(board.id)) {
      onChange(value.filter((b) => b.id !== board.id))
    } else {
      onChange([
        ...value,
        {
          id: board.id,
          name: board.name,
          workspaceName: board.workspace?.name,
          enabled: true,
        },
      ])
    }
  }

  const handleToggleEnabled = (boardId: string, enabled: boolean) => {
    onChange(value.map((b) => (b.id === boardId ? { ...b, enabled } : b)))
  }

  const handleRemoveBoard = (boardId: string) => {
    onChange(value.filter((b) => b.id !== boardId))
  }

  const handleSelectAll = () => {
    const newBoards: SyncBoard[] = filteredBoards.map((board) => ({
      id: board.id,
      name: board.name,
      workspaceName: board.workspace?.name,
      enabled: true,
    }))
    // Mantener los existentes que no están en filtrados y agregar los filtrados
    const existingNotInFiltered = value.filter((b) => !filteredBoards.some((fb) => fb.id === b.id))
    onChange([...existingNotInFiltered, ...newBoards])
  }

  const handleDeselectAll = () => {
    // Remover solo los que están en filtrados
    const filteredIds = new Set(filteredBoards.map((b) => b.id))
    onChange(value.filter((b) => !filteredIds.has(b.id)))
  }

  if (loading && !disabled) {
    return (
      <div
        className={cn(
          'flex items-center gap-2 rounded-lg border border-border bg-background p-4 text-sm text-muted-foreground',
          className
        )}
      >
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Cargando tableros...</span>
      </div>
    )
  }

  if (error && boards.length === 0 && !disabled) {
    return (
      <div
        className={cn(
          'flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive',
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

  if (disabled) {
    return (
      <div
        className={cn(
          'rounded-lg border border-dashed border-border bg-muted/30 p-4 text-sm text-muted-foreground text-center',
          className
        )}
      >
        Configura un token de Monday.com para ver los tableros disponibles
      </div>
    )
  }

  return (
    <div className={cn('space-y-4', className)}>
      {/* Selected boards summary */}
      {value.length > 0 && (
        <div className="rounded-lg border border-border bg-card p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">
              {value.length} tablero{value.length !== 1 ? 's' : ''} seleccionado
              {value.length !== 1 ? 's' : ''}
            </span>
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
              {value.map((board) => (
                <div
                  key={board.id}
                  className={cn(
                    'flex items-center gap-3 rounded-md border px-3 py-2 text-sm',
                    board.enabled
                      ? 'border-primary/30 bg-primary/5'
                      : 'border-border bg-muted/30 opacity-60'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleEnabled(board.id, !board.enabled)}
                    className={cn(
                      'w-5 h-5 rounded border flex items-center justify-center transition-colors',
                      board.enabled
                        ? 'bg-primary border-primary text-primary-foreground'
                        : 'border-border hover:border-primary/50'
                    )}
                  >
                    {board.enabled && <Check className="h-3 w-3" />}
                  </button>

                  <Building2 className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <span className="flex-1 truncate">{board.name}</span>
                  {board.workspaceName && (
                    <span className="text-xs text-muted-foreground">{board.workspaceName}</span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemoveBoard(board.id)}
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

      {/* Search and actions */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Buscar tableros..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>

        <button
          type="button"
          onClick={handleSelectAll}
          className="text-xs text-primary hover:underline whitespace-nowrap px-2"
        >
          Seleccionar todos
        </button>
        <button
          type="button"
          onClick={handleDeselectAll}
          className="text-xs text-muted-foreground hover:text-foreground whitespace-nowrap px-2"
        >
          Quitar todos
        </button>
      </div>

      {/* Available boards list */}
      <div className="rounded-lg border border-border overflow-hidden" style={{ maxHeight }}>
        <div className="overflow-y-auto" style={{ maxHeight }}>
          {Object.keys(groupedBoards).length === 0 ? (
            <div className="p-4 text-center text-sm text-muted-foreground">
              No se encontraron tableros
            </div>
          ) : (
            Object.entries(groupedBoards).map(([workspace, workspaceBoards]) => (
              <div key={workspace}>
                <div className="sticky top-0 px-3 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider bg-muted/50 border-b border-border">
                  {workspace}
                </div>
                {workspaceBoards.map((board) => {
                  const isSelected = selectedIds.has(board.id)
                  return (
                    <button
                      key={board.id}
                      type="button"
                      onClick={() => handleToggleBoard(board)}
                      className={cn(
                        'w-full flex items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-accent transition-colors border-b border-border last:border-b-0',
                        isSelected && 'bg-primary/5'
                      )}
                    >
                      <div
                        className={cn(
                          'w-5 h-5 rounded border flex items-center justify-center transition-colors flex-shrink-0',
                          isSelected
                            ? 'bg-primary border-primary text-primary-foreground'
                            : 'border-border'
                        )}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </div>

                      <Building2 className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                      <span className="flex-1 truncate">{board.name}</span>

                      {board.description && (
                        <span className="text-xs text-muted-foreground max-w-[200px] truncate">
                          {board.description}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
