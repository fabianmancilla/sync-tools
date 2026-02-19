import { Brain, StickyNote, Check } from 'lucide-react'
import { cn } from '../../../lib/utils'
import type { SaveMemoryResult, AddNoteResult } from './tool-result.types'

type WriteType = 'memory' | 'note'

interface CopilotWriteConfirmProps {
  type: WriteType
  data: SaveMemoryResult | AddNoteResult
}

export function CopilotWriteConfirm({ type, data }: CopilotWriteConfirmProps) {
  const isMemory = type === 'memory'
  const Icon = isMemory ? Brain : StickyNote
  const label = isMemory ? (data as SaveMemoryResult).key : (data as AddNoteResult).featureName

  return (
    <div className="rounded-md border border-border bg-muted/30 animate-fade-up">
      <div className="flex items-center gap-2 px-3 py-2">
        <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <span className="text-xs text-muted-foreground truncate flex-1 min-w-0">
          {isMemory ? 'Memoria guardada' : 'Nota agregada'}
          {label && <span className="font-medium text-foreground"> &middot; {label}</span>}
        </span>
        <span
          className={cn(
            'flex items-center justify-center h-4 w-4 rounded-full shrink-0',
            'bg-emerald-500/10'
          )}
        >
          <Check className="h-2.5 w-2.5 text-emerald-600 dark:text-emerald-400" />
        </span>
      </div>
    </div>
  )
}
