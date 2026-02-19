import { useState, useRef, useCallback, useMemo, useLayoutEffect } from 'react'
import { Search, X, Plus, ChevronRight } from 'lucide-react'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { DrillBreadcrumb } from './drill-breadcrumb'
import { DrillDownItem } from './drill-down-item'
import { cn } from '../../lib/utils'
import { getHierarchyLevel } from '../../../../shared/constants/hierarchy.constants'
import type { FeatureTreeNode } from '../../lib/feature-tree'
import type { MillerBreadcrumbItem } from '../../hooks/use-miller-navigation'
import type { CommentCountMap } from '../../../../shared/types/comment.types'

interface MillerColumnsProps {
  col1Items: FeatureTreeNode[]
  col2Items: FeatureTreeNode[]
  col1Level: number
  col2Level: number
  col1SelectedId: string | null
  col2SelectedId: string | null
  breadcrumb: MillerBreadcrumbItem[]
  direction: 'forward' | 'backward'
  searchQuery?: string
  onSearchChange?: (query: string) => void
  commentCounts?: CommentCountMap
  aggregateProgress?: Record<string, number>
  onSelectCol1: (id: string) => void
  onSelectCol2: (id: string) => void
  onDrillIntoFromCol2: (id: string) => void
  onDrillBack: () => void
  onDrillToLevel: (index: number) => void
  onDrillToRoot: () => void
  onCreateChild?: (parentId: string, parentName: string, depth: number) => void
  onCreateModule?: () => void
}

export function MillerColumns({
  col1Items,
  col2Items,
  col1Level,
  col2Level,
  col1SelectedId,
  col2SelectedId,
  breadcrumb,
  direction,
  searchQuery = '',
  onSearchChange,
  commentCounts,
  aggregateProgress,
  onSelectCol1,
  onSelectCol2,
  onDrillIntoFromCol2,
  onDrillBack,
  onDrillToLevel,
  onDrillToRoot,
  onCreateChild,
  onCreateModule,
}: MillerColumnsProps) {
  const [focusedCol, setFocusedCol] = useState<1 | 2>(1)
  const [col1FocusIndex, setCol1FocusIndex] = useState(0)
  const [col2FocusIndex, setCol2FocusIndex] = useState(0)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // --- Dual-slot transition for drill shifts ---
  const drillKey = breadcrumb.map((b) => b.id).join('/') || 'root'
  const prevKeyRef = useRef(drillKey)
  const prevCol1ItemsRef = useRef(col1Items)
  const [transition, setTransition] = useState<{
    exitItems: FeatureTreeNode[]
    dir: 'forward' | 'backward'
  } | null>(null)

  // Col2 drill direction: set synchronously in event handlers BEFORE React renders
  const col2DirRef = useRef<'forward' | 'backward' | null>(null)

  useLayoutEffect(() => {
    if (prevKeyRef.current !== drillKey) {
      setTransition({ exitItems: prevCol1ItemsRef.current, dir: direction })
    }
    prevKeyRef.current = drillKey
    prevCol1ItemsRef.current = col1Items
  }, [drillKey, direction, col1Items])

  const handleTransitionEnd = useCallback((e: React.AnimationEvent) => {
    if (e.target === e.currentTarget) {
      setTransition(null)
    }
  }, [])

  // Track col2 key for enter animation
  const col2Key = col1SelectedId || 'none'

  // Wrapped drill/select callbacks
  const selectCol1 = useCallback(
    (id: string) => {
      col2DirRef.current = null
      onSelectCol1(id)
    },
    [onSelectCol1]
  )

  const drillForward = useCallback(
    (id: string) => {
      col2DirRef.current = 'forward'
      onDrillIntoFromCol2(id)
    },
    [onDrillIntoFromCol2]
  )

  const drillBack = useCallback(() => {
    col2DirRef.current = 'backward'
    onDrillBack()
  }, [onDrillBack])

  const drillToLevel = useCallback(
    (index: number) => {
      col2DirRef.current = 'backward'
      onDrillToLevel(index)
    },
    [onDrillToLevel]
  )

  const drillToRoot = useCallback(() => {
    col2DirRef.current = 'backward'
    onDrillToRoot()
  }, [onDrillToRoot])

  // Filtrar Col1 por búsqueda
  const filteredCol1 = useMemo(() => {
    if (!searchQuery.trim()) return col1Items
    const q = searchQuery.toLowerCase()
    return col1Items.filter((node) => {
      const f = node.feature
      return (
        f.name.toLowerCase().includes(q) ||
        (f.description || '').toLowerCase().includes(q) ||
        f.keywords.some((k) => k.toLowerCase().includes(q))
      )
    })
  }, [col1Items, searchQuery])

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Backspace' && document.activeElement?.tagName === 'INPUT') return

      switch (e.key) {
        case 'ArrowDown': {
          e.preventDefault()
          if (focusedCol === 1) {
            setCol1FocusIndex((prev) => (prev + 1) % Math.max(filteredCol1.length, 1))
          } else {
            setCol2FocusIndex((prev) => (prev + 1) % Math.max(col2Items.length, 1))
          }
          break
        }
        case 'ArrowUp': {
          e.preventDefault()
          if (focusedCol === 1) {
            const len = filteredCol1.length
            setCol1FocusIndex((prev) => (prev - 1 + len) % Math.max(len, 1))
          } else {
            const len = col2Items.length
            setCol2FocusIndex((prev) => (prev - 1 + len) % Math.max(len, 1))
          }
          break
        }
        case 'ArrowRight': {
          e.preventDefault()
          if (focusedCol === 1 && col2Items.length > 0) {
            setFocusedCol(2)
            setCol2FocusIndex(0)
          }
          break
        }
        case 'ArrowLeft': {
          e.preventDefault()
          if (focusedCol === 2) {
            setFocusedCol(1)
          } else {
            drillBack()
          }
          break
        }
        case 'Backspace': {
          e.preventDefault()
          if (focusedCol === 2) {
            setFocusedCol(1)
          } else {
            drillBack()
          }
          break
        }
        case 'Home': {
          e.preventDefault()
          drillToRoot()
          break
        }
        case 'Escape': {
          e.preventDefault()
          if (searchQuery) {
            onSearchChange?.('')
          } else if (focusedCol === 2) {
            setFocusedCol(1)
          } else {
            drillBack()
          }
          break
        }
      }
    },
    [
      focusedCol,
      filteredCol1.length,
      col2Items.length,
      drillBack,
      drillToRoot,
      searchQuery,
      onSearchChange,
    ]
  )

  // Level headers
  const col1LevelConfig = getHierarchyLevel(col1Level)
  const col1ParentItem = breadcrumb.length > 0 ? breadcrumb[breadcrumb.length - 1] : null
  const col1HeaderText = col1ParentItem
    ? `${filteredCol1.length} ${filteredCol1.length === 1 ? col1LevelConfig.displayName : col1LevelConfig.displayNamePlural}`
    : `${filteredCol1.length} ${filteredCol1.length === 1 ? 'Módulo' : 'Módulos'}`

  const col2LevelConfig = getHierarchyLevel(col2Level)
  const col2HeaderText =
    col2Items.length > 0
      ? `${col2Items.length} ${col2Items.length === 1 ? col2LevelConfig.displayName : col2LevelConfig.displayNamePlural}`
      : ''

  const canCreateCol1 = col1Level <= 3
  const createCol1Label = col1Level === 0 ? 'Módulo' : col1LevelConfig.displayName
  const canCreateCol2 = col2Level <= 3 && col1SelectedId != null
  const createCol2Label = col2LevelConfig.displayName

  // Stable callbacks for Col1/Col2 DrillDownItems (avoid inline arrows in .map())
  const handleCol1Select = useCallback(
    (id: string) => {
      selectCol1(id)
      setFocusedCol(1)
      setCol2FocusIndex(0)
    },
    [selectCol1]
  )

  const handleCol1DrillInto = useCallback(
    (id: string) => {
      selectCol1(id)
      const node = filteredCol1.find((n) => n.feature.id === id)
      if (node && node.children.length > 0) {
        setFocusedCol(2)
        setCol2FocusIndex(0)
      }
    },
    [selectCol1, filteredCol1]
  )

  const handleCol2Select = useCallback(
    (id: string) => {
      const node = col2Items.find((n) => n.feature.id === id)
      if (node && node.children.length > 0) {
        drillForward(id)
        setFocusedCol(1)
        setCol1FocusIndex(0)
      } else {
        onSelectCol2(id)
        setFocusedCol(2)
      }
    },
    [col2Items, drillForward, onSelectCol2]
  )

  const handleCol2DrillInto = useCallback(
    (id: string) => {
      drillForward(id)
      setFocusedCol(1)
      setCol1FocusIndex(0)
    },
    [drillForward]
  )

  const col1SelectedNode = useMemo(() => {
    if (!col1SelectedId) return null
    return col1Items.find((n) => n.feature.id === col1SelectedId) ?? null
  }, [col1Items, col1SelectedId])

  return (
    <div className="flex flex-col h-full bg-background" onKeyDown={handleKeyDown}>
      {/* Breadcrumb */}
      <DrillBreadcrumb
        chain={breadcrumb}
        onNavigateToLevel={drillToLevel}
        onNavigateToRoot={drillToRoot}
      />

      {/* Search */}
      <div className="px-3 py-2 border-b border-border/50 bg-background/80 backdrop-blur-md sticky top-0 z-20">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/60" />
          <Input
            ref={searchInputRef}
            placeholder="Buscar..."
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            className="h-8 pl-8 pr-8 text-xs bg-muted/40 border-none focus-visible:ring-1 focus-visible:ring-primary/10"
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

      {/* Two-column body */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative group/cols">
        {/* Col 1 — narrower navigation column */}
        <div
          className={cn(
            'w-2/5 shrink-0 flex flex-col min-w-0 transition-all z-[2] relative bg-background/50',
            focusedCol === 1 && 'z-[3]'
          )}
          onClick={() => setFocusedCol(1)}
        >
          {/* Subtle vertical divide line */}
          <div className="absolute right-0 top-0 bottom-0 w-[1px] bg-border/40 z-[1]" />

          {/* Col1 Header */}
          <div className="flex items-center justify-between px-4 py-2 border-b border-border/30 shrink-0 bg-background/95 backdrop-blur-sm z-10">
            <span className="text-[10px] font-bold text-muted-foreground/80 uppercase tracking-widest">
              {col1HeaderText}
            </span>
            {canCreateCol1 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-[10px] items-center gap-1 hover:bg-primary/5 text-primary/70"
                onClick={() => {
                  if (col1ParentItem && onCreateChild) {
                    onCreateChild(col1ParentItem.id, col1ParentItem.name, col1ParentItem.depth)
                  } else if (onCreateModule) {
                    onCreateModule()
                  }
                }}
              >
                <Plus className="h-3 w-3" />
                {createCol1Label}
              </Button>
            )}
          </div>

          {/* Col1 Items - REMOVED RIGHT PADDING to allow selected item to touch edge */}
          <div
            role="listbox"
            aria-label="Columna principal"
            className="flex-1 overflow-y-auto overflow-x-hidden relative scroll-smooth custom-scrollbar"
          >
            <div className="pt-2 pb-2 pl-2 pr-0 space-y-1">
              {filteredCol1.length === 0 && !transition ? (
                <div className="text-center py-10 px-4">
                  <p className="text-xs text-muted-foreground">Sin elementos</p>
                </div>
              ) : (
                <>
                  {transition && (
                    <div
                      className={cn(
                        'absolute inset-0 z-10 overflow-auto pt-2 pb-2 pl-2 pr-0 space-y-1',
                        transition.dir === 'forward' ? 'animate-drill-exit-forward' : 'animate-drill-exit-backward'
                      )}
                      onAnimationEnd={handleTransitionEnd}
                    >
                      {transition.exitItems.map((node) => (
                        <DrillDownItem key={node.feature.id} node={node} selected={false} onSelect={() => { }} onDrillInto={() => { }} />
                      ))}
                    </div>
                  )}
                  <div className={cn('space-y-1', transition && (transition.dir === 'forward' ? 'animate-drill-enter-forward' : 'animate-drill-enter-backward'))}>
                    {filteredCol1.map((node, index) => (
                      <DrillDownItem
                        key={node.feature.id}
                        node={node}
                        selected={col1SelectedId === node.feature.id}
                        isFocused={focusedCol === 1 && index === col1FocusIndex}
                        searchQuery={searchQuery}
                        commentCount={commentCounts?.[node.feature.id]}
                        aggregateProgress={aggregateProgress?.[node.feature.id]}
                        variant="miller-col1"
                        onSelect={handleCol1Select}
                        onDrillInto={handleCol1DrillInto}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Col 2 */}
        <div
          className={cn(
            'flex-1 flex flex-col min-w-0 transition-all duration-300 relative',
            col2Items.length > 0 ? 'bg-primary/[0.07]' : 'bg-transparent',
            focusedCol === 2 && 'z-[3]'
          )}
          onClick={() => col2Items.length > 0 && setFocusedCol(2)}
        >
          {/* Col2 Header */}
          {col2Items.length > 0 && (
            <div className="flex items-center justify-between px-4 py-2 border-b border-primary/10 shrink-0 bg-primary/5 backdrop-blur-sm shadow-sm">
              <div className="flex items-center gap-2 min-w-0">
                {col1SelectedNode && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-bold text-primary/70">
                      {col1SelectedNode.feature.name}
                    </span>
                    <ChevronRight className="h-3 w-3 text-primary/30" />
                  </div>
                )}
                <span className="text-[10px] font-bold text-primary tracking-widest uppercase">
                  {col2HeaderText}
                </span>
              </div>
              {canCreateCol2 && col1SelectedNode && (
                <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px] text-primary/70 hover:bg-primary/10 transition-all" onClick={() => onCreateChild?.(col1SelectedNode.feature.id, col1SelectedNode.feature.name, col1SelectedNode.depth)}>
                  <Plus className="h-3 w-3" />
                  {createCol2Label}
                </Button>
              )}
            </div>
          )}

          {/* Col2 Items */}
          <div role="listbox" className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar">
            {!col1SelectedId ? (
              <div className="flex flex-col items-center justify-center h-full opacity-40">
                <p className="text-xs font-medium text-muted-foreground">Explora un elemento a la izquierda</p>
              </div>
            ) : col2Items.length === 0 ? (
              <div className="flex items-center justify-center h-full opacity-50">
                <p className="text-xs font-medium text-muted-foreground">Sin hijos</p>
              </div>
            ) : (
              <div key={col2Key} className={cn('p-3 space-y-1',
                col2DirRef.current === 'forward' ? 'animate-miller-col2-enter-forward' :
                  col2DirRef.current === 'backward' ? 'animate-miller-col2-enter-backward' : 'animate-miller-col2-enter')}>
                {col2Items.map((node, index) => (
                  <DrillDownItem
                    key={node.feature.id}
                    node={node}
                    selected={col2SelectedId === node.feature.id}
                    isFocused={focusedCol === 2 && index === col2FocusIndex}
                    commentCount={commentCounts?.[node.feature.id]}
                    aggregateProgress={aggregateProgress?.[node.feature.id]}
                    variant="miller-col2"
                    onSelect={handleCol2Select}
                    onDrillInto={handleCol2DrillInto}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
