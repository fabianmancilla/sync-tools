import { StickyNote, User, Bot } from 'lucide-react'
import { cn } from '../../../lib/utils'
import type { GetNotesResult } from './tool-result.types'

const MAX_VISIBLE = 5

interface CopilotNotesListProps {
  data: GetNotesResult
}

function formatDate(raw: string | number): string {
  try {
    const d = new Date(raw)
    return d.toLocaleDateString('es', { day: 'numeric', month: 'short' })
  } catch {
    return ''
  }
}

export function CopilotNotesList({ data }: CopilotNotesListProps) {
  // Handle "no notes" message
  if (!Array.isArray(data)) {
    return (
      <div className="rounded-md border border-border bg-muted/30 px-3 py-3 animate-fade-up">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <StickyNote className="h-3.5 w-3.5" />
          <span>{data.message || 'Sin notas'}</span>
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
        <StickyNote className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-xs font-medium">
          {data.length} nota{data.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Timeline */}
      <div className="relative">
        {/* Connector line */}
        {visible.length > 1 && (
          <div className="absolute left-[21px] top-4 bottom-4 w-px bg-border" />
        )}

        <div className="divide-y divide-border/50">
          {visible.map((note, i) => {
            const SourceIcon = note.source === 'copilot' ? Bot : User
            return (
              <div key={i} className="flex gap-2.5 px-3 py-2">
                <span
                  className={cn(
                    'flex items-center justify-center h-4 w-4 rounded-full shrink-0 mt-0.5 relative z-10',
                    note.source === 'copilot' ? 'bg-primary/10' : 'bg-muted'
                  )}
                >
                  <SourceIcon className="h-2.5 w-2.5 text-muted-foreground" />
                </span>
                <div className="flex-1 min-w-0 space-y-0.5">
                  <p className="text-xs text-foreground line-clamp-2 leading-relaxed">
                    {note.content}
                  </p>
                  {note.createdAt && (
                    <span className="text-[10px] text-muted-foreground">
                      {formatDate(note.createdAt)}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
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
