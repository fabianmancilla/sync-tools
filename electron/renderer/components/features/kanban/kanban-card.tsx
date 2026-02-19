import { memo } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { NatureBadge } from '../nature-badge'
import { cn } from '../../../lib/utils'
import type { LocalFeature } from '../../../../../shared/types/feature.types'

interface KanbanCardProps {
  feature: LocalFeature
  parentName?: string
  isSelected?: boolean
  onSelect: (id: string) => void
}

export const KanbanCard = memo(function KanbanCard({
  feature,
  parentName,
  isSelected,
  onSelect,
}: KanbanCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: feature.id,
    data: { feature },
  })

  const style = transform
    ? {
        transform: CSS.Translate.toString(transform),
      }
    : undefined

  return (
    <button
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onSelect(feature.id)}
      className={cn(
        'w-full text-left p-3 rounded-lg shadow-sm bg-card border border-border/40',
        'hover:shadow-md hover:border-primary/30 transition-all duration-150',
        'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
        'cursor-grab active:cursor-grabbing',
        isDragging && 'opacity-50',
        isSelected && 'ring-1 ring-primary border-primary/40'
      )}
    >
      {/* Header: nombre + nature badge */}
      <div className="flex items-start gap-2">
        <span className="text-sm font-medium text-foreground flex-1 line-clamp-2">
          {feature.name}
        </span>
        {feature.nature && (
          <NatureBadge nature={feature.nature} variant="icon-only" className="mt-0.5 shrink-0" />
        )}
      </div>

      {/* Parent breadcrumb */}
      {parentName && (
        <p className="text-[11px] text-muted-foreground mt-1 truncate">{parentName}</p>
      )}

      {/* Progress bar (solo si > 0) */}
      {feature.progress > 0 && (
        <div className="mt-2 flex items-center gap-2">
          <div className="flex-1 h-1 bg-secondary rounded-full overflow-hidden">
            <div
              className={cn(
                'h-full rounded-full transition-all',
                feature.status === 'completed' ? 'bg-emerald-500' : 'bg-primary'
              )}
              style={{ width: `${feature.progress}%` }}
            />
          </div>
          <span className="text-[10px] text-muted-foreground tabular-nums">
            {feature.progress}%
          </span>
        </div>
      )}

      {/* Keywords (max 3) */}
      {feature.keywords.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {feature.keywords.slice(0, 3).map((kw) => (
            <span
              key={kw}
              className="px-1.5 py-0.5 text-[10px] bg-secondary rounded text-muted-foreground"
            >
              {kw}
            </span>
          ))}
          {feature.keywords.length > 3 && (
            <span className="text-[10px] text-muted-foreground">
              +{feature.keywords.length - 3}
            </span>
          )}
        </div>
      )}
    </button>
  )
})

/** Ghost card shown during drag */
export function KanbanCardGhost({
  feature,
  parentName,
}: {
  feature: LocalFeature
  parentName?: string
}) {
  return (
    <div className="w-64 p-3 rounded-lg border border-primary/50 bg-card shadow-xl">
      <div className="flex items-start gap-2">
        <span className="text-sm font-medium text-foreground flex-1 line-clamp-1">
          {feature.name}
        </span>
        {feature.nature && (
          <NatureBadge nature={feature.nature} variant="icon-only" className="mt-0.5 shrink-0" />
        )}
      </div>
      {parentName && (
        <p className="text-[11px] text-muted-foreground mt-1 truncate">{parentName}</p>
      )}
    </div>
  )
}
