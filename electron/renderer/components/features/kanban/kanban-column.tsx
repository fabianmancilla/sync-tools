import { memo } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { KanbanCard } from './kanban-card'
import { cn } from '../../../lib/utils'
import type { KanbanColumnConfig } from '../../../../../shared/constants/kanban.constants'
import type { LocalFeature } from '../../../../../shared/types/feature.types'

interface KanbanColumnProps {
  config: KanbanColumnConfig
  features: LocalFeature[]
  parentNameMap: Record<string, string>
  selectedFeatureId: string | null
  collapsed: boolean
  onToggleCollapse: (status: string) => void
  onSelect: (id: string) => void
}

export const KanbanColumn = memo(function KanbanColumn({
  config,
  features,
  parentNameMap,
  selectedFeatureId,
  collapsed,
  onToggleCollapse,
  onSelect,
}: KanbanColumnProps) {
  const { isOver, setNodeRef } = useDroppable({
    id: `column-${config.status}`,
    data: { status: config.status },
  })

  return (
    <div
      className={cn(
        'flex flex-col rounded-lg border bg-card/50 min-h-0',
        isOver ? `${config.colorClass} border-2` : 'border-border'
      )}
    >
      {/* Column header */}
      <button
        onClick={() => onToggleCollapse(config.status)}
        className={cn(
          'flex items-center gap-2 px-3 py-2.5 border-b border-border rounded-t-lg',
          'hover:bg-accent/50 transition-colors',
          config.headerBg
        )}
      >
        {collapsed ? (
          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
        )}
        <span className="text-sm font-medium text-foreground">{config.label}</span>
        <span
          className={cn(
            'ml-auto text-xs font-medium px-1.5 py-0.5 rounded-full',
            config.headerBg,
            'text-foreground'
          )}
        >
          {features.length}
        </span>
      </button>

      {/* Column body */}
      {!collapsed && (
        <div
          ref={setNodeRef}
          className={cn(
            'flex-1 overflow-y-auto p-2 space-y-2 min-h-[80px]',
            isOver && 'bg-accent/30',
            features.length === 0 && 'flex items-center justify-center'
          )}
        >
          {features.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">Sin elementos</p>
          ) : (
            features.map((feature) => (
              <KanbanCard
                key={feature.id}
                feature={feature}
                parentName={parentNameMap[feature.id]}
                isSelected={feature.id === selectedFeatureId}
                onSelect={onSelect}
              />
            ))
          )}
        </div>
      )}
    </div>
  )
})
