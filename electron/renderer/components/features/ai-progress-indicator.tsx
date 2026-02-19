import { Brain, TrendingUp, TrendingDown, Minus, RefreshCw, AlertCircle } from 'lucide-react'
import { Button } from '../ui/button'
import { cn } from '../../lib/utils'

interface AIProgressIndicatorProps {
  manualProgress: number
  aiProgress?: number
  aiConfidence?: number
  aiLastAnalyzed?: string
  isAnalyzing?: boolean
  onAnalyze?: () => void
  compact?: boolean
}

export function AIProgressIndicator({
  manualProgress,
  aiProgress,
  aiConfidence,
  aiLastAnalyzed,
  isAnalyzing,
  onAnalyze,
  compact = false,
}: AIProgressIndicatorProps) {
  const hasAIData = aiProgress !== undefined
  const delta = hasAIData ? aiProgress - manualProgress : 0
  const absDelta = Math.abs(delta)

  // Determinar color y dirección del delta
  const getDeltaColor = () => {
    if (!hasAIData) return 'text-muted-foreground'
    if (absDelta <= 5) return 'text-muted-foreground'
    if (delta > 0) return 'text-status-success'
    return 'text-status-warning'
  }

  const getDeltaIcon = () => {
    if (!hasAIData || absDelta <= 5) return <Minus className="h-3 w-3" />
    if (delta > 0) return <TrendingUp className="h-3 w-3" />
    return <TrendingDown className="h-3 w-3" />
  }

  // Formatear última vez analizado
  const formatLastAnalyzed = () => {
    if (!aiLastAnalyzed) return null
    const date = new Date(aiLastAnalyzed)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / (1000 * 60))
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)

    if (diffMins < 1) return 'hace un momento'
    if (diffMins < 60) return `hace ${diffMins}m`
    if (diffHours < 24) return `hace ${diffHours}h`
    return `hace ${diffDays}d`
  }

  // Versión compacta para listas
  if (compact) {
    return (
      <div className="flex items-center gap-1.5">
        {/* Progress bars */}
        <div className="flex items-center gap-1">
          {/* Manual */}
          <div
            className="w-12 h-1.5 bg-secondary rounded-full overflow-hidden"
            title={`Manual: ${manualProgress}%`}
          >
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${manualProgress}%` }}
            />
          </div>
          {/* AI */}
          {hasAIData && (
            <div
              className="w-12 h-1.5 bg-secondary rounded-full overflow-hidden"
              title={`IA: ${aiProgress}%`}
            >
              <div
                className="h-full bg-violet-500 transition-all"
                style={{ width: `${aiProgress}%` }}
              />
            </div>
          )}
        </div>

        {/* Delta indicator */}
        {hasAIData && absDelta > 5 && (
          <span
            className={cn('flex items-center gap-0.5 text-[10px] font-medium', getDeltaColor())}
          >
            {getDeltaIcon()}
            {delta > 0 ? '+' : ''}
            {delta}%
          </span>
        )}

        {/* Analyze button */}
        {onAnalyze && (
          <Button
            size="icon"
            variant="ghost"
            className="h-5 w-5"
            onClick={(e) => {
              e.stopPropagation()
              onAnalyze()
            }}
            disabled={isAnalyzing}
            title={hasAIData ? 'Re-analizar con IA' : 'Analizar con IA'}
          >
            {isAnalyzing ? (
              <RefreshCw className="h-3 w-3 animate-spin" />
            ) : (
              <Brain className="h-3 w-3 text-violet-500" />
            )}
          </Button>
        )}
      </div>
    )
  }

  // Versión completa para detalles
  return (
    <div className="space-y-2">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-medium">
          <Brain className="h-3.5 w-3.5 text-violet-500" />
          <span>Progreso IA</span>
          {aiConfidence !== undefined && (
            <span className="text-muted-foreground">
              ({Math.round(aiConfidence * 100)}% confianza)
            </span>
          )}
        </div>
        {onAnalyze && (
          <Button
            size="sm"
            variant="ghost"
            className="h-6 text-xs"
            onClick={onAnalyze}
            disabled={isAnalyzing}
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
                Analizando...
              </>
            ) : (
              <>
                <RefreshCw className="h-3 w-3 mr-1" />
                {hasAIData ? 'Re-analizar' : 'Analizar'}
              </>
            )}
          </Button>
        )}
      </div>

      {/* Progress comparison */}
      <div className="space-y-1.5">
        {/* Manual progress */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground w-14">Manual</span>
          <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${manualProgress}%` }}
            />
          </div>
          <span className="text-xs font-medium w-10 text-right">{manualProgress}%</span>
        </div>

        {/* AI progress */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground w-14">IA</span>
          <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
            {hasAIData ? (
              <div
                className="h-full bg-violet-500 transition-all duration-300"
                style={{ width: `${aiProgress}%` }}
              />
            ) : (
              <div className="h-full bg-muted animate-pulse" />
            )}
          </div>
          <span className="text-xs font-medium w-10 text-right">
            {hasAIData ? `${aiProgress}%` : '—'}
          </span>
        </div>
      </div>

      {/* Delta and metadata */}
      {hasAIData && (
        <div className="flex items-center justify-between text-xs">
          <div className={cn('flex items-center gap-1', getDeltaColor())}>
            {getDeltaIcon()}
            <span>
              {absDelta <= 5
                ? 'Progreso consistente'
                : delta > 0
                  ? `IA detecta +${delta}% más avance`
                  : `Diferencia de ${absDelta}% con manual`}
            </span>
          </div>
          {aiLastAnalyzed && <span className="text-muted-foreground">{formatLastAnalyzed()}</span>}
        </div>
      )}

      {/* Warning for stale analysis */}
      {hasAIData &&
        aiLastAnalyzed &&
        (() => {
          const date = new Date(aiLastAnalyzed)
          const now = new Date()
          const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))
          if (diffDays > 7) {
            return (
              <div className="flex items-center gap-1.5 text-xs text-amber-500 mt-1">
                <AlertCircle className="h-3 w-3" />
                <span>Análisis desactualizado ({diffDays} días)</span>
              </div>
            )
          }
          return null
        })()}

      {/* No AI data message */}
      {!hasAIData && !isAnalyzing && (
        <p className="text-xs text-muted-foreground">
          Sin análisis de IA. Haz clic en "Analizar" para obtener una estimación basada en commits.
        </p>
      )}
    </div>
  )
}
