import { Package } from 'lucide-react'
import { cn } from '../../../lib/utils'
import { useCopilotStore } from '../../../store/copilot.store'
import { StatusDot } from './tool-result-shared'
import type { GetProjectSummaryResult } from './tool-result.types'

interface CopilotProjectSummaryProps {
  data: GetProjectSummaryResult
}

export function CopilotProjectSummary({ data }: CopilotProjectSummaryProps) {
  const total = data.totalFeatures || 1
  const completedPct = Math.round((data.byStatus.completed / total) * 100)
  const activePct = (data.byStatus.active / total) * 100
  const completedBarPct = (data.byStatus.completed / total) * 100
  const pausedPct = (data.byStatus.paused / total) * 100

  const handleNavigate = (id: string) => {
    useCopilotStore.getState().setSelectedFeatureId(id)
  }

  return (
    <div className="rounded-md border border-border bg-muted/30 overflow-hidden animate-fade-up">
      {/* Header */}
      <div className="px-3 py-2 border-b border-border">
        <span className="text-sm font-medium">{data.projectName}</span>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-2 px-3 py-2.5">
        <div className="text-center">
          <div className="text-lg font-semibold">{data.totalFeatures}</div>
          <div className="text-[10px] text-muted-foreground">Elementos</div>
        </div>
        <div className="text-center">
          <div className="text-lg font-semibold">{data.moduleCount}</div>
          <div className="text-[10px] text-muted-foreground">Módulos</div>
        </div>
        <div className="text-center">
          <div className="text-lg font-semibold">{completedPct}%</div>
          <div className="text-[10px] text-muted-foreground">Completado</div>
        </div>
      </div>

      {/* Stacked bar */}
      {data.totalFeatures > 0 && (
        <div className="px-3 pb-2.5">
          <div className="w-full h-2 rounded-full bg-secondary flex overflow-hidden">
            {activePct > 0 && (
              <div className="bg-blue-500 h-full" style={{ width: `${activePct}%` }} />
            )}
            {completedBarPct > 0 && (
              <div className="bg-status-success h-full" style={{ width: `${completedBarPct}%` }} />
            )}
            {pausedPct > 0 && (
              <div className="bg-muted-foreground/50 h-full" style={{ width: `${pausedPct}%` }} />
            )}
          </div>
          <div className="flex gap-3 mt-1.5">
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
              {data.byStatus.active} activos
            </span>
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-status-success" />
              {data.byStatus.completed} completados
            </span>
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50" />
              {data.byStatus.paused} pausados
            </span>
          </div>
        </div>
      )}

      {/* Modules list */}
      {data.modules.length > 0 && (
        <div className="border-t border-border px-3 py-2 space-y-0.5">
          {data.modules.map((mod) => (
            <button
              key={mod.id}
              onClick={() => handleNavigate(mod.id)}
              className={cn(
                'w-full flex items-center gap-2 py-1 px-1 rounded text-left',
                'hover:bg-accent/50 cursor-pointer transition-colors',
                'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
              )}
            >
              <Package className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="text-xs truncate flex-1 min-w-0">{mod.name}</span>
              <StatusDot status={mod.status} />
              {mod.childCount > 0 && (
                <span className="text-[10px] text-muted-foreground bg-muted rounded-full px-1.5 shrink-0">
                  {mod.childCount}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
