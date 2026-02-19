import { useState, useCallback, useRef, useMemo } from 'react'
import {
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragMoveEvent,
  type DragEndEvent,
  type DragCancelEvent,
} from '@dnd-kit/core'
import type { FlatTreeItem } from '../lib/feature-tree'
import type { DropPosition, DropIndicatorState } from '../../../shared/types/dnd.types'
import { isReservedName } from '../../../shared/constants/hierarchy.constants'

export interface DragSourceData {
  featureId: string
  parentId: string | null
  depth: number
  name: string
  isReserved: boolean
  hasChildren: boolean
  childCount: number
  levelBadge: string
}

interface ActiveDropTarget {
  featureId: string
  position: DropPosition
}

interface UseTreeDragDropOptions {
  flatItems: FlatTreeItem[]
  scrollContainerRef: React.RefObject<HTMLDivElement | null>
  expandedNodes: Set<string>
  onToggleExpand: (id: string) => void
  onMove?: (featureId: string, newParentId: string | null, newPosition: number) => void
}

interface UseTreeDragDropReturn {
  isDragging: boolean
  dragSource: DragSourceData | null
  sensors: ReturnType<typeof useSensors>
  handleDragStart: (event: DragStartEvent) => void
  handleDragMove: (event: DragMoveEvent) => void
  handleDragEnd: (event: DragEndEvent) => void
  handleDragCancel: (event: DragCancelEvent) => void
  getDropIndicatorProps: (itemId: string) => DropIndicatorState | null
}

const LEVEL_BADGES = ['M', 'V', 'B', 'E'] as const

export function useTreeDragDrop({
  flatItems,
  scrollContainerRef,
  expandedNodes,
  onToggleExpand,
  onMove,
}: UseTreeDragDropOptions): UseTreeDragDropReturn {
  const [isDragging, setIsDragging] = useState(false)
  const [dragSource, setDragSource] = useState<DragSourceData | null>(null)
  const [activeDropTarget, setActiveDropTarget] = useState<ActiveDropTarget | null>(null)

  const descendantIdsRef = useRef<Set<string>>(new Set())
  const collapsedOnDragRef = useRef<string | null>(null)
  const expandTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastHoveredIdRef = useRef<string | null>(null)
  const scrollAnimRef = useRef<number | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor)
  )

  // Build feature index for quick lookups
  const featureIndex = useMemo(() => {
    const map = new Map<string, FlatTreeItem>()
    for (const item of flatItems) {
      map.set(item.node.feature.id, item)
    }
    return map
  }, [flatItems])

  // Collect all descendant IDs of a node (from flatItems + full tree recursion)
  const collectDescendantIds = useCallback(
    (nodeId: string): Set<string> => {
      const ids = new Set<string>()
      const stack = [nodeId]
      while (stack.length > 0) {
        const currentId = stack.pop()!
        for (const item of flatItems) {
          if (item.node.feature.parentFeatureId === currentId && !ids.has(item.node.feature.id)) {
            ids.add(item.node.feature.id)
            stack.push(item.node.feature.id)
          }
        }
      }
      return ids
    },
    [flatItems]
  )

  const isValidDrop = useCallback(
    (sourceId: string, targetId: string, position: DropPosition): boolean => {
      // Cannot drop on self (inside)
      if (sourceId === targetId && position === 'inside') return false

      // Cannot drop into descendants
      if (descendantIdsRef.current.has(targetId)) return false

      // For 'inside', cannot drop into self even as sibling
      if (position === 'inside' && sourceId === targetId) return false

      return true
    },
    []
  )

  // Calculate drop position from pointer Y relative to item rect
  const calculateDropPosition = useCallback(
    (pointerY: number, itemRect: DOMRect, hasChildren: boolean): DropPosition => {
      const relativeY = pointerY - itemRect.top
      const height = itemRect.height
      const ratio = relativeY / height

      if (hasChildren) {
        // Node with children: 3 zones
        if (ratio < 0.25) return 'before'
        if (ratio > 0.75) return 'after'
        return 'inside'
      }
      // Leaf in structural tree: only before/after
      if (ratio < 0.5) return 'before'
      return 'after'
    },
    []
  )

  const clearTimers = useCallback(() => {
    if (expandTimerRef.current) {
      clearTimeout(expandTimerRef.current)
      expandTimerRef.current = null
    }
    lastHoveredIdRef.current = null
    if (scrollAnimRef.current) {
      cancelAnimationFrame(scrollAnimRef.current)
      scrollAnimRef.current = null
    }
  }, [])

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const activeId = String(event.active.id)
      const item = featureIndex.get(activeId)
      if (!item) return

      const { feature, depth, children } = item.node
      const reserved = isReservedName(feature.name, depth)

      if (reserved) return

      const source: DragSourceData = {
        featureId: feature.id,
        parentId: feature.parentFeatureId ?? null,
        depth,
        name: feature.name,
        isReserved: reserved,
        hasChildren: children.length > 0,
        childCount: item.node.totalDescendants ?? children.length,
        levelBadge: LEVEL_BADGES[Math.min(depth, 3)],
      }

      setDragSource(source)
      setIsDragging(true)
      descendantIdsRef.current = collectDescendantIds(activeId)

      // Auto-collapse if expanded
      if (expandedNodes.has(activeId)) {
        onToggleExpand(activeId)
        collapsedOnDragRef.current = activeId
      }
    },
    [featureIndex, expandedNodes, onToggleExpand, collectDescendantIds]
  )

  const handleDragMove = useCallback(
    (event: DragMoveEvent) => {
      if (!dragSource) return

      const container = scrollContainerRef.current
      if (!container) return

      // Find closest tree item under the pointer
      const pointerY =
        event.activatorEvent instanceof PointerEvent
          ? event.activatorEvent.clientY + (event.delta?.y ?? 0)
          : null

      if (pointerY === null) return

      // Auto-scroll
      const containerRect = container.getBoundingClientRect()
      const SCROLL_THRESHOLD = 40
      const SCROLL_SPEED = 8

      if (pointerY - containerRect.top < SCROLL_THRESHOLD) {
        container.scrollTop -= SCROLL_SPEED
      } else if (containerRect.bottom - pointerY < SCROLL_THRESHOLD) {
        container.scrollTop += SCROLL_SPEED
      }

      // Find the item under the pointer
      const treeItems = container.querySelectorAll('[data-tree-id]')
      let closestItem: Element | null = null
      let closestDistance = Infinity

      for (const el of treeItems) {
        const rect = el.getBoundingClientRect()
        const centerY = rect.top + rect.height / 2
        const distance = Math.abs(pointerY - centerY)
        if (distance < closestDistance) {
          closestDistance = distance
          closestItem = el
        }
      }

      if (!closestItem) {
        setActiveDropTarget(null)
        clearTimers()
        return
      }

      const targetId = closestItem.getAttribute('data-tree-id')
      if (!targetId) {
        setActiveDropTarget(null)
        clearTimers()
        return
      }

      const targetItem = featureIndex.get(targetId)
      if (!targetItem) {
        setActiveDropTarget(null)
        clearTimers()
        return
      }

      const rect = closestItem.getBoundingClientRect()
      const hasChildren = targetItem.hasChildren
      const position = calculateDropPosition(pointerY, rect, hasChildren)
      const valid = isValidDrop(dragSource.featureId, targetId, position)

      if (valid) {
        setActiveDropTarget({ featureId: targetId, position })
      } else {
        setActiveDropTarget({ featureId: targetId, position: 'before' })
        // Mark as invalid via getDropIndicatorProps
      }

      // Auto-expand on hover 500ms
      if (position === 'inside' && targetId !== lastHoveredIdRef.current) {
        clearTimers()
        lastHoveredIdRef.current = targetId

        if (!expandedNodes.has(targetId) && hasChildren) {
          expandTimerRef.current = setTimeout(() => {
            onToggleExpand(targetId)
          }, 500)
        }
      } else if (position !== 'inside') {
        if (expandTimerRef.current) {
          clearTimeout(expandTimerRef.current)
          expandTimerRef.current = null
        }
        lastHoveredIdRef.current = null
      }
    },
    [
      dragSource,
      scrollContainerRef,
      featureIndex,
      calculateDropPosition,
      isValidDrop,
      expandedNodes,
      onToggleExpand,
      clearTimers,
    ]
  )

  const handleDragEnd = useCallback(
    (_event: DragEndEvent) => {
      clearTimers()

      if (dragSource && activeDropTarget && onMove) {
        const valid = isValidDrop(
          dragSource.featureId,
          activeDropTarget.featureId,
          activeDropTarget.position
        )

        if (valid) {
          const targetItem = featureIndex.get(activeDropTarget.featureId)
          if (targetItem) {
            const { newParentId, newPosition } = resolveDropTarget(
              activeDropTarget,
              targetItem,
              flatItems,
              featureIndex
            )
            onMove(dragSource.featureId, newParentId, newPosition)
          }
        }
      }

      setIsDragging(false)
      setDragSource(null)
      setActiveDropTarget(null)
      descendantIdsRef.current = new Set()
      collapsedOnDragRef.current = null
    },
    [dragSource, activeDropTarget, onMove, isValidDrop, featureIndex, flatItems, clearTimers]
  )

  const handleDragCancel = useCallback(
    (_event: DragCancelEvent) => {
      clearTimers()

      // Restore auto-collapsed node
      if (collapsedOnDragRef.current) {
        onToggleExpand(collapsedOnDragRef.current)
      }

      setIsDragging(false)
      setDragSource(null)
      setActiveDropTarget(null)
      descendantIdsRef.current = new Set()
      collapsedOnDragRef.current = null
    },
    [onToggleExpand, clearTimers]
  )

  const getDropIndicatorProps = useCallback(
    (itemId: string): DropIndicatorState | null => {
      if (!activeDropTarget || activeDropTarget.featureId !== itemId || !dragSource) return null

      const valid = isValidDrop(dragSource.featureId, itemId, activeDropTarget.position)

      if (!valid) {
        return { showBefore: false, showAfter: false, showInside: false, isInvalid: true }
      }

      return {
        showBefore: activeDropTarget.position === 'before',
        showAfter: activeDropTarget.position === 'after',
        showInside: activeDropTarget.position === 'inside',
        isInvalid: false,
      }
    },
    [activeDropTarget, dragSource, isValidDrop]
  )

  return {
    isDragging,
    dragSource,
    sensors,
    handleDragStart,
    handleDragMove,
    handleDragEnd,
    handleDragCancel,
    getDropIndicatorProps,
  }
}

function resolveDropTarget(
  target: ActiveDropTarget,
  targetItem: FlatTreeItem,
  flatItems: FlatTreeItem[],
  _featureIndex: Map<string, FlatTreeItem>
): { newParentId: string | null; newPosition: number } {
  const targetFeature = targetItem.node.feature

  if (target.position === 'inside') {
    return { newParentId: targetFeature.id, newPosition: 0 }
  }

  // before/after: insert as sibling of target
  const targetParentId = targetFeature.parentFeatureId ?? null

  // Find siblings of the target (same parent)
  const siblings = flatItems.filter(
    (item) => (item.node.feature.parentFeatureId ?? null) === targetParentId
  )

  const targetIndex = siblings.findIndex((s) => s.node.feature.id === targetFeature.id)

  if (target.position === 'before') {
    return { newParentId: targetParentId, newPosition: Math.max(0, targetIndex) }
  }

  // 'after'
  return { newParentId: targetParentId, newPosition: targetIndex + 1 }
}
