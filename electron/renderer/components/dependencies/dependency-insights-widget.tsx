import { useState, lazy, Suspense } from 'react'
import { RefreshCw, LinkIcon } from 'lucide-react'
import { Button } from '../ui/button'
import { Skeleton } from '../ui/skeleton'
const DependencyAnalysisDialog = lazy(() =>
  import('./dependency-analysis-dialog').then((m) => ({ default: m.DependencyAnalysisDialog }))
)
import { useDependencyAnalysis } from '../../hooks/use-dependency-analysis'
import {
  DEPENDENCY_TYPE_CONFIG,
  DEPENDENCY_STRENGTH_CONFIG,
} from '../../../../shared/constants/dependency-analysis.constants'
import type {
  DependencyType,
  DependencyStrength,
} from '../../../../shared/types/dependency-analysis.types'

interface DependencyInsightsWidgetProps {
  projectId: string
  onNavigate?: (featureId: string) => void
}

const MAX_VISIBLE = 5

export function DependencyInsightsWidget({ projectId, onNavigate }: DependencyInsightsWidgetProps) {
  const { result, isLoading, error, analyze } = useDependencyAnalysis(projectId)
  const [showDialog, setShowDialog] = useState(false)

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <p className="text-sm text-destructive">{error}</p>
        <Button variant="outline" size="sm" onClick={() => analyze()}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          Reintentar
        </Button>
      </div>
    )
  }

  if (!result || result.dependencies.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-center">
        <LinkIcon className="w-8 h-8 text-muted-foreground/50" />
        <p className="text-sm text-muted-foreground">Sin dependencias detectadas</p>
        <p className="text-xs text-muted-foreground/70">
          Las dependencias se detectan por co-commits, co-cambios y similitud semántica
        </p>
        <Button variant="ghost" size="sm" className="text-xs" onClick={() => analyze()}>
          <RefreshCw className="w-3 h-3 mr-1" />
          Re-analizar
        </Button>
      </div>
    )
  }

  const { stats, dependencies } = result
  const topPairs = dependencies
    .slice()
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_VISIBLE)

  return (
    <div className="space-y-4">
      {/* Distribution by type */}
      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground font-medium">Por tipo de relación</p>
        {(['co_commit', 'co_change', 'semantic'] as DependencyType[]).map((type) => {
          const count = stats.byType[type]
          if (!count) return null
          const config = DEPENDENCY_TYPE_CONFIG[type]
          const pct =
            stats.totalDependencies > 0 ? Math.round((count / stats.totalDependencies) * 100) : 0
          return (
            <div key={type} className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full shrink-0 ${config.dotClass}`} />
              <span className="text-sm text-muted-foreground flex-1">{config.label}</span>
              <div className="w-20 h-1.5 bg-secondary rounded-full">
                <div
                  className={`h-1.5 rounded-full ${config.dotClass}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground tabular-nums w-6 text-right">
                {count}
              </span>
            </div>
          )
        })}
      </div>

      {/* Distribution by strength */}
      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground font-medium">Por fuerza</p>
        {(['strong', 'moderate', 'weak'] as DependencyStrength[]).map((str) => {
          const count = stats.byStrength[str]
          if (!count) return null
          const config = DEPENDENCY_STRENGTH_CONFIG[str]
          return (
            <div key={str} className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full shrink-0 ${config.dotClass}`} />
              <span className="text-sm text-muted-foreground flex-1">{config.label}</span>
              <span className="text-xs font-medium text-foreground tabular-nums">{count}</span>
            </div>
          )
        })}
      </div>

      {/* Top pairs */}
      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground font-medium">Pares más relacionados</p>
        {topPairs.map((dep) => {
          const strengthConfig = DEPENDENCY_STRENGTH_CONFIG[dep.strength]
          const typeConfig = DEPENDENCY_TYPE_CONFIG[dep.type]
          const scorePercent = Math.round(dep.score * 100)
          return (
            <div
              key={`${dep.sourceFeatureId}-${dep.targetFeatureId}`}
              className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-accent/50 transition-colors"
            >
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${strengthConfig.dotClass}`} />
              <span className="text-sm truncate flex-1 min-w-0">
                {dep.sourceName}
                <span className="text-muted-foreground mx-1">&harr;</span>
                {dep.targetName}
              </span>
              <span className={`text-[10px] ${typeConfig.colorClass}`}>{typeConfig.label}</span>
              <div className="w-10 h-1.5 bg-secondary rounded-full shrink-0">
                <div
                  className={`h-1.5 rounded-full ${strengthConfig.dotClass}`}
                  style={{ width: `${scorePercent}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>

      {/* Footer */}
      <div className="flex items-center gap-2 pt-1">
        {stats.totalDependencies > MAX_VISIBLE && (
          <Button
            variant="outline"
            size="sm"
            className="text-xs"
            onClick={() => setShowDialog(true)}
          >
            Ver todos ({stats.totalDependencies})
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="text-xs gap-1"
          onClick={() => analyze()}
          disabled={isLoading}
        >
          <RefreshCw className="w-3 h-3" />
          Re-analizar
        </Button>
        {result.analyzedAt && (
          <span className="text-xs text-muted-foreground/50 ml-auto">
            {new Date(result.analyzedAt).toLocaleTimeString()}
          </span>
        )}
      </div>

      {/* Dialog */}
      <Suspense fallback={null}>
        <DependencyAnalysisDialog
          open={showDialog}
          onOpenChange={setShowDialog}
          result={result}
          isLoading={isLoading}
          onAnalyze={analyze}
          onNavigate={(featureId) => {
            onNavigate?.(featureId)
            setShowDialog(false)
          }}
        />
      </Suspense>
    </div>
  )
}
