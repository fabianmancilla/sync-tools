import { useState, useMemo } from 'react'
import { RefreshCw } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog'
import { Button } from '../ui/button'
import { RISK_CATEGORY_CONFIG } from '../../../../shared/constants/risk-analysis.constants'
import type { RiskAnalysisResult, RiskCategory } from '../../../../shared/types/risk-analysis.types'

interface RiskAnalysisDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  result: RiskAnalysisResult
  isLoading: boolean
  onAnalyze: () => void
  onNavigate?: (featureId: string) => void
}

type CategoryFilter = 'all' | RiskCategory

const DIMENSION_LABELS = {
  complexity: 'Complejidad',
  activity: 'Actividad',
  coverage: 'Cobertura',
} as const

export function RiskAnalysisDialog({
  open,
  onOpenChange,
  result,
  isLoading,
  onAnalyze,
  onNavigate,
}: RiskAnalysisDialogProps) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all')

  const filteredScores = useMemo(() => {
    const scores = [...result.scores].sort((a, b) => b.score - a.score)
    if (categoryFilter === 'all') return scores
    return scores.filter((s) => s.category === categoryFilter)
  }, [result.scores, categoryFilter])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Análisis de Riesgo</DialogTitle>
          <DialogDescription>
            {result.stats.totalAnalyzed} elementos analizados — Score promedio:{' '}
            {result.stats.averageScore.toFixed(2)}
          </DialogDescription>
        </DialogHeader>

        {/* Category filter badges */}
        <div className="flex items-center gap-3 flex-wrap">
          {(['high', 'medium', 'low'] as const).map((cat) => {
            const count = result.stats.byCategory[cat]
            if (!count) return null
            const config = RISK_CATEGORY_CONFIG[cat]
            const isActive = categoryFilter === cat
            return (
              <button
                key={cat}
                className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full transition-colors ${
                  isActive
                    ? `${config.dotClass} text-white`
                    : `${config.colorClass} bg-current/10 hover:bg-current/20`
                }`}
                onClick={() => setCategoryFilter(isActive ? 'all' : cat)}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-white' : config.dotClass}`}
                />
                {count} {config.label}
              </button>
            )
          })}
        </div>

        {/* Scores list */}
        <div className="flex-1 overflow-auto space-y-1 min-h-0">
          {filteredScores.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              Sin elementos con los filtros seleccionados
            </p>
          ) : (
            filteredScores.map((risk) => {
              const config = RISK_CATEGORY_CONFIG[risk.category]
              return (
                <button
                  key={risk.featureId}
                  className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-accent/50 transition-colors border border-transparent hover:border-border"
                  onClick={() => onNavigate?.(risk.featureId)}
                  title={risk.explanation}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${config.dotClass}`} />
                    <span className="text-sm font-medium truncate flex-1">{risk.featureName}</span>
                    <span className={`text-xs font-medium ${config.colorClass}`}>
                      {Math.round(risk.score * 100)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 ml-4">
                    <span className="text-xs text-muted-foreground truncate">
                      {risk.breadcrumb}
                    </span>
                  </div>
                  {/* Breakdown bars */}
                  <div className="flex items-center gap-3 mt-1.5 ml-4">
                    {(Object.keys(DIMENSION_LABELS) as (keyof typeof DIMENSION_LABELS)[]).map(
                      (dim) => (
                        <div key={dim} className="flex items-center gap-1.5 flex-1">
                          <span className="text-[10px] text-muted-foreground w-16 shrink-0">
                            {DIMENSION_LABELS[dim]}
                          </span>
                          <div className="flex-1 h-1 bg-secondary rounded-full">
                            <div
                              className="h-1 rounded-full bg-foreground/40"
                              style={{ width: `${Math.round(risk.breakdown[dim] * 100)}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-muted-foreground tabular-nums w-6 text-right">
                            {Math.round(risk.breakdown[dim] * 100)}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 ml-4 line-clamp-1">
                    {risk.explanation}
                  </p>
                </button>
              )
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-2 pt-2 border-t border-border">
          <Button
            variant="outline"
            size="sm"
            className="text-xs gap-1.5"
            onClick={() => onAnalyze()}
            disabled={isLoading}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Re-analizar
          </Button>
          <span className="text-xs text-muted-foreground/50 ml-auto">
            {result.stats.analysisTimeMs}ms
          </span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
