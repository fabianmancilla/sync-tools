import {
  Brain,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  BarChart3,
  GitBranch,
} from 'lucide-react'
import { cn } from '../../../lib/utils'
import type { AnalysisStage } from '@shared/types/classifier.types'

interface AIAnalysisStatusProps {
  stage: AnalysisStage
  aiUsed?: boolean
  aiProvider?: string
  confidence?: number
  className?: string
}

const stageConfig: Record<
  AnalysisStage,
  {
    icon: React.ElementType
    label: string
    progress: number
    color: string
  }
> = {
  idle: {
    icon: FileText,
    label: 'Esperando archivo...',
    progress: 0,
    color: 'text-muted-foreground',
  },
  reading: {
    icon: FileText,
    label: 'Leyendo archivo CSV...',
    progress: 15,
    color: 'text-blue-500',
  },
  parsing: {
    icon: BarChart3,
    label: 'Parseando datos...',
    progress: 30,
    color: 'text-blue-500',
  },
  statistics: {
    icon: BarChart3,
    label: 'Calculando estadísticas...',
    progress: 45,
    color: 'text-blue-500',
  },
  'ai-classification': {
    icon: Brain,
    label: 'Analizando con IA...',
    progress: 65,
    color: 'text-purple-500',
  },
  'hierarchy-detection': {
    icon: GitBranch,
    label: 'Detectando jerarquía...',
    progress: 85,
    color: 'text-purple-500',
  },
  complete: {
    icon: CheckCircle2,
    label: 'Análisis completo',
    progress: 100,
    color: 'text-green-500',
  },
  error: {
    icon: AlertCircle,
    label: 'Error en análisis',
    progress: 0,
    color: 'text-destructive',
  },
}

export function AIAnalysisStatus({
  stage,
  aiUsed,
  aiProvider,
  confidence,
  className,
}: AIAnalysisStatusProps) {
  const config = stageConfig[stage]
  const Icon = config.icon
  const isProcessing = !['idle', 'complete', 'error'].includes(stage)

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-lg border px-4 py-3 transition-colors',
        stage === 'complete' && 'border-green-500/30 bg-green-500/5',
        stage === 'error' && 'border-destructive/30 bg-destructive/5',
        isProcessing && 'border-purple-500/30 bg-purple-500/5',
        stage === 'idle' && 'border-muted bg-muted/30',
        className
      )}
    >
      {/* Icon */}
      <div className={cn('flex-shrink-0', config.color)}>
        {isProcessing ? (
          <div className="relative">
            <Icon className="h-5 w-5" />
            <Loader2 className="absolute -right-1 -bottom-1 h-3 w-3 animate-spin text-purple-500" />
          </div>
        ) : (
          <Icon className="h-5 w-5" />
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={cn('text-sm font-medium', config.color)}>{config.label}</span>
          {stage === 'complete' && aiUsed && aiProvider && (
            <span className="text-xs bg-purple-500/10 text-purple-600 px-1.5 py-0.5 rounded">
              {aiProvider}
            </span>
          )}
          {stage === 'complete' && !aiUsed && (
            <span className="text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded">
              Heurístico
            </span>
          )}
        </div>

        {/* Progress bar */}
        {isProcessing && (
          <div className="mt-2 h-1.5 w-full bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-purple-500 transition-all duration-300"
              style={{ width: `${config.progress}%` }}
            />
          </div>
        )}

        {/* Confidence */}
        {stage === 'complete' && confidence !== undefined && (
          <div className="flex items-center gap-1.5 mt-1">
            <span className="text-xs text-muted-foreground">Confianza:</span>
            <div className="flex-1 max-w-[100px] h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className={cn(
                  'h-full transition-all',
                  confidence >= 0.8 && 'bg-green-500',
                  confidence >= 0.6 && confidence < 0.8 && 'bg-yellow-500',
                  confidence < 0.6 && 'bg-orange-500'
                )}
                style={{ width: `${confidence * 100}%` }}
              />
            </div>
            <span className="text-xs text-muted-foreground">{Math.round(confidence * 100)}%</span>
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * Versión compacta para mostrar en header
 */
export function AIAnalysisStatusCompact({
  stage,
  aiUsed,
  className,
}: Pick<AIAnalysisStatusProps, 'stage' | 'aiUsed' | 'className'>) {
  const config = stageConfig[stage]
  const Icon = config.icon
  const isProcessing = !['idle', 'complete', 'error'].includes(stage)

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {isProcessing ? (
        <Loader2 className={cn('h-4 w-4 animate-spin', config.color)} />
      ) : (
        <Icon className={cn('h-4 w-4', config.color)} />
      )}
      <span className={cn('text-sm', config.color)}>{config.label}</span>
      {stage === 'complete' && (
        <span
          className={cn(
            'text-xs px-1.5 py-0.5 rounded',
            aiUsed ? 'bg-purple-500/10 text-purple-600' : 'bg-muted text-muted-foreground'
          )}
        >
          {aiUsed ? 'IA' : 'Heurístico'}
        </span>
      )}
    </div>
  )
}
