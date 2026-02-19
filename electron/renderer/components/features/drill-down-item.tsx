import { memo } from 'react'
import {
  ChevronRight,
  Package,
  LayoutDashboard,
  Component,
  Puzzle,
  Globe,
  Share2,
  MessageSquare,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { isReservedName, getHierarchyLevel } from '../../../../shared/constants/hierarchy.constants'
import { NatureBadge } from './nature-badge'
import { countDescendants } from '../../lib/feature-tree'
import type { FeatureTreeNode } from '../../lib/feature-tree'

const statusColors: Record<string, string> = {
  pending: 'text-amber-500',
  active: 'text-primary',
  completed: 'text-status-success',
  paused: 'text-muted-foreground',
}

const levelIcons = [Package, LayoutDashboard, Component, Puzzle] as const

interface DrillDownItemProps {
  node: FeatureTreeNode
  selected: boolean
  isFocused?: boolean
  searchQuery?: string
  commentCount?: number
  aggregateProgress?: number
  onSelect: (id: string) => void
  onDrillInto: (id: string) => void
  /** Miller Columns: Col1 selected = primary/16 + border-l-3; Col2 items inherit primary tint (icons, borders, hover) */
  variant?: 'default' | 'miller-col1' | 'miller-col2'
}

export const DrillDownItem = memo(function DrillDownItem({
  node,
  selected,
  isFocused,
  searchQuery,
  commentCount,
  aggregateProgress,
  onSelect,
  onDrillInto,
  variant = 'default',
}: DrillDownItemProps) {
  const { feature, depth, isLeaf, children } = node
  const hasChildren = children.length > 0
  const totalDesc = countDescendants(node)

  const isGlobal = depth === 0 && isReservedName(feature.name, 0)
  const isShared = depth === 1 && isReservedName(feature.name, 1)
  const isReserved = isGlobal || isShared

  const LevelIcon = isGlobal ? Globe : isShared ? Share2 : levelIcons[Math.min(depth, 3)]
  const statusColor = statusColors[feature.status] || 'text-muted-foreground'
  const childLevel = getHierarchyLevel(depth + 1)

  const handleClick = () => {
    onSelect(feature.id)
  }

  const handleDrillClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    onDrillInto(feature.id)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === 'ArrowRight') {
      e.preventDefault()
      if (hasChildren) {
        onDrillInto(feature.id)
      } else {
        onSelect(feature.id)
      }
    }
  }

  // Highlight search match
  const renderName = () => {
    if (!searchQuery) return feature.name
    const q = searchQuery.toLowerCase()
    const idx = feature.name.toLowerCase().indexOf(q)
    if (idx === -1) return feature.name
    return (
      <>
        {feature.name.slice(0, idx)}
        <mark className="bg-yellow-200 dark:bg-yellow-900/50 rounded-sm px-0.5">
          {feature.name.slice(idx, idx + searchQuery.length)}
        </mark>
        {feature.name.slice(idx + searchQuery.length)}
      </>
    )
  }

  // Heatmap background color
  const heatmapBg = aggregateProgress != null ? getProgressColor(aggregateProgress) : undefined

  return (
    <div
      role="option"
      aria-selected={selected}
      tabIndex={isFocused ? 0 : -1}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      data-feature-id={feature.id}
      className={cn(
        'group/item flex items-center gap-3 px-3.5 py-2.5 cursor-pointer transition-all duration-200 relative',

        // --- BRIDGE STYLE: MELDS THE PARENT INTO THE CHILDREN ---
        variant === 'miller-col1' && [
          selected
            ? [
              'rounded-l-lg rounded-r-none',
              '-mr-[1px]',                          // Precisely overlaps the 1px divider
              'z-20 relative font-bold text-primary',
              'bg-gradient-to-r from-primary/0 to-primary/[0.07]',
              'border-t border-b border-l border-primary/20 border-r-transparent',
            ].join(' ')
            : 'rounded-lg border border-transparent mr-2', // Added mr-2 to maintain unselected spacing
        ],

        // Hover/Selection basics for Col2
        variant === 'miller-col2' && [
          selected ? 'bg-primary/20 font-bold text-primary shadow-sm' : 'hover:bg-background/80 hover:shadow-sm border-primary/5',
        ],

        variant === 'default' && (selected ? 'bg-primary/10 font-medium' : 'hover:bg-accent/50'),

        isFocused && !selected && 'ring-1 ring-primary/20 bg-primary/5',
        isReserved && 'italic'
      )}
      style={
        heatmapBg && !selected && variant !== 'miller-col2'
          ? { backgroundColor: heatmapBg }
          : undefined
      }
    >
      {/* Active Line (only on the left of parent) */}
      {selected && variant === 'miller-col1' && (
        <div className="absolute left-[-2px] top-2 bottom-2 w-[4px] bg-primary rounded-r-full" />
      )}

      {/* Icon */}
      <div className={cn('shrink-0', (selected || variant === 'miller-col2') ? 'text-primary' : statusColor)}>
        <LevelIcon className="h-4.5 w-4.5" />
      </div>

      {/* Name */}
      <span className={cn('flex-1 text-[13px] truncate', selected ? 'font-bold' : 'text-foreground/90')}>
        {renderName()}
      </span>

      {/* Child count / Drill */}
      {hasChildren ? (
        <button
          onClick={handleDrillClick}
          className={cn('flex items-center gap-1 shrink-0 rounded px-2 py-0.5 transition-all',
            selected ? 'text-primary bg-primary/10' : 'text-muted-foreground/50 hover:text-primary hover:bg-primary/5')}
        >
          <span className="text-[10px] font-bold">{totalDesc}</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      ) : (
        <div className="w-6 shrink-0" />
      )}
    </div>
  )
})

function getProgressColor(progress: number): string {
  const hue = (progress / 100) * 120
  const isDark = document.documentElement.classList.contains('dark')
  const lightness = isDark ? 25 : 85
  const opacity = isDark ? 0.12 : 0.1
  return `hsla(${hue}, 65%, ${lightness}%, ${opacity})`
}
