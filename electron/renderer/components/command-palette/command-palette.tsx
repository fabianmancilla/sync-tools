import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Search } from 'lucide-react'
import {
  commandRegistry,
  CATEGORY_LABELS,
  type Command,
  type CommandCategory,
} from '../../lib/command-registry'
import { useCommandPaletteStore } from '../../store/command-palette.store'
import { useHotkey } from '../../hooks/use-hotkey'
import { CommandItem } from './command-item'

export function CommandPalette() {
  const { isOpen, query, recentCommandIds, toggle, close, setQuery, addRecent } =
    useCommandPaletteStore()
  const [selectedIndex, setSelectedIndex] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Suscribirse a cambios del registry (métodos estables como arrow functions en la clase)
  const commands = useSyncExternalStore(commandRegistry.subscribe, commandRegistry.getSnapshot)

  // Hotkey global
  useHotkey('k', ['meta'], toggle)

  // Resultados de búsqueda
  const results = useMemo(() => {
    if (query.trim()) {
      return commandRegistry.search(query)
    }
    return commands
  }, [query, commands])

  // Recientes (solo cuando no hay query)
  const recentCommands = useMemo(() => {
    if (query.trim()) return []
    return recentCommandIds
      .map((id) => commands.find((c) => c.id === id))
      .filter((c): c is Command => c != null)
  }, [query, recentCommandIds, commands])

  // Agrupar resultados por categoría
  const grouped = useMemo(() => {
    const groups = new Map<CommandCategory, Command[]>()
    for (const cmd of results) {
      const existing = groups.get(cmd.category) || []
      existing.push(cmd)
      groups.set(cmd.category, existing)
    }
    return groups
  }, [results])

  // Lista plana para navegación por índice
  const flatList = useMemo(() => {
    const items: { type: 'recent' | 'result'; command: Command }[] = []
    for (const cmd of recentCommands) {
      items.push({ type: 'recent', command: cmd })
    }
    for (const [, cmds] of grouped) {
      for (const cmd of cmds) {
        // Evitar duplicar recientes
        if (!recentCommands.some((r) => r.id === cmd.id)) {
          items.push({ type: 'result', command: cmd })
        }
      }
    }
    return items
  }, [recentCommands, grouped])

  // Reset selectedIndex al cambiar resultados
  useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  // Scroll al item seleccionado
  useEffect(() => {
    if (!listRef.current) return
    const selected = listRef.current.querySelector('[aria-selected="true"]')
    if (selected) {
      selected.scrollIntoView({ block: 'nearest' })
    }
  }, [selectedIndex])

  const executeCommand = useCallback(
    (command: Command) => {
      close()
      addRecent(command.id)
      command.action()
    },
    [close, addRecent]
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault()
          setSelectedIndex((i) => (i + 1) % Math.max(flatList.length, 1))
          break
        case 'ArrowUp':
          e.preventDefault()
          setSelectedIndex((i) => (i - 1 + flatList.length) % Math.max(flatList.length, 1))
          break
        case 'Enter':
          e.preventDefault()
          if (flatList[selectedIndex]) {
            executeCommand(flatList[selectedIndex].command)
          }
          break
      }
    },
    [flatList, selectedIndex, executeCommand]
  )

  // Calcular el índice global para items renderizados
  let globalIndex = 0

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={(open) => !open && close()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className="fixed left-[50%] top-[20%] z-50 w-full max-w-[calc(100vw-2rem)] sm:max-w-lg translate-x-[-50%] border border-border bg-popover rounded-xl shadow-2xl dark:shadow-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=open]:slide-in-from-left-1/2 duration-150"
          onKeyDown={handleKeyDown}
          aria-label="Command palette"
        >
          <DialogPrimitive.Title className="sr-only">Paleta de comandos</DialogPrimitive.Title>

          {/* Search input */}
          <div className="flex items-center gap-2 px-3 border-b border-border">
            <Search className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar comandos..."
              className="flex-1 h-11 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
              autoFocus
            />
            <kbd className="shrink-0 text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded font-mono">
              ESC
            </kbd>
          </div>

          {/* Results */}
          <div ref={listRef} className="max-h-[min(360px,50vh)] overflow-y-auto p-2" role="listbox">
            {flatList.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No se encontraron comandos
              </p>
            )}

            {/* Recientes */}
            {recentCommands.length > 0 && (
              <div className="mb-2">
                <p className="px-3 py-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Recientes
                </p>
                {recentCommands.map((cmd) => {
                  const idx = globalIndex++
                  return (
                    <CommandItem
                      key={`recent-${cmd.id}`}
                      command={cmd}
                      isSelected={selectedIndex === idx}
                      onSelect={executeCommand}
                      onHover={() => setSelectedIndex(idx)}
                    />
                  )
                })}
              </div>
            )}

            {/* Agrupados por categoría */}
            {Array.from(grouped.entries()).map(([category, cmds]) => {
              // Filtrar los que ya están en recientes
              const filtered = cmds.filter((cmd) => !recentCommands.some((r) => r.id === cmd.id))
              if (filtered.length === 0) return null

              return (
                <div key={category} className="mb-2">
                  <p className="px-3 py-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    {CATEGORY_LABELS[category]}
                  </p>
                  {filtered.map((cmd) => {
                    const idx = globalIndex++
                    return (
                      <CommandItem
                        key={cmd.id}
                        command={cmd}
                        isSelected={selectedIndex === idx}
                        onSelect={executeCommand}
                        onHover={() => setSelectedIndex(idx)}
                      />
                    )
                  })}
                </div>
              )
            })}
          </div>

          {/* Footer hint */}
          <div className="flex items-center gap-3 px-3 py-2 border-t border-border text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <kbd className="bg-muted px-1 py-0.5 rounded font-mono">↑↓</kbd>
              navegar
            </span>
            <span className="flex items-center gap-1">
              <kbd className="bg-muted px-1 py-0.5 rounded font-mono">↵</kbd>
              ejecutar
            </span>
            <span className="flex items-center gap-1">
              <kbd className="bg-muted px-1 py-0.5 rounded font-mono">esc</kbd>
              cerrar
            </span>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
