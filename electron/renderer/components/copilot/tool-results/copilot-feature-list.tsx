import { List } from 'lucide-react'
import { cn } from '../../../lib/utils'
import { useCopilotStore } from '../../../store/copilot.store'
import { NatureBadge } from '../../features/nature-badge'
import { StatusDot } from './tool-result-shared'
import type { ListFeaturesResult } from './tool-result.types'

const MAX_VISIBLE = 10

interface CopilotFeatureListProps {
  data: ListFeaturesResult
}

export function CopilotFeatureList({ data }: CopilotFeatureListProps) {
  if (!Array.isArray(data) || data.length === 0) {
    return (
      <div className="rounded-md border border-border bg-muted/30 px-3 py-3 animate-fade-up">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <List className="h-3.5 w-3.5" />
          <span>Sin elementos</span>
        </div>
      </div>
    )
  }

  const visible = data.slice(0, MAX_VISIBLE)
  const extra = Math.max(0, data.length - MAX_VISIBLE)

  // Count by status
  const byStatus = data.reduce(
    (acc, item) => {
      acc[item.status] = (acc[item.status] || 0) + 1
      return acc
    },
    {} as Record<string, number>
  )

  const handleNavigate = (id: string) => {
    useCopilotStore.getState().setSelectedFeatureId(id)
  }

  return (
    <div className="rounded-md border border-border bg-muted/30 overflow-hidden animate-fade-up">
      {/* Header with stats */}
      <div className="px-3 py-2 border-b border-border">
        <div className="flex items-center gap-2">
          <List className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs font-medium">
            {data.length} elemento{data.length !== 1 ? 's' : ''}
          </span>
          <div className="flex items-center gap-2 ml-auto">
            {byStatus.active && (
              <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                {byStatus.active}
              </span>
            )}
            {byStatus.completed && (
              <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-status-success" />
                {byStatus.completed}
              </span>
            )}
            {byStatus.paused && (
              <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50" />
                {byStatus.paused}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Items list */}
      <div className="divide-y divide-border/50">
        {visible.map((item) => (
          <button
            key={item.id}
            onClick={() => handleNavigate(item.id)}
            className={cn(
              'w-full flex items-center gap-2 px-3 py-1.5 text-left',
              'hover:bg-accent/50 cursor-pointer transition-colors',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset'
            )}
          >
            <NatureBadge
              nature={item.nature}
              variant="icon-only"
              className="h-3.5 w-3.5 shrink-0"
            />
            <span className="text-xs truncate flex-1 min-w-0">{item.name}</span>

            {/* Progress mini-bar */}
            {item.progress > 0 && (
              <div className="w-10 h-1 bg-secondary rounded-full overflow-hidden shrink-0">
                <div
                  className={cn(
                    'h-full rounded-full',
                    item.status === 'completed' ? 'bg-status-success' : 'bg-primary'
                  )}
                  style={{ width: `${Math.min(item.progress, 100)}%` }}
                />
              </div>
            )}

            {/* Child count badge */}
            {item.childCount > 0 && (
              <span className="text-[10px] text-muted-foreground bg-muted rounded-full px-1.5 shrink-0">
                {item.childCount}
              </span>
            )}

            <StatusDot status={item.status} />
          </button>
        ))}
      </div>

      {/* Overflow */}
      {extra > 0 && (
        <div className="px-3 py-1.5 border-t border-border text-[10px] text-muted-foreground text-center">
          +{extra} elemento{extra !== 1 ? 's' : ''} más
        </div>
      )}
    </div>
  )
}
