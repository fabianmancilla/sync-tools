import { useState, lazy, Suspense } from 'react'
import { RefreshCw, ShieldCheck } from 'lucide-react'
import { Button } from '../ui/button'
import { Skeleton } from '../ui/skeleton'
const RiskAnalysisDialog = lazy(() =>
  import('./risk-analysis-dialog').then((m) => ({ default: m.RiskAnalysisDialog }))
)
import { useRiskAnalysis } from '../../hooks/use-risk-analysis'
import { RISK_CATEGORY_CONFIG } from '../../../../shared/constants/risk-analysis.constants'
import type { RiskCategory } from '../../../../shared/types/risk-analysis.types'

interface RiskInsightsWidgetProps {
  projectId: string
  onNavigate?: (featureId: string) => void
}

const MAX_VISIBLE = 5

const DONUT_RADIUS = 38
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS

const CATEGORY_COLORS: Record<RiskCategory, string> = {
  high: '#ef4444', // red-500
  medium: '#f59e0b', // amber-500
  low: '#22c55e', // green-500
}

export function RiskInsightsWidget({ projectId, onNavigate }: RiskInsightsWidgetProps) {
  const { result, isLoading, error, analyze } = useRiskAnalysis(projectId)
  const [showDialog, setShowDialog] = useState(false)

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-6 w-48" />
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

  if (!result || !result.stats) {
    return null
  }

  const { stats } = result
  const topRisks = stats.topRisks.slice(0, MAX_VISIBLE)
  const hasHighOrMedium = stats.byCategory.high > 0 || stats.byCategory.medium > 0

  if (!hasHighOrMedium) {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-center">
        <ShieldCheck className="w-8 h-8 text-green-500" />
        <p className="text-sm text-muted-foreground">Sin riesgos altos detectados</p>
        <Button variant="ghost" size="sm" className="text-xs" onClick={() => analyze()}>
          <RefreshCw className="w-3 h-3 mr-1" />
          Re-analizar
        </Button>
      </div>
    )
  }

  // Build donut segments
  const total = stats.totalAnalyzed
  const donutData = (['high', 'medium', 'low'] as const)
    .filter((cat) => stats.byCategory[cat] > 0)
    .map((cat) => ({ category: cat, count: stats.byCategory[cat] }))

  let offset = 0
  const segments = donutData.map((d) => {
    const dashLength = (d.count / total) * DONUT_CIRCUMFERENCE
    const seg = { ...d, dashLength, offset }
    offset += dashLength
    return seg
  })

  return (
    <div className="space-y-4">
      {/* Donut + legend */}
      <div className="flex items-center gap-6">
        <div className="relative shrink-0">
          <svg
            viewBox="0 0 100 100"
            className="w-24 h-24"
            role="img"
            aria-label={`Distribución de riesgo: ${donutData.map((d) => `${RISK_CATEGORY_CONFIG[d.category].label} ${d.count}`).join(', ')}`}
          >
            {segments.map((seg) => (
              <circle
                key={seg.category}
                cx="50"
                cy="50"
                r={DONUT_RADIUS}
                fill="none"
                stroke={CATEGORY_COLORS[seg.category]}
                strokeWidth="10"
                strokeDasharray={`${seg.dashLength} ${DONUT_CIRCUMFERENCE - seg.dashLength}`}
                strokeDashoffset={-seg.offset}
                strokeLinecap="butt"
                transform="rotate(-90 50 50)"
                className="transition-all duration-500"
              />
            ))}
          </svg>
          <span className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-bold text-foreground">{total}</span>
            <span className="text-[10px] text-muted-foreground">total</span>
          </span>
        </div>

        <div className="space-y-1.5 min-w-0">
          {(['high', 'medium', 'low'] as const).map((cat) => {
            const count = stats.byCategory[cat]
            const config = RISK_CATEGORY_CONFIG[cat]
            const pct = total > 0 ? Math.round((count / total) * 100) : 0
            return (
              <div key={cat} className="flex items-center gap-2 text-sm">
                <span className={`w-2 h-2 rounded-full shrink-0 ${config.dotClass}`} />
                <span className="text-muted-foreground">{config.label}</span>
                <span className="font-medium text-foreground ml-auto tabular-nums">{count}</span>
                <span className="text-xs text-muted-foreground w-8 text-right tabular-nums">
                  {pct}%
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Top risks list */}
      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground font-medium">Mayor riesgo</p>
        {topRisks.map((risk) => {
          const config = RISK_CATEGORY_CONFIG[risk.category]
          return (
            <button
              key={risk.featureId}
              className="w-full flex items-center gap-2 text-left px-2 py-1.5 rounded hover:bg-accent/50 transition-colors"
              onClick={() => onNavigate?.(risk.featureId)}
              title={risk.explanation}
            >
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${config.dotClass}`} />
              <span className="text-sm truncate flex-1 min-w-0">{risk.featureName}</span>
              <span className="text-xs text-muted-foreground truncate max-w-[120px]">
                {risk.breadcrumb}
              </span>
              {/* Score bar */}
              <div className="w-12 h-1.5 bg-secondary rounded-full shrink-0">
                <div
                  className={`h-1.5 rounded-full ${config.dotClass}`}
                  style={{ width: `${Math.round(risk.score * 100)}%` }}
                />
              </div>
            </button>
          )
        })}
      </div>

      {/* Footer */}
      <div className="flex items-center gap-2 pt-1">
        {stats.topRisks.length > MAX_VISIBLE && (
          <Button
            variant="outline"
            size="sm"
            className="text-xs"
            onClick={() => setShowDialog(true)}
          >
            Ver todos ({result.scores.length})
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
        <RiskAnalysisDialog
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
