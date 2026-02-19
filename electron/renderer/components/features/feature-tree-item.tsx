import { useDraggable, useDroppable } from '@dnd-kit/core'
import {
  Package,
  LayoutDashboard,
  Component,
  Puzzle,
  ChevronRight,
  ChevronDown,
  Globe,
  Share2,
  Plus,
  Ban,
  MessageSquare,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { isReservedName } from '../../../../shared/constants/hierarchy.constants'
import { NatureBadge } from './nature-badge'
import type { FeatureTreeNode } from '../../lib/feature-tree'
import type { DropIndicatorState } from '../../../../shared/types/dnd.types'
import type { RiskCategory } from '../../../../shared/types/risk-analysis.types'
import { RISK_CATEGORY_CONFIG } from '../../../../shared/constants/risk-analysis.constants'

const statusColors: Record<string, string> = {
  active: 'text-primary',
  completed: 'text-status-success',
  paused: 'text-muted-foreground',
}

const levelIcons = [Package, LayoutDashboard, Component, Puzzle] as const

interface FeatureTreeItemProps {
  node: FeatureTreeNode
  expanded: boolean
  selected: boolean
  isFocused?: boolean
  searchQuery?: string
  commentCount?: number
  onSelect: (id: string) => void
  onToggleExpand: (id: string) => void
  riskCategory?: RiskCategory
  riskExplanation?: string
  onCreateChild?: (parentId: string, parentName: string, depth: number) => void
  dropIndicator?: DropIndicatorState | null
  isDragging?: boolean
}

export function FeatureTreeItem({
  node,
  expanded,
  selected,
  isFocused,
  searchQuery,
  commentCount,
  riskCategory,
  riskExplanation,
  onSelect,
  onToggleExpand,
  onCreateChild,
  dropIndicator,
  isDragging: isDraggingProp,
}: FeatureTreeItemProps) {
  const { feature, children, depth, isLeaf } = node
  const hasChildren = children.length > 0
  const LevelIcon = levelIcons[Math.min(depth, 3)]
  const statusClass = statusColors[feature.status] || 'text-muted-foreground'
  const reserved = isReservedName(feature.name, depth)

  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    isDragging: isDraggingDndKit,
  } = useDraggable({
    id: feature.id,
    data: {
      featureId: feature.id,
      name: feature.name,
      depth,
    },
    disabled: reserved,
  })

  const { setNodeRef: setDropRef } = useDroppable({
    id: `drop-${feature.id}`,
    data: { featureId: feature.id, depth },
  })

  const combinedRef = (el: HTMLElement | null) => {
    setDragRef(el)
    setDropRef(el)
  }

  const dragging = isDraggingProp || isDraggingDndKit

  const handleClick = () => {
    onSelect(feature.id)
  }

  const handleChevronClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    onToggleExpand(feature.id)
  }

  // Highlight matching text in search
  const highlightName = (name: string) => {
    if (!searchQuery?.trim()) return name
    const q = searchQuery.toLowerCase()
    const idx = name.toLowerCase().indexOf(q)
    if (idx === -1) return name
    return (
      <>
        {name.slice(0, idx)}
        <mark className="bg-yellow-200/60 dark:bg-yellow-500/30 rounded-sm px-0.5">
          {name.slice(idx, idx + searchQuery.length)}
        </mark>
        {name.slice(idx + searchQuery.length)}
      </>
    )
  }

  return (
    <div
      ref={combinedRef}
      className={cn(
        'group/tree-item relative flex items-center gap-1.5 py-1.5 px-1.5 rounded cursor-pointer transition-colors',
        'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-1',
        selected
          ? 'bg-accent border-l-2 border-primary'
          : 'hover:bg-accent/50 border-l-2 border-transparent',
        dragging && 'opacity-40'
      )}
      style={{ paddingLeft: Math.min(depth, 4) * 16 + 4 }}
      onClick={handleClick}
      data-tree-id={feature.id}
      aria-expanded={hasChildren ? expanded : undefined}
      aria-selected={selected}
      aria-level={depth + 1}
      {...attributes}
      {...listeners}
      tabIndex={isFocused ? 0 : -1}
      role="treeitem"
    >
      {/* Drop indicators */}
      {dropIndicator?.showBefore && (
        <div className="absolute top-0 left-4 right-2 h-0.5 bg-primary rounded-full z-10" />
      )}
      {dropIndicator?.showInside && (
        <div className="absolute inset-0 border-2 border-primary/50 rounded pointer-events-none z-10" />
      )}
      {dropIndicator?.showAfter && (
        <div className="absolute bottom-0 left-4 right-2 h-0.5 bg-primary rounded-full z-10" />
      )}
      {dropIndicator?.isInvalid && (
        <div className="absolute inset-0 bg-destructive/10 rounded pointer-events-none z-10 flex items-center justify-end pr-2">
          <Ban className="h-3.5 w-3.5 text-destructive" />
        </div>
      )}

      {/* Chevron expand/collapse */}
      {hasChildren ? (
        <button
          className="shrink-0 text-muted-foreground hover:text-foreground p-0.5 rounded"
          onClick={handleChevronClick}
          tabIndex={-1}
          aria-label={expanded ? 'Colapsar' : 'Expandir'}
        >
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
        </button>
      ) : (
        <span className="w-[18px] shrink-0" />
      )}

      {/* Status icon — or reserved icon for Global/Shared */}
      {reserved ? (
        <span
          title={
            depth === 0
              ? 'Elementos transversales a todos los módulos'
              : 'Elementos compartidos entre vistas'
          }
        >
          {depth === 0 ? (
            <Globe className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
          ) : (
            <Share2 className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
          )}
        </span>
      ) : (
        <LevelIcon className={cn('h-3.5 w-3.5 shrink-0', statusClass)} aria-hidden="true" />
      )}

      {/* Level badge - visible on hover */}
      <span
        className={cn(
          'text-[10px] px-1 rounded shrink-0 font-medium opacity-0 group-hover/tree-item:opacity-100 transition-opacity',
          depth === 0 && 'text-indigo-500 bg-indigo-500/10',
          depth === 1 && 'text-sky-500 bg-sky-500/10',
          depth === 2 && 'text-emerald-500 bg-emerald-500/10',
          depth >= 3 && 'text-slate-500 bg-slate-500/10'
        )}
        aria-label={`Nivel: ${node.level.displayName}`}
      >
        {node.level.displayName.charAt(0)}
      </span>

      {/* Nature badge — only for non-modules (depth > 0), visible on hover */}
      {depth > 0 && feature.nature && (
        <NatureBadge
          nature={feature.nature}
          variant="icon-only"
          className="opacity-0 group-hover/tree-item:opacity-100 transition-opacity"
        />
      )}

      {/* Feature name */}
      <span
        className={cn(
          'text-sm truncate flex-1 min-w-0',
          selected && 'font-medium',
          isLeaf && 'text-muted-foreground',
          reserved && 'italic text-amber-600 dark:text-amber-400'
        )}
      >
        {highlightName(feature.name)}
      </span>

      {/* Mini progress bar */}
      {feature.progress > 0 && (
        <div
          className="w-10 h-1.5 bg-secondary rounded-full shrink-0"
          title={`${feature.progress}%`}
        >
          <div
            className={cn(
              'h-1.5 rounded-full',
              feature.status === 'completed' ? 'bg-status-success' : 'bg-primary'
            )}
            style={{ width: `${feature.progress}%` }}
          />
        </div>
      )}

      {/* Risk indicator — only medium/high, visible on hover */}
      {riskCategory && riskCategory !== 'low' && (
        <span
          className={cn(
            'w-1.5 h-1.5 rounded-full shrink-0 opacity-0 group-hover/tree-item:opacity-100 transition-opacity',
            RISK_CATEGORY_CONFIG[riskCategory].dotClass
          )}
          title={riskExplanation}
          aria-label={`Riesgo ${RISK_CATEGORY_CONFIG[riskCategory].label}`}
        />
      )}

      {/* Add child button — visible on hover, only if depth < 3 */}
      {onCreateChild && depth < 3 && (
        <button
          className="shrink-0 p-0.5 rounded text-muted-foreground hover:text-primary opacity-0 group-hover/tree-item:opacity-100 transition-opacity"
          onClick={(e) => {
            e.stopPropagation()
            onCreateChild(feature.id, feature.name, depth)
          }}
          tabIndex={-1}
          aria-label={`Crear hijo en ${feature.name}`}
          title={`Nuevo ${node.level.childLabel}`}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}

      {/* Descendant count badge */}
      {(hasChildren || (node.totalDescendants && node.totalDescendants > 0)) && (
        <span className="text-[10px] text-muted-foreground bg-muted rounded-full px-1.5 py-0.5 shrink-0 leading-none">
          {node.totalDescendants ?? children.length} {node.level.childLabel}
        </span>
      )}

      {/* Comment count badge */}
      {commentCount != null && commentCount > 0 && (
        <span className="text-[10px] text-muted-foreground bg-muted rounded-full px-1.5 py-0.5 shrink-0 leading-none flex items-center gap-0.5">
          <MessageSquare className="h-2.5 w-2.5" />
          {commentCount}
        </span>
      )}
    </div>
  )
}
