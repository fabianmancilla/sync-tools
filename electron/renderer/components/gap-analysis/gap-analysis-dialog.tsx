import { useState, useMemo } from 'react'
import { RefreshCw, BrainCircuit, RotateCcw } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog'
import { Button } from '../ui/button'
import { GapIssueCard } from './gap-issue-card'
import {
  GAP_SEVERITY_CONFIG,
  GAP_TYPE_CONFIG,
} from '../../../../shared/constants/gap-analysis.constants'
import type {
  GapAnalysisResult,
  GapIssue,
  GapSeverity,
  GapType,
} from '../../../../shared/types/gap-analysis.types'

interface GapAnalysisDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  result: GapAnalysisResult
  visibleIssues: GapIssue[]
  dismissedCount: number
  isLoading: boolean
  onAnalyze: (skipAI?: boolean) => void
  onDismiss: (issueId: string) => void
  onRestoreDismissed: () => void
  onCreateFeature?: (issue: GapIssue) => void
  onNavigate?: (featureId: string) => void
}

type SeverityFilter = 'all' | GapSeverity
type TypeFilter = 'all' | GapType

export function GapAnalysisDialog({
  open,
  onOpenChange,
  result,
  visibleIssues,
  dismissedCount,
  isLoading,
  onAnalyze,
  onDismiss,
  onRestoreDismissed,
  onCreateFeature,
  onNavigate,
}: GapAnalysisDialogProps) {
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')

  const filteredIssues = useMemo(() => {
    return visibleIssues.filter((i) => {
      if (severityFilter !== 'all' && i.severity !== severityFilter) return false
      if (typeFilter !== 'all' && i.type !== typeFilter) return false
      return true
    })
  }, [visibleIssues, severityFilter, typeFilter])

  // Types present in results (for filter dropdown)
  const presentTypes = useMemo(() => {
    const types = new Set(visibleIssues.map((i) => i.type))
    return [...types]
  }, [visibleIssues])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Análisis de Gaps</DialogTitle>
          <DialogDescription>
            {result.stats.totalIssues} issues detectados en {result.stats.totalFeatures} elementos
            {result.aiEnhanced && ' (mejorado con IA)'}
          </DialogDescription>
        </DialogHeader>

        {/* Stats bar */}
        <div className="flex items-center gap-3 flex-wrap">
          {(['high', 'medium', 'low'] as const).map((sev) => {
            const count = result.stats.bySeverity[sev]
            if (!count) return null
            const config = GAP_SEVERITY_CONFIG[sev]
            const isActive = severityFilter === sev
            return (
              <button
                key={sev}
                className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full transition-colors ${
                  isActive
                    ? `${config.dotClass} text-white`
                    : `${config.colorClass} bg-current/10 hover:bg-current/20`
                }`}
                onClick={() => setSeverityFilter(isActive ? 'all' : sev)}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-white' : config.dotClass}`}
                />
                {count} {config.label}
              </button>
            )
          })}
        </div>

        {/* Type filter */}
        {presentTypes.length > 1 && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-muted-foreground">Tipo:</span>
            <button
              className={`text-xs px-2 py-0.5 rounded ${typeFilter === 'all' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}
              onClick={() => setTypeFilter('all')}
            >
              Todos
            </button>
            {presentTypes.map((type) => {
              const config = GAP_TYPE_CONFIG[type]
              const isActive = typeFilter === type
              return (
                <button
                  key={type}
                  className={`text-xs px-2 py-0.5 rounded ${isActive ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}
                  onClick={() => setTypeFilter(isActive ? 'all' : type)}
                >
                  {config.label}
                </button>
              )
            })}
          </div>
        )}

        {/* Issues list */}
        <div className="flex-1 overflow-auto space-y-2 min-h-0">
          {filteredIssues.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              Sin issues con los filtros seleccionados
            </p>
          ) : (
            filteredIssues.map((issue) => (
              <GapIssueCard
                key={issue.id}
                issue={issue}
                onDismiss={onDismiss}
                onCreateFeature={onCreateFeature}
                onNavigate={(featureId) => {
                  onNavigate?.(featureId)
                  onOpenChange(false)
                }}
              />
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-2 pt-2 border-t border-border">
          <Button
            variant="outline"
            size="sm"
            className="text-xs gap-1.5"
            onClick={() => onAnalyze(true)}
            disabled={isLoading}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Re-analizar
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-xs gap-1.5"
            onClick={() => onAnalyze(false)}
            disabled={isLoading}
          >
            <BrainCircuit className="w-3.5 h-3.5" />
            Analizar con IA
          </Button>
          {dismissedCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs gap-1.5 ml-auto"
              onClick={onRestoreDismissed}
            >
              <RotateCcw className="w-3 h-3" />
              Restaurar {dismissedCount} ignorados
            </Button>
          )}
          <span className="text-xs text-muted-foreground/50 ml-auto">
            {result.stats.analysisTimeMs}ms
          </span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
