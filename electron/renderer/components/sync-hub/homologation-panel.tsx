import { useState, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import {
  BrainCircuit,
  Link as LinkIcon,
  Plus,
  Merge,
  Ban,
  Check,
  X,
  Loader2,
  AlertTriangle,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Zap,
  Database,
  Calendar,
  Lightbulb,
  Circle,
  Search,
  XCircle,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { Button, Input } from '../ui'
import { useHomologation } from '../../hooks/use-homologation'
import type {
  HomologationSuggestion,
  HomologationAction,
  HomologationStats,
  EnrichmentSource,
  EnrichmentSuggestion,
} from '../../../../shared/types/homologation.types'

interface HomologationPanelProps {
  projectId: string
  isOpen: boolean
  onClose: () => void
  onApplied?: () => void
  className?: string
}

export function HomologationPanel({
  projectId,
  isOpen,
  onClose,
  onApplied,
  className,
}: HomologationPanelProps) {
  const {
    report,
    analyzing,
    loading,
    error,
    analyze,
    apply,
    applyHighConfidence,
    dismiss,
    clearError,
  } = useHomologation(projectId)

  const [expandedSuggestion, setExpandedSuggestion] = useState<string | null>(null)
  const [applyingId, setApplyingId] = useState<string | null>(null)

  // Filter states
  const [searchTerm, setSearchTerm] = useState('')
  const [actionFilter, setActionFilter] = useState<HomologationAction | 'all'>('all')
  const [confidenceFilter, setConfidenceFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all')

  // Analizar al abrir el panel
  useEffect(() => {
    if (isOpen && projectId && !report) {
      analyze()
    }
  }, [isOpen, projectId, report, analyze])

  // Filter suggestions
  const filteredSuggestions =
    report?.suggestions.filter((s) => {
      // Search filter
      if (searchTerm) {
        const term = searchTerm.toLowerCase()
        const matchesName = s.localFeatureName.toLowerCase().includes(term)
        const matchesMondayName = s.mondayItemName?.toLowerCase().includes(term)
        if (!matchesName && !matchesMondayName) return false
      }

      // Action filter
      if (actionFilter !== 'all' && s.action !== actionFilter) return false

      // Confidence filter
      if (confidenceFilter !== 'all') {
        if (confidenceFilter === 'high' && s.confidence < 0.8) return false
        if (confidenceFilter === 'medium' && (s.confidence < 0.6 || s.confidence >= 0.8))
          return false
        if (confidenceFilter === 'low' && s.confidence >= 0.6) return false
      }

      return true
    }) ?? []

  const hasActiveFilters = searchTerm || actionFilter !== 'all' || confidenceFilter !== 'all'

  const clearFilters = () => {
    setSearchTerm('')
    setActionFilter('all')
    setConfidenceFilter('all')
  }

  const handleApply = useCallback(
    async (suggestion: HomologationSuggestion) => {
      setApplyingId(suggestion.id)
      const result = await apply(suggestion.id)
      setApplyingId(null)

      if (result?.success) {
        toast.success(`${getActionLabel(suggestion.action)} aplicado`, {
          description: suggestion.localFeatureName,
        })
        onApplied?.()
      } else {
        toast.error('Error al aplicar sugerencia')
      }
    },
    [apply, onApplied]
  )

  const handleApplyAll = useCallback(async () => {
    const result = await applyHighConfidence()
    if (result) {
      if (result.successful > 0) {
        toast.success(`${result.successful} sugerencias aplicadas`, {
          description: result.failed > 0 ? `${result.failed} fallaron` : undefined,
        })
        onApplied?.()
      } else if (result.failed > 0) {
        toast.error(`${result.failed} sugerencias fallaron`)
      }
    }
  }, [applyHighConfidence, onApplied])

  const handleDismiss = useCallback(
    (suggestion: HomologationSuggestion) => {
      dismiss(suggestion.id)
      toast.info('Sugerencia ignorada', {
        description: suggestion.localFeatureName,
      })
    },
    [dismiss]
  )

  if (!isOpen) return null

  const highConfidenceCount =
    report?.suggestions.filter((s) => s.confidence >= 0.7 && s.action !== 'ignore').length || 0

  return (
    <div
      className={cn(
        'fixed inset-y-0 right-0 w-[480px] bg-background border-l border-border shadow-lg z-50',
        'flex flex-col',
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <BrainCircuit className="w-5 h-5 text-primary" />
          <h2 className="font-semibold">Homologación Inteligente</h2>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      {/* Stats Bar */}
      {report && <StatsBar stats={report.stats} suggestions={report.suggestions} />}

      {/* Actions Bar */}
      <div className="border-b border-border bg-muted/30">
        <div className="flex items-center justify-between px-4 py-2">
          <Button variant="outline" size="sm" onClick={() => analyze()} disabled={analyzing}>
            <RefreshCw className={cn('w-4 h-4', analyzing && 'animate-spin')} />
            Re-analizar
          </Button>

          {highConfidenceCount > 0 && (
            <Button variant="default" size="sm" onClick={handleApplyAll} disabled={loading}>
              <Zap className="w-4 h-4" />
              Aplicar {highConfidenceCount} sugerencias
            </Button>
          )}
        </div>

        {/* Bulk Actions Row */}
        {report && report.suggestions.length > 3 && (
          <BulkActionsRow
            suggestions={report.suggestions}
            onBulkApply={bulkApply}
            onDismissMany={(ids) => ids.forEach((id) => dismiss(id))}
            loading={loading}
          />
        )}
      </div>

      {/* Filters Bar */}
      {report && report.suggestions.length > 0 && (
        <div className="px-4 py-3 border-b border-border space-y-3">
          {/* Search input */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nombre..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-8"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <XCircle className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Filter buttons */}
          <div className="flex flex-wrap gap-2">
            {/* Action filter */}
            <div className="flex items-center gap-1">
              <span className="text-xs text-muted-foreground mr-1">Acción:</span>
              {(['all', 'link', 'create', 'merge', 'ignore'] as const).map((action) => (
                <button
                  key={action}
                  onClick={() => setActionFilter(action)}
                  className={cn(
                    'px-2 py-1 text-xs rounded-md transition-colors',
                    actionFilter === action
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted hover:bg-muted/80 text-muted-foreground'
                  )}
                >
                  {action === 'all'
                    ? 'Todas'
                    : action === 'link'
                      ? 'Link'
                      : action === 'create'
                        ? 'Crear'
                        : action === 'merge'
                          ? 'Merge'
                          : 'Ignorar'}
                </button>
              ))}
            </div>

            {/* Confidence filter */}
            <div className="flex items-center gap-1">
              <span className="text-xs text-muted-foreground mr-1">Confianza:</span>
              {(['all', 'high', 'medium', 'low'] as const).map((level) => (
                <button
                  key={level}
                  onClick={() => setConfidenceFilter(level)}
                  className={cn(
                    'px-2 py-1 text-xs rounded-md transition-colors',
                    confidenceFilter === level
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted hover:bg-muted/80 text-muted-foreground'
                  )}
                >
                  {level === 'all'
                    ? 'Todas'
                    : level === 'high'
                      ? 'Alta'
                      : level === 'medium'
                        ? 'Media'
                        : 'Baja'}
                </button>
              ))}
            </div>

            {/* Clear filters */}
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="px-2 py-1 text-xs rounded-md text-destructive hover:bg-destructive/10 transition-colors"
              >
                Limpiar filtros
              </button>
            )}
          </div>

          {/* Filter results count */}
          {hasActiveFilters && (
            <p className="text-xs text-muted-foreground">
              Mostrando {filteredSuggestions.length} de {report.suggestions.length} sugerencias
            </p>
          )}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {error && (
          <div className="m-4 p-3 bg-destructive/10 border border-destructive/30 rounded-lg flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-destructive mt-0.5" />
            <div className="flex-1">
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="link" size="sm" className="p-0 h-auto text-xs" onClick={clearError}>
                Cerrar
              </Button>
            </div>
          </div>
        )}

        {analyzing && (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground mb-4" />
            <p className="text-sm text-muted-foreground">Analizando con IA...</p>
            <p className="text-xs text-muted-foreground">Esto puede tomar unos segundos</p>
          </div>
        )}

        {!analyzing && report && report.suggestions.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <Check className="w-12 h-12 mb-4 text-green-500" />
            <p className="font-medium">Todo sincronizado</p>
            <p className="text-sm">No hay sugerencias de homologación pendientes</p>
          </div>
        )}

        {!analyzing &&
          report &&
          report.suggestions.length > 0 &&
          filteredSuggestions.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Search className="w-12 h-12 mb-4 opacity-30" />
              <p className="font-medium">Sin resultados</p>
              <p className="text-sm">No hay sugerencias que coincidan con los filtros</p>
              <Button variant="link" size="sm" onClick={clearFilters} className="mt-2">
                Limpiar filtros
              </Button>
            </div>
          )}

        {!analyzing && report && filteredSuggestions.length > 0 && (
          <div className="divide-y divide-border">
            {filteredSuggestions.map((suggestion) => (
              <SuggestionCard
                key={suggestion.id}
                suggestion={suggestion}
                isExpanded={expandedSuggestion === suggestion.id}
                isApplying={applyingId === suggestion.id}
                onToggleExpand={() =>
                  setExpandedSuggestion(expandedSuggestion === suggestion.id ? null : suggestion.id)
                }
                onApply={() => handleApply(suggestion)}
                onDismiss={() => handleDismiss(suggestion)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      {report && (
        <div className="px-4 py-2 border-t border-border bg-muted/30 text-xs text-muted-foreground">
          Analizado: {new Date(report.analyzedAt).toLocaleString()}
          {report.modelUsed && ` • ${report.modelUsed}`}
          {report.analysisTime && ` • ${(report.analysisTime / 1000).toFixed(1)}s`}
        </div>
      )}
    </div>
  )
}

interface StatsBarProps {
  stats: HomologationStats
  suggestions?: HomologationSuggestion[]
}

function StatsBar({ stats, suggestions = [] }: StatsBarProps) {
  // Calcular distribución de confianza
  const highConfidence = suggestions.filter((s) => s.confidence >= 0.8).length
  const mediumConfidence = suggestions.filter(
    (s) => s.confidence >= 0.6 && s.confidence < 0.8
  ).length
  const lowConfidence = suggestions.filter((s) => s.confidence < 0.6).length

  return (
    <div className="border-b border-border bg-muted/20">
      {/* Main stats row */}
      <div className="grid grid-cols-5 gap-2 px-4 py-3">
        <StatItem label="Sin vincular" value={stats.unlinkedFeatures} color="text-orange-500" />
        <StatItem
          label="Links"
          value={stats.suggestedLinks}
          icon={<LinkIcon className="w-3 h-3" />}
          color="text-blue-500"
        />
        <StatItem
          label="Crear"
          value={stats.suggestedCreations}
          icon={<Plus className="w-3 h-3" />}
          color="text-green-500"
        />
        <StatItem
          label="Merge"
          value={stats.suggestedMerges}
          icon={<Merge className="w-3 h-3" />}
          color="text-purple-500"
        />
        <StatItem
          label="Ignorar"
          value={stats.suggestedIgnores}
          icon={<Ban className="w-3 h-3" />}
          color="text-muted-foreground"
        />
      </div>

      {/* Confidence distribution row */}
      {suggestions.length > 0 && (
        <div className="flex items-center justify-center gap-4 px-4 py-2 border-t border-border/50 bg-muted/10 text-xs">
          <span className="text-muted-foreground">Confianza:</span>
          <span className="flex items-center gap-1 text-green-600 dark:text-green-400">
            <Circle className="w-2 h-2 fill-current" />
            {highConfidence} Alta
          </span>
          <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
            <Circle className="w-2 h-2 fill-current" />
            {mediumConfidence} Media
          </span>
          <span className="flex items-center gap-1 text-red-600 dark:text-red-400">
            <Circle className="w-2 h-2 fill-current" />
            {lowConfidence} Baja
          </span>
          <span className="text-muted-foreground ml-2">
            ({Math.round(stats.averageConfidence * 100)}% prom.)
          </span>
        </div>
      )}
    </div>
  )
}

interface StatItemProps {
  label: string
  value: string | number
  icon?: React.ReactNode
  color?: string
}

function StatItem({ label, value, icon, color }: StatItemProps) {
  return (
    <div className="text-center">
      <div className={cn('text-lg font-semibold flex items-center justify-center gap-1', color)}>
        {icon}
        {value}
      </div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  )
}

interface SuggestionCardProps {
  suggestion: HomologationSuggestion
  isExpanded: boolean
  isApplying: boolean
  onToggleExpand: () => void
  onApply: () => void
  onDismiss: () => void
}

function SuggestionCard({
  suggestion,
  isExpanded,
  isApplying,
  onToggleExpand,
  onApply,
  onDismiss,
}: SuggestionCardProps) {
  const ActionIcon = getActionIcon(suggestion.action)
  const confidenceColor = getConfidenceColor(suggestion.confidence)

  return (
    <div className="p-3">
      {/* Header */}
      <div className="flex items-start gap-3 cursor-pointer" onClick={onToggleExpand}>
        {isExpanded ? (
          <ChevronDown className="w-4 h-4 mt-1 text-muted-foreground" />
        ) : (
          <ChevronRight className="w-4 h-4 mt-1 text-muted-foreground" />
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <ActionIcon className={cn('w-4 h-4', getActionColor(suggestion.action))} />
            <span className="font-medium truncate">{suggestion.localFeatureName}</span>
          </div>

          {/* Progress bar */}
          {suggestion.localFeatureProgress > 0 && (
            <div className="flex items-center gap-2 mt-1">
              <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden max-w-[120px]">
                <div
                  className="h-full bg-primary rounded-full transition-all"
                  style={{ width: `${Math.min(suggestion.localFeatureProgress, 100)}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground">
                {Math.round(suggestion.localFeatureProgress)}%
              </span>
            </div>
          )}

          {suggestion.mondayItemName && suggestion.action === 'link' && (
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-sm text-muted-foreground">→ {suggestion.mondayItemName}</span>
              {suggestion.mondayItemStatus && (
                <span
                  className={cn(
                    'px-1.5 py-0.5 rounded text-xs font-medium',
                    getMondayStatusColor(suggestion.mondayItemStatus)
                  )}
                >
                  {suggestion.mondayItemStatus}
                </span>
              )}
            </div>
          )}

          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{suggestion.reason}</p>
        </div>

        {/* Confidence badge */}
        <div className={cn('px-2 py-0.5 rounded text-xs font-medium', confidenceColor)}>
          {Math.round(suggestion.confidence * 100)}%
        </div>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="mt-3 ml-7 space-y-3">
          {/* Keywords */}
          {suggestion.localFeatureKeywords.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Keywords:</p>
              <div className="flex flex-wrap gap-1">
                {suggestion.localFeatureKeywords.map((kw, i) => (
                  <span key={i} className="px-2 py-0.5 bg-muted rounded text-xs">
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Merge targets */}
          {suggestion.mergeTargets && suggestion.mergeTargets.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Items a fusionar:</p>
              <ul className="text-sm space-y-1">
                {suggestion.mergeTargets.map((target) => (
                  <li key={target.mondayItemId} className="text-muted-foreground">
                    • {target.mondayItemName}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Enrichment suggestions */}
          {suggestion.enrichmentSuggestions.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Enriquecimiento:</p>
              <ul className="text-sm space-y-1.5">
                {suggestion.enrichmentSuggestions.map((e, i) => (
                  <EnrichmentItem key={i} enrichment={e} />
                ))}
              </ul>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-2 pt-2">
            <Button
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                onApply()
              }}
              disabled={isApplying || suggestion.action === 'merge'}
            >
              {isApplying ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              {getActionLabel(suggestion.action)}
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                onDismiss()
              }}
            >
              <X className="w-4 h-4" />
              Ignorar
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function getActionIcon(action: HomologationAction) {
  switch (action) {
    case 'link':
      return LinkIcon
    case 'create':
      return Plus
    case 'merge':
      return Merge
    case 'ignore':
      return Ban
    default:
      return Ban
  }
}

function getActionColor(action: HomologationAction): string {
  switch (action) {
    case 'link':
      return 'text-blue-500'
    case 'create':
      return 'text-green-500'
    case 'merge':
      return 'text-purple-500'
    case 'ignore':
      return 'text-muted-foreground'
    default:
      return 'text-muted-foreground'
  }
}

function getActionLabel(action: HomologationAction): string {
  switch (action) {
    case 'link':
      return 'Vincular'
    case 'create':
      return 'Crear en Monday'
    case 'merge':
      return 'Fusionar (manual)'
    case 'ignore':
      return 'Marcar ignorado'
    default:
      return 'Aplicar'
  }
}

function getConfidenceColor(confidence: number): string {
  if (confidence >= 0.8) return 'bg-green-500/20 text-green-700 dark:text-green-400'
  if (confidence >= 0.6) return 'bg-amber-500/20 text-amber-700 dark:text-amber-400'
  return 'bg-red-500/20 text-red-700 dark:text-red-400'
}

function getMondayStatusColor(status: string): string {
  const lowerStatus = status.toLowerCase()
  if (lowerStatus === 'done' || lowerStatus === 'complete' || lowerStatus === 'completado') {
    return 'bg-green-500/20 text-green-700 dark:text-green-400'
  }
  if (
    lowerStatus === 'working on it' ||
    lowerStatus === 'in progress' ||
    lowerStatus === 'en progreso'
  ) {
    return 'bg-blue-500/20 text-blue-700 dark:text-blue-400'
  }
  if (lowerStatus === 'stuck' || lowerStatus === 'blocked' || lowerStatus === 'bloqueado') {
    return 'bg-red-500/20 text-red-700 dark:text-red-400'
  }
  return 'bg-muted text-muted-foreground'
}

function getSourceIcon(source: EnrichmentSource) {
  switch (source) {
    case 'local':
      return Database
    case 'monday':
      return Calendar
    case 'inferred':
      return Lightbulb
    default:
      return Circle
  }
}

function getSourceColor(source: EnrichmentSource): string {
  switch (source) {
    case 'local':
      return 'text-blue-500'
    case 'monday':
      return 'text-purple-500'
    case 'inferred':
      return 'text-amber-500'
    default:
      return 'text-muted-foreground'
  }
}

interface EnrichmentItemProps {
  enrichment: EnrichmentSuggestion
}

function EnrichmentItem({ enrichment }: EnrichmentItemProps) {
  const SourceIcon = getSourceIcon(enrichment.source)

  return (
    <li className="flex items-start gap-2 text-muted-foreground">
      <div className="flex items-center gap-1 mt-0.5">
        <SourceIcon className={cn('w-3 h-3', getSourceColor(enrichment.source))} />
      </div>
      <div className="flex-1 min-w-0">
        <span className="font-medium text-foreground">{enrichment.field}:</span>{' '}
        {enrichment.currentValue && (
          <span className="line-through text-muted-foreground/60">{enrichment.currentValue}</span>
        )}
        {enrichment.currentValue && ' → '}
        <span className="text-foreground">{enrichment.suggestedValue}</span>
        {enrichment.confidence < 1 && (
          <span className="ml-1 text-xs opacity-60">
            ({Math.round(enrichment.confidence * 100)}%)
          </span>
        )}
      </div>
    </li>
  )
}

interface BulkActionsRowProps {
  suggestions: HomologationSuggestion[]
  onBulkApply: (ids: string[], filterActions?: HomologationAction[]) => Promise<unknown>
  onDismissMany: (ids: string[]) => void
  loading: boolean
}

function BulkActionsRow({ suggestions, onBulkApply, onDismissMany, loading }: BulkActionsRowProps) {
  const linkCount = suggestions.filter((s) => s.action === 'link').length
  const createCount = suggestions.filter((s) => s.action === 'create').length
  const mergeCount = suggestions.filter((s) => s.action === 'merge').length
  const lowConfidenceIds = suggestions.filter((s) => s.confidence < 0.6).map((s) => s.id)

  const handleApplyLinks = async () => {
    const ids = suggestions.filter((s) => s.action === 'link').map((s) => s.id)
    const result = await onBulkApply(ids, ['link'])
    if (result) {
      toast.success(`${linkCount} links aplicados`)
    }
  }

  const handleApplyCreates = async () => {
    const ids = suggestions.filter((s) => s.action === 'create').map((s) => s.id)
    const result = await onBulkApply(ids, ['create'])
    if (result) {
      toast.success(`${createCount} items creados en Monday`)
    }
  }

  const handleDismissMerges = () => {
    const ids = suggestions.filter((s) => s.action === 'merge').map((s) => s.id)
    onDismissMany(ids)
    toast.info(`${mergeCount} merges ignorados`)
  }

  const handleDismissLowConfidence = () => {
    onDismissMany(lowConfidenceIds)
    toast.info(`${lowConfidenceIds.length} sugerencias de baja confianza ignoradas`)
  }

  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-2 border-t border-border/50">
      <span className="text-xs text-muted-foreground">Acciones:</span>

      {linkCount > 0 && (
        <Button
          variant="outline"
          size="sm"
          onClick={handleApplyLinks}
          disabled={loading}
          className="h-7 text-xs"
        >
          <LinkIcon className="w-3 h-3 text-blue-500" />
          Links ({linkCount})
        </Button>
      )}

      {createCount > 0 && (
        <Button
          variant="outline"
          size="sm"
          onClick={handleApplyCreates}
          disabled={loading}
          className="h-7 text-xs"
        >
          <Plus className="w-3 h-3 text-green-500" />
          Creates ({createCount})
        </Button>
      )}

      {mergeCount > 0 && (
        <Button
          variant="outline"
          size="sm"
          onClick={handleDismissMerges}
          disabled={loading}
          className="h-7 text-xs text-muted-foreground"
        >
          <X className="w-3 h-3" />
          Ignorar merges ({mergeCount})
        </Button>
      )}

      {lowConfidenceIds.length > 0 && (
        <Button
          variant="outline"
          size="sm"
          onClick={handleDismissLowConfidence}
          disabled={loading}
          className="h-7 text-xs text-muted-foreground"
        >
          <X className="w-3 h-3" />
          Ignorar baja conf. ({lowConfidenceIds.length})
        </Button>
      )}
    </div>
  )
}
