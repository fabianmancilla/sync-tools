import { useState, useMemo } from 'react'
import { RefreshCw, BrainCircuit, List, Network } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog'
import { Button } from '../ui/button'
import { DependencyCard } from './dependency-card'
import { DependencyGraph } from './dependency-graph'
import {
  DEPENDENCY_TYPE_CONFIG,
  DEPENDENCY_STRENGTH_CONFIG,
} from '../../../../shared/constants/dependency-analysis.constants'
import type {
  DependencyAnalysisResult,
  DependencyStrength,
  DependencyType,
} from '../../../../shared/types/dependency-analysis.types'

interface DependencyAnalysisDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  result: DependencyAnalysisResult
  isLoading: boolean
  onAnalyze: (skipAI?: boolean) => void
  onNavigate?: (featureId: string) => void
}

type StrengthFilter = 'all' | DependencyStrength
type TypeFilter = 'all' | DependencyType

export function DependencyAnalysisDialog({
  open,
  onOpenChange,
  result,
  isLoading,
  onAnalyze,
  onNavigate,
}: DependencyAnalysisDialogProps) {
  const [strengthFilter, setStrengthFilter] = useState<StrengthFilter>('all')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [viewMode, setViewMode] = useState<'list' | 'graph'>('list')

  const filteredDeps = useMemo(() => {
    let deps = [...result.dependencies].sort((a, b) => b.score - a.score)
    if (strengthFilter !== 'all') {
      deps = deps.filter((d) => d.strength === strengthFilter)
    }
    if (typeFilter !== 'all') {
      deps = deps.filter((d) => d.type === typeFilter)
    }
    return deps
  }, [result.dependencies, strengthFilter, typeFilter])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Análisis de Dependencias</DialogTitle>
          <DialogDescription>
            {result.stats.totalDependencies} dependencias entre {result.stats.totalFeatures}{' '}
            elementos
            {result.aiEnhanced && ' — enriquecido con IA'}
          </DialogDescription>
        </DialogHeader>

        {/* View mode toggle + filters */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground mr-1">Fuerza:</span>
          {(['strong', 'moderate', 'weak'] as const).map((str) => {
            const count = result.stats.byStrength[str]
            if (!count) return null
            const config = DEPENDENCY_STRENGTH_CONFIG[str]
            const isActive = strengthFilter === str
            return (
              <button
                key={str}
                className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full transition-colors ${
                  isActive
                    ? `${config.dotClass} text-white`
                    : `${config.colorClass} bg-current/10 hover:bg-current/20`
                }`}
                onClick={() => setStrengthFilter(isActive ? 'all' : str)}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-white' : config.dotClass}`}
                />
                {count} {config.label}
              </button>
            )
          })}
        </div>

        {/* Type filter badges + view toggle */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground mr-1">Tipo:</span>
          {(['co_commit', 'co_change', 'semantic'] as const).map((type) => {
            const count = result.stats.byType[type]
            if (!count) return null
            const config = DEPENDENCY_TYPE_CONFIG[type]
            const isActive = typeFilter === type
            return (
              <button
                key={type}
                className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full transition-colors ${
                  isActive
                    ? `${config.dotClass} text-white`
                    : `${config.colorClass} bg-current/10 hover:bg-current/20`
                }`}
                onClick={() => setTypeFilter(isActive ? 'all' : type)}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-white' : config.dotClass}`}
                />
                {count} {config.label}
              </button>
            )
          })}
          <div className="ml-auto flex items-center border border-border rounded-md overflow-hidden">
            <button
              className={`p-1.5 transition-colors ${viewMode === 'list' ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              onClick={() => setViewMode('list')}
              title="Vista lista"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              className={`p-1.5 transition-colors ${viewMode === 'graph' ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              onClick={() => setViewMode('graph')}
              title="Vista grafo"
            >
              <Network className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Dependencies content */}
        <div className="flex-1 overflow-auto min-h-0">
          {viewMode === 'list' ? (
            <div className="space-y-1.5">
              {filteredDeps.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Sin dependencias con los filtros seleccionados
                </p>
              ) : (
                filteredDeps.map((dep) => (
                  <DependencyCard
                    key={`${dep.sourceFeatureId}-${dep.targetFeatureId}`}
                    dependency={dep}
                    showBothNames
                    onNavigate={(featureId) => {
                      onNavigate?.(featureId)
                      onOpenChange(false)
                    }}
                  />
                ))
              )}
            </div>
          ) : (
            <DependencyGraph
              dependencies={filteredDeps}
              onNavigate={(featureId) => {
                onNavigate?.(featureId)
                onOpenChange(false)
              }}
            />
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
          {!result.aiEnhanced && (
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
          )}
          <span className="text-xs text-muted-foreground/50 ml-auto">
            {result.stats.analysisTimeMs}ms
          </span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
