import { useRef, useCallback, useMemo, useState, useEffect } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { DndContext, DragOverlay } from '@dnd-kit/core'
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react'
import { Button } from '../ui/button'
import { FeatureTreeItem } from './feature-tree-item'
import { TreeDragGhost } from './tree-drag-ghost'
import { flattenVisibleTree } from '../../lib/feature-tree'
import { useTreeDragDrop } from '../../hooks/use-tree-drag-drop'
import type { FeatureTreeNode } from '../../lib/feature-tree'
import type { CommentCountMap } from '../../../../shared/types/comment.types'
import type { FeatureRiskScore } from '../../../../shared/types/risk-analysis.types'

interface FeatureTreeProps {
  tree: FeatureTreeNode[]
  expandedNodes: Set<string>
  selectedId: string | null
  searchQuery?: string
  commentCounts?: CommentCountMap
  riskScoreMap?: Record<string, FeatureRiskScore>
  onSelect: (id: string) => void
  onToggleExpand: (id: string) => void
  onExpandAll: () => void
  onCollapseAll: () => void
  onCreateChild?: (parentId: string, parentName: string, depth: number) => void
  onMove?: (featureId: string, newParentId: string | null, newPosition: number) => void
}

export function FeatureTree({
  tree,
  expandedNodes,
  selectedId,
  searchQuery,
  commentCounts,
  riskScoreMap,
  onSelect,
  onToggleExpand,
  onExpandAll,
  onCollapseAll,
  onCreateChild,
  onMove,
}: FeatureTreeProps) {
  const hasAnyChildren = tree.some((n) => n.children.length > 0)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [focusedIndex, setFocusedIndex] = useState<number>(-1)
  const typeAheadBuffer = useRef('')
  const typeAheadTimer = useRef<ReturnType<typeof setTimeout>>()

  const flatItems = useMemo(() => flattenVisibleTree(tree, expandedNodes), [tree, expandedNodes])

  const virtualizer = useVirtualizer({
    count: flatItems.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => 32,
    overscan: 15,
    getItemKey: (index) => flatItems[index].node.feature.id,
  })

  const {
    isDragging,
    dragSource,
    sensors,
    handleDragStart,
    handleDragMove,
    handleDragEnd,
    handleDragCancel,
    getDropIndicatorProps,
  } = useTreeDragDrop({
    flatItems,
    scrollContainerRef,
    expandedNodes,
    onToggleExpand,
    onMove,
  })

  // Sync focusedIndex when selectedId changes
  useEffect(() => {
    if (selectedId) {
      const idx = flatItems.findIndex((item) => item.node.feature.id === selectedId)
      if (idx !== -1) {
        setFocusedIndex(idx)
        virtualizer.scrollToIndex(idx, { align: 'auto' })
      }
    }
  }, [selectedId, flatItems])

  const focusTreeItem = useCallback(
    (idx: number) => {
      setFocusedIndex(idx)
      virtualizer.scrollToIndex(idx, { align: 'auto' })
      requestAnimationFrame(() => {
        const el = scrollContainerRef.current?.querySelector(
          `[data-tree-id="${flatItems[idx].node.feature.id}"]`
        ) as HTMLElement | null
        el?.focus()
      })
    },
    [flatItems, virtualizer]
  )

  const handleTreeKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      // Don't handle keys during drag
      if (isDragging) return

      const key = e.key
      const len = flatItems.length
      if (len === 0) return

      // Type-ahead: single printable character (not space which is used for toggle)
      if (key.length === 1 && key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        clearTimeout(typeAheadTimer.current)
        typeAheadBuffer.current += key.toLowerCase()
        typeAheadTimer.current = setTimeout(() => {
          typeAheadBuffer.current = ''
        }, 500)

        const searchStr = typeAheadBuffer.current
        const startIdx = focusedIndex + 1
        // Search from after current, then wrap around
        for (let i = 0; i < len; i++) {
          const idx = (startIdx + i) % len
          if (flatItems[idx].node.feature.name.toLowerCase().startsWith(searchStr)) {
            focusTreeItem(idx)
            return
          }
        }
        return
      }

      if (
        !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter', ' '].includes(
          key
        )
      )
        return

      e.preventDefault()

      let nextIdx = focusedIndex

      if (key === 'ArrowDown') {
        nextIdx = Math.min(focusedIndex + 1, len - 1)
      } else if (key === 'ArrowUp') {
        nextIdx = Math.max(focusedIndex - 1, 0)
      } else if (key === 'Home') {
        nextIdx = 0
      } else if (key === 'End') {
        nextIdx = len - 1
      } else if (key === 'ArrowRight') {
        const item = flatItems[focusedIndex]
        if (item?.hasChildren && !expandedNodes.has(item.node.feature.id)) {
          onToggleExpand(item.node.feature.id)
        }
        return
      } else if (key === 'ArrowLeft') {
        const item = flatItems[focusedIndex]
        if (item?.hasChildren && expandedNodes.has(item.node.feature.id)) {
          onToggleExpand(item.node.feature.id)
          return
        }
        if (item && item.parentIndex >= 0) {
          nextIdx = item.parentIndex
        } else {
          return
        }
      } else if (key === 'Enter') {
        const item = flatItems[focusedIndex]
        if (item) onSelect(item.node.feature.id)
        return
      } else if (key === ' ') {
        const item = flatItems[focusedIndex]
        if (item?.hasChildren) onToggleExpand(item.node.feature.id)
        return
      }

      if (nextIdx !== focusedIndex && nextIdx >= 0) {
        focusTreeItem(nextIdx)
      }
    },
    [focusedIndex, flatItems, expandedNodes, onToggleExpand, onSelect, isDragging, focusTreeItem]
  )

  return (
    <div
      className="flex flex-col h-full"
      role="tree"
      aria-label="Árbol de estructura"
      onKeyDown={handleTreeKeyDown}
    >
      {/* Expand/Collapse All controls */}
      {hasAnyChildren && (
        <div className="flex items-center gap-1 px-2 py-1.5 border-b border-border">
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs text-muted-foreground"
            onClick={onExpandAll}
          >
            <ChevronsUpDown className="h-3 w-3 mr-1" />
            Expandir
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs text-muted-foreground"
            onClick={onCollapseAll}
          >
            <ChevronsDownUp className="h-3 w-3 mr-1" />
            Colapsar
          </Button>
        </div>
      )}

      {/* Virtualized tree nodes with DnD */}
      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragMove={handleDragMove}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
        accessibility={{
          announcements: {
            onDragStart: ({ active }) =>
              `Arrastrando ${(active.data.current as { name?: string })?.name ?? 'elemento'}`,
            onDragOver: ({ over }) =>
              over
                ? `Sobre ${(over.data.current as { name?: string })?.name ?? 'elemento'}`
                : 'Fuera de zona de destino',
            onDragEnd: ({ active, over }) =>
              over
                ? `${(active.data.current as { name?: string })?.name ?? 'Elemento'} movido`
                : 'Movimiento cancelado',
            onDragCancel: () => 'Arrastre cancelado',
          },
        }}
      >
        <div ref={scrollContainerRef} className="flex-1 overflow-auto py-1 px-1">
          {flatItems.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">Sin resultados</p>
          ) : (
            <div
              style={{
                height: `${virtualizer.getTotalSize()}px`,
                width: '100%',
                position: 'relative',
              }}
            >
              {virtualizer.getVirtualItems().map((virtualRow) => {
                const item = flatItems[virtualRow.index]
                const isExpanded = expandedNodes.has(item.node.feature.id)
                return (
                  <div
                    key={item.node.feature.id}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: `${virtualRow.size}px`,
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                  >
                    <FeatureTreeItem
                      node={item.node}
                      expanded={isExpanded}
                      selected={item.node.feature.id === selectedId}
                      isFocused={virtualRow.index === focusedIndex}
                      searchQuery={searchQuery}
                      commentCount={commentCounts?.[item.node.feature.id]}
                      riskCategory={riskScoreMap?.[item.node.feature.id]?.category}
                      riskExplanation={riskScoreMap?.[item.node.feature.id]?.explanation}
                      onSelect={onSelect}
                      onToggleExpand={onToggleExpand}
                      onCreateChild={onCreateChild}
                      dropIndicator={getDropIndicatorProps(item.node.feature.id)}
                      isDragging={isDragging && dragSource?.featureId === item.node.feature.id}
                    />
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <DragOverlay dropAnimation={null}>
          {dragSource && <TreeDragGhost source={dragSource} />}
        </DragOverlay>
      </DndContext>
    </div>
  )
}
