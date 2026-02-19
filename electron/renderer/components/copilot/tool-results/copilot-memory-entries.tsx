import { Brain } from 'lucide-react'
import type { GetMemoryResult } from './tool-result.types'

const MAX_VISIBLE = 6

interface CopilotMemoryEntriesProps {
  data: GetMemoryResult
}

export function CopilotMemoryEntries({ data }: CopilotMemoryEntriesProps) {
  // Handle "no memories" message
  if (!Array.isArray(data)) {
    return (
      <div className="rounded-md border border-border bg-muted/30 px-3 py-3 animate-fade-up">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Brain className="h-3.5 w-3.5" />
          <span>{data.message || 'Sin memorias'}</span>
        </div>
      </div>
    )
  }

  const visible = data.slice(0, MAX_VISIBLE)
  const extra = Math.max(0, data.length - MAX_VISIBLE)

  return (
    <div className="rounded-md border border-border bg-muted/30 overflow-hidden animate-fade-up">
      {/* Header */}
      <div className="px-3 py-2 border-b border-border flex items-center gap-2">
        <Brain className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-xs font-medium">
          {data.length} memoria{data.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Entries */}
      <div className="divide-y divide-border/50">
        {visible.map((entry, i) => (
          <div key={i} className="px-3 py-2 space-y-0.5">
            <div className="text-[10px] font-medium text-primary/80 uppercase tracking-wider">
              {entry.key}
            </div>
            <div className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
              {entry.content}
            </div>
          </div>
        ))}
      </div>

      {/* Overflow */}
      {extra > 0 && (
        <div className="px-3 py-1.5 border-t border-border text-[10px] text-muted-foreground text-center">
          +{extra} más
        </div>
      )}
    </div>
  )
}
