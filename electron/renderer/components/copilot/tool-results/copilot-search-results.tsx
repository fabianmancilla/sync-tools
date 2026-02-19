import { Search } from 'lucide-react'
import { cn } from '../../../lib/utils'
import { useCopilotStore } from '../../../store/copilot.store'
import { NatureBadge } from '../../features/nature-badge'
import { StatusDot } from './tool-result-shared'
import type { SearchFeaturesResult } from './tool-result.types'

const MAX_VISIBLE = 8

interface CopilotSearchResultsProps {
  data: SearchFeaturesResult
}

export function CopilotSearchResults({ data }: CopilotSearchResultsProps) {
  if (!Array.isArray(data) || data.length === 0) {
    return (
      <div className="rounded-md border border-border bg-muted/30 px-3 py-3 animate-fade-up">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Search className="h-3.5 w-3.5" />
          <span>Sin resultados</span>
        </div>
      </div>
    )
  }

  const visible = data.slice(0, MAX_VISIBLE)
  const extra = Math.max(0, data.length - MAX_VISIBLE)

  const handleNavigate = (id: string) => {
    useCopilotStore.getState().setSelectedFeatureId(id)
  }

  return (
    <div className="rounded-md border border-border bg-muted/30 overflow-hidden animate-fade-up">
      {/* Header */}
      <div className="px-3 py-2 border-b border-border flex items-center gap-2">
        <Search className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-xs font-medium">
          {data.length} resultado{data.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Results list */}
      <div className="divide-y divide-border/50">
        {visible.map((item) => (
          <button
            key={item.id}
            onClick={() => handleNavigate(item.id)}
            className={cn(
              'w-full flex items-start gap-2 px-3 py-2 text-left',
              'hover:bg-accent/50 cursor-pointer transition-colors',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset'
            )}
          >
            <div className="flex-1 min-w-0 space-y-0.5">
              {/* Name + nature + status */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium truncate">{item.name}</span>
                <NatureBadge nature={item.nature} variant="icon-only" className="h-3 w-3" />
                <StatusDot status={item.status} className="ml-auto" />
              </div>
              {/* Description */}
              {item.description && (
                <p className="text-[10px] text-muted-foreground truncate leading-relaxed">
                  {item.description}
                </p>
              )}
            </div>
          </button>
        ))}
      </div>

      {/* Overflow */}
      {extra > 0 && (
        <div className="px-3 py-1.5 border-t border-border text-[10px] text-muted-foreground text-center">
          +{extra} resultado{extra !== 1 ? 's' : ''} más
        </div>
      )}
    </div>
  )
}
