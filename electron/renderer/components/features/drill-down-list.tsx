import { useState, useRef, useCallback, useMemo, useLayoutEffect } from 'react'
import { Search, X, Plus } from 'lucide-react'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { DrillBreadcrumb } from './drill-breadcrumb'
import { DrillDownItem } from './drill-down-item'
import { cn } from '../../lib/utils'
import { getHierarchyLevel } from '../../../../shared/constants/hierarchy.constants'
import type { FeatureTreeNode } from '../../lib/feature-tree'
import type { DrillBreadcrumbItem } from '../../hooks/use-drill-navigation'
import type { CommentCountMap } from '../../hooks/use-comments'

interface DrillDownListProps {
  items: FeatureTreeNode[]
  breadcrumb: DrillBreadcrumbItem[]
  currentLevel: number
  selectedId: string | null
  direction: 'forward' | 'backward'
  searchQuery?: string
  onSearchChange?: (query: string) => void
  commentCounts?: CommentCountMap
  aggregateProgress?: Record<string, number>
  onDrillInto: (id: string) => void
  onDrillBack: () => void
  onDrillToLevel: (index: number) => void
  onDrillToRoot: () => void
  onSelect: (id: string) => void
  onCreateChild?: (parentId: string, parentName: string, depth: number) => void
  onCreateModule?: () => void
}

export function DrillDownList({
  items,
  breadcrumb,
  currentLevel,
  selectedId,
  direction,
  searchQuery = '',
  onSearchChange,
  commentCounts,
  aggregateProgress,
  onDrillInto,
  onDrillBack,
  onDrillToLevel,
  onDrillToRoot,
  onSelect,
  onCreateChild,
  onCreateModule,
}: DrillDownListProps) {
  const [focusedIndex, setFocusedIndex] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // --- Dual-slot transition via useLayoutEffect (StrictMode-safe) ---
  const drillKey = breadcrumb.map((b) => b.id).join('/') || 'root'
  const prevKeyRef = useRef(drillKey)
  const prevItemsRef = useRef(items)
  const [transition, setTransition] = useState<{
    exitItems: FeatureTreeNode[]
    dir: 'forward' | 'backward'
  } | null>(null)

  // Detect level change before browser paint — refs are safe inside effects
  useLayoutEffect(() => {
    if (prevKeyRef.current !== drillKey) {
      setTransition({ exitItems: prevItemsRef.current, dir: direction })
    }
    prevKeyRef.current = drillKey
    prevItemsRef.current = items
  }, [drillKey, direction, items])

  const handleTransitionEnd = useCallback((e: React.AnimationEvent) => {
    // Guard against bubbled animation events from children
    if (e.target === e.currentTarget) {
      setTransition(null)
    }
  }, [])

  // Filtrar items por busqueda local
  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return items
    const q = searchQuery.toLowerCase()
    return items.filter((node) => {
      const f = node.feature
      return (
        f.name.toLowerCase().includes(q) ||
        (f.description || '').toLowerCase().includes(q) ||
        f.keywords.some((k) => k.toLowerCase().includes(q))
      )
    })
  }, [items, searchQuery])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const len = filteredItems.length
      if (len === 0) return

      switch (e.key) {
        case 'ArrowDown': {
          e.preventDefault()
          setFocusedIndex((prev) => (prev + 1) % len)
          break
        }
        case 'ArrowUp': {
          e.preventDefault()
          setFocusedIndex((prev) => (prev - 1 + len) % len)
          break
        }
        case 'ArrowLeft':
        case 'Backspace': {
          if (e.key === 'Backspace' && document.activeElement?.tagName === 'INPUT') return
          e.preventDefault()
          onDrillBack()
          break
        }
        case 'Home': {
          e.preventDefault()
          onDrillToRoot()
          break
        }
        case 'Escape': {
          e.preventDefault()
          if (searchQuery) {
            onSearchChange?.('')
          } else {
            onDrillBack()
          }
          break
        }
      }
    },
    [filteredItems.length, onDrillBack, onDrillToRoot, searchQuery, onSearchChange]
  )

  // Level context for the header
  const levelConfig = getHierarchyLevel(currentLevel)
  const parentItem = breadcrumb.length > 0 ? breadcrumb[breadcrumb.length - 1] : null
  const headerText = parentItem
    ? `${filteredItems.length} ${filteredItems.length === 1 ? levelConfig.displayName : levelConfig.displayNamePlural}`
    : `${filteredItems.length} ${filteredItems.length === 1 ? 'Módulo' : 'Módulos'}`

  // Create button context
  const canCreate = currentLevel <= 3
  const createLabel = currentLevel === 0 ? 'Módulo' : getHierarchyLevel(currentLevel).displayName

  return (
    <div className="flex flex-col h-full" onKeyDown={handleKeyDown}>
      {/* Drill breadcrumb */}
      <DrillBreadcrumb
        chain={breadcrumb}
        onNavigateToLevel={onDrillToLevel}
        onNavigateToRoot={onDrillToRoot}
      />

      {/* Search */}
      <div className="px-3 py-2 border-b border-border/50">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            ref={searchInputRef}
            placeholder="Buscar..."
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            className="h-7 pl-7 pr-7 text-xs"
            aria-label="Buscar en nivel actual"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange?.('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Limpiar"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Level header */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-border/30">
        <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
          {headerText}
        </span>
        {canCreate && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-[10px] text-muted-foreground hover:text-foreground"
            onClick={() => {
              if (parentItem && onCreateChild) {
                onCreateChild(parentItem.id, parentItem.name, parentItem.depth)
              } else if (onCreateModule) {
                onCreateModule()
              }
            }}
          >
            <Plus className="h-3 w-3 mr-1" />
            {createLabel}
          </Button>
        )}
      </div>

      {/* Items list */}
      <div
        ref={listRef}
        role="listbox"
        aria-label="Lista de elementos"
        className="flex-1 overflow-hidden relative"
      >
        {filteredItems.length === 0 && !transition ? (
          <div className="text-center py-8 p-2">
            <p className="text-sm text-muted-foreground">
              {searchQuery ? `Sin resultados para "${searchQuery}"` : 'Sin elementos'}
            </p>
            {!searchQuery && canCreate && (
              <Button
                variant="outline"
                size="sm"
                className="mt-3 text-xs"
                onClick={() => {
                  if (parentItem && onCreateChild) {
                    onCreateChild(parentItem.id, parentItem.name, parentItem.depth)
                  } else if (onCreateModule) {
                    onCreateModule()
                  }
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Crear {createLabel}
              </Button>
            )}
          </div>
        ) : (
          <>
            {/* Exiting content (old level — fades out) */}
            {transition && (
              <div
                className={cn(
                  'absolute inset-0 z-10 overflow-auto p-2 space-y-0.5',
                  transition.dir === 'forward'
                    ? 'animate-drill-exit-forward'
                    : 'animate-drill-exit-backward'
                )}
                style={{ animationFillMode: 'forwards' }}
                onAnimationEnd={handleTransitionEnd}
                aria-hidden="true"
              >
                {transition.exitItems.map((node) => (
                  <DrillDownItem
                    key={node.feature.id}
                    node={node}
                    selected={false}
                    isFocused={false}
                    searchQuery=""
                    onSelect={() => {}}
                    onDrillInto={() => {}}
                  />
                ))}
              </div>
            )}

            {/* Current content (entering or static) */}
            <div
              key={drillKey}
              className={cn(
                'absolute inset-0 overflow-auto p-2 space-y-0.5',
                transition &&
                  (transition.dir === 'forward'
                    ? 'animate-drill-enter-forward'
                    : 'animate-drill-enter-backward')
              )}
            >
              {filteredItems.map((node, index) => (
                <DrillDownItem
                  key={node.feature.id}
                  node={node}
                  selected={selectedId === node.feature.id}
                  isFocused={index === focusedIndex}
                  searchQuery={searchQuery}
                  commentCount={commentCounts?.[node.feature.id]}
                  aggregateProgress={aggregateProgress?.[node.feature.id]}
                  onSelect={onSelect}
                  onDrillInto={onDrillInto}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
