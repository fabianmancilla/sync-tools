import { RefreshCw, Play, Wand2, Loader2, AlertTriangle } from 'lucide-react'
import { Button } from '../ui'
import { cn } from '../../lib/utils'
import type { PipelineQuickStatus } from '../../../../shared/types/sync-hub.types'

interface HubToolbarProps {
  pipelineStatus: PipelineQuickStatus
  isRefreshing: boolean
  conflictCount?: number
  onRefresh: () => void
  onRunPipeline: () => void
  onShowSuggestions: () => void
  onShowConflicts?: () => void
  className?: string
}

export function HubToolbar({
  pipelineStatus,
  isRefreshing,
  conflictCount = 0,
  onRefresh,
  onRunPipeline,
  onShowSuggestions,
  onShowConflicts,
  className,
}: HubToolbarProps) {
  const isPipelineRunning = pipelineStatus === 'running'

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Button variant="outline" size="sm" onClick={onRefresh} disabled={isRefreshing}>
        <RefreshCw className={cn('w-4 h-4', isRefreshing && 'animate-spin')} />
        Refrescar
      </Button>

      <Button variant="default" size="sm" onClick={onRunPipeline} disabled={isPipelineRunning}>
        {isPipelineRunning ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Play className="w-4 h-4" />
        )}
        {isPipelineRunning ? 'Ejecutando...' : 'Pipeline'}
      </Button>

      <Button variant="secondary" size="sm" onClick={onShowSuggestions}>
        <Wand2 className="w-4 h-4" />
        Sugerencias IA
      </Button>

      {onShowConflicts && (
        <Button
          variant={conflictCount > 0 ? 'destructive' : 'outline'}
          size="sm"
          onClick={onShowConflicts}
          className={cn(conflictCount > 0 && 'animate-pulse')}
        >
          <AlertTriangle className="w-4 h-4" />
          Conflictos
          {conflictCount > 0 && (
            <span className="ml-1 px-1.5 py-0.5 bg-white/20 rounded-full text-xs">
              {conflictCount}
            </span>
          )}
        </Button>
      )}
    </div>
  )
}
