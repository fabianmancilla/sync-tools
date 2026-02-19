import { useState, lazy, Suspense } from 'react'
import { RefreshCw, CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { Button } from '../ui/button'
import { Skeleton } from '../ui/skeleton'
import { GapIssueCard } from './gap-issue-card'
const GapAnalysisDialog = lazy(() =>
  import('./gap-analysis-dialog').then((m) => ({ default: m.GapAnalysisDialog }))
)
import { useGapAnalysis } from '../../hooks/use-gap-analysis'
import { GAP_SEVERITY_CONFIG } from '../../../../shared/constants/gap-analysis.constants'
import type { GapIssue, GapSeverity } from '../../../../shared/types/gap-analysis.types'

interface GapInsightsWidgetProps {
  projectId: string
  onCreateFeature?: (issue: GapIssue) => void
  onNavigate?: (featureId: string) => void
}

const MAX_VISIBLE = 5

export function GapInsightsWidget({
  projectId,
  onCreateFeature,
  onNavigate,
}: GapInsightsWidgetProps) {
  const {
    result,
    visibleIssues,
    isLoading,
    error,
    dismissedCount,
    analyze,
    dismissIssue,
    restoreDismissed,
  } = useGapAnalysis(projectId)

  const [showDialog, setShowDialog] = useState(false)
  const [showDismissed, setShowDismissed] = useState(false)

  // Issues to display: visible or all (including dismissed)
  const displayIssues = showDismissed ? (result?.issues ?? []) : visibleIssues
  const previewIssues = displayIssues.slice(0, MAX_VISIBLE)
  const hasMore = displayIssues.length > MAX_VISIBLE

  // Severity counts from visible issues
  const severityCounts = visibleIssues.reduce<Partial<Record<GapSeverity, number>>>((acc, i) => {
    acc[i.severity] = (acc[i.severity] ?? 0) + 1
    return acc
  }, {})

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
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

  if (!result || visibleIssues.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-center">
        <CheckCircle2 className="w-8 h-8 text-status-success" />
        <p className="text-sm text-muted-foreground">Sin gaps detectados</p>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" className="text-xs" onClick={() => analyze()}>
            <RefreshCw className="w-3 h-3 mr-1" />
            Re-analizar
          </Button>
          {dismissedCount > 0 && (
            <Button variant="ghost" size="sm" className="text-xs" onClick={restoreDismissed}>
              Restaurar {dismissedCount} ignorados
            </Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* Severity badges */}
      <div className="flex items-center gap-2 flex-wrap">
        {(['high', 'medium', 'low'] as const).map((sev) => {
          const count = severityCounts[sev]
          if (!count) return null
          const config = GAP_SEVERITY_CONFIG[sev]
          return (
            <span
              key={sev}
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full ${config.colorClass} bg-current/10`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${config.dotClass}`} />
              {count} {config.label}
            </span>
          )
        })}
        {result.aiEnhanced && <span className="text-xs text-muted-foreground/60 ml-auto">IA</span>}
      </div>

      {/* Issue cards */}
      <div className="space-y-2">
        {previewIssues.map((issue) => (
          <GapIssueCard
            key={issue.id}
            issue={issue}
            onDismiss={showDismissed ? undefined : dismissIssue}
            onCreateFeature={onCreateFeature}
            onNavigate={onNavigate}
          />
        ))}
      </div>

      {/* Footer actions */}
      <div className="flex items-center gap-2 pt-1">
        {hasMore && (
          <Button
            variant="outline"
            size="sm"
            className="text-xs"
            onClick={() => setShowDialog(true)}
          >
            Ver todos ({displayIssues.length})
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
        {dismissedCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="text-xs gap-1 ml-auto"
            onClick={() => setShowDismissed(!showDismissed)}
          >
            {showDismissed ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            {showDismissed ? 'Ocultar' : `${dismissedCount} ignorados`}
          </Button>
        )}
        {result.analyzedAt && (
          <span className="text-xs text-muted-foreground/50 ml-auto">
            {new Date(result.analyzedAt).toLocaleTimeString()}
          </span>
        )}
      </div>

      {/* Dialog for full list */}
      <Suspense fallback={null}>
        <GapAnalysisDialog
          open={showDialog}
          onOpenChange={setShowDialog}
          result={result}
          visibleIssues={visibleIssues}
          dismissedCount={dismissedCount}
          isLoading={isLoading}
          onAnalyze={analyze}
          onDismiss={dismissIssue}
          onRestoreDismissed={restoreDismissed}
          onCreateFeature={onCreateFeature}
          onNavigate={onNavigate}
        />
      </Suspense>
    </div>
  )
}
