import { useMemo } from 'react'
import {
  Search,
  FileCode,
  Brain,
  Rocket,
  Check,
  Loader2,
  Play,
  XCircle,
  AlertTriangle,
} from 'lucide-react'
import { cn } from '../../../lib/utils'
import { useProjectContext } from '../../../hooks/use-project-context'
import { usePipeline } from '../../../hooks/use-pipeline'
import { Button } from '../../../components/ui'
import type { PipelineStage } from '../../../../../shared/types'

type StageStatus = 'pending' | 'running' | 'done' | 'error'

interface Stage {
  id: PipelineStage
  name: string
  icon: React.ElementType
  status: StageStatus
  description: string
}

const STAGE_CONFIG: Omit<Stage, 'status'>[] = [
  {
    id: 'detector',
    name: 'Detector',
    icon: Search,
    description: 'Detecta cambios en el repositorio desde el último checkpoint',
  },
  {
    id: 'interpreter',
    name: 'Intérprete',
    icon: FileCode,
    description: 'Mapea commits a features y calcula progreso',
  },
  {
    id: 'decider',
    name: 'Decisor',
    icon: Brain,
    description: 'Decide si sincronizar y genera plan de acciones',
  },
  {
    id: 'synchronizer',
    name: 'Sincronizador',
    icon: Rocket,
    description: 'Ejecuta acciones contra Monday.com',
  },
]

const STAGE_ORDER: PipelineStage[] = ['detector', 'interpreter', 'decider', 'synchronizer']

export function SyncPage() {
  const { project, projectId } = useProjectContext()
  const { state, report, error, isRunning, run, cancel } = usePipeline(projectId || undefined)

  const stages = useMemo((): Stage[] => {
    const currentStageIndex =
      state.stage === 'idle' || state.stage === 'done' || state.stage === 'error'
        ? -1
        : STAGE_ORDER.indexOf(state.stage as PipelineStage)

    return STAGE_CONFIG.map((config, index) => {
      let status: StageStatus = 'pending'

      if (state.stage === 'error' && index <= currentStageIndex) {
        status = index === currentStageIndex ? 'error' : 'done'
      } else if (state.stage === 'done') {
        status = 'done'
      } else if (index < currentStageIndex) {
        status = 'done'
      } else if (index === currentStageIndex) {
        status = 'running'
      }

      return { ...config, status }
    })
  }, [state.stage])

  const handleRun = async (dryRun: boolean) => {
    if (projectId) {
      await run(projectId, dryRun)
    }
  }

  const handleCancel = async () => {
    await cancel(projectId || undefined)
  }

  if (!project || !projectId) {
    return null
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Sincronización</h1>
          <p className="text-muted-foreground">Ejecuta el proceso de sincronización Git → Monday</p>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 mt-0.5 flex-shrink-0" />
          <div>
            <div className="font-medium">Error en el pipeline</div>
            <div className="text-sm opacity-90">{error}</div>
          </div>
        </div>
      )}

      {/* Pipeline Visualization */}
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold">Estado del Pipeline</h2>
          {isRunning && (
            <span className="text-sm text-muted-foreground">
              Progreso: {Math.round(state.progress * 100)}%
            </span>
          )}
        </div>
        <div className="flex items-center justify-between">
          {stages.map((stage, index) => (
            <div key={stage.id} className="flex items-center">
              <StageNode stage={stage} />
              {index < stages.length - 1 && (
                <div
                  className={cn(
                    'w-20 h-0.5 mx-2 transition-colors',
                    stage.status === 'done'
                      ? 'bg-green-500'
                      : stage.status === 'error'
                        ? 'bg-destructive'
                        : 'bg-border'
                  )}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Stage Details */}
      <div className="grid grid-cols-2 gap-4">
        {stages.map((stage) => (
          <div
            key={stage.id}
            className={cn(
              'bg-card border rounded-lg p-4 transition-colors',
              stage.status === 'running'
                ? 'border-primary'
                : stage.status === 'error'
                  ? 'border-destructive'
                  : 'border-border'
            )}
          >
            <div className="flex items-center gap-3 mb-2">
              <stage.icon className="w-5 h-5 text-muted-foreground" />
              <h3 className="font-medium text-foreground">{stage.name}</h3>
              <StatusBadge status={stage.status} />
            </div>
            <p className="text-sm text-muted-foreground">{stage.description}</p>
            {stage.status === 'running' && state.message && (
              <p className="text-xs text-primary mt-2">{state.message}</p>
            )}
          </div>
        ))}
      </div>

      {/* Report Summary */}
      {report && (
        <div className="bg-card border border-border rounded-lg p-6">
          <h2 className="font-semibold mb-4">Resultado</h2>
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div>
              <div className="text-muted-foreground">Commits detectados</div>
              <div className="text-2xl font-bold text-foreground">
                {report.detector?.commitsAnalyzed || 0}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Elementos actualizados</div>
              <div className="text-2xl font-bold text-foreground">
                {report.interpreter?.featuresUpdated || 0}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Acciones</div>
              <div className="text-2xl font-bold text-foreground">
                {report.decider?.actionsGenerated || 0}
              </div>
            </div>
          </div>
          {report.decider?.actions && report.decider.actions.length > 0 && (
            <div className="mt-4 pt-4 border-t border-border">
              <h3 className="text-sm font-medium mb-2">Acciones pendientes</h3>
              <div className="space-y-2">
                {report.decider.actions.slice(0, 5).map((action, i) => (
                  <div key={i} className="text-sm text-muted-foreground flex items-center gap-2">
                    <span
                      className={cn(
                        'px-1.5 py-0.5 text-xs rounded',
                        action.type === 'create' && 'bg-green-500/20 text-green-400',
                        action.type === 'update' && 'bg-blue-500/20 text-blue-400',
                        action.type === 'delete' && 'bg-red-500/20 text-red-400'
                      )}
                    >
                      {action.type}
                    </span>
                    <span>{action.featureId}</span>
                  </div>
                ))}
                {report.decider.actions.length > 5 && (
                  <div className="text-xs text-muted-foreground">
                    +{report.decider.actions.length - 5} más
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        {isRunning ? (
          <Button variant="destructive" onClick={handleCancel}>
            <XCircle className="w-4 h-4" />
            Cancelar
          </Button>
        ) : (
          <>
            <Button onClick={() => handleRun(false)} disabled={project.status !== 'active'}>
              <Play className="w-4 h-4" />
              Ejecutar Pipeline
            </Button>
            <Button variant="secondary" onClick={() => handleRun(true)}>
              <Search className="w-4 h-4" />
              Dry Run
            </Button>
          </>
        )}
      </div>

      {project.status !== 'active' && !isRunning && (
        <p className="text-sm text-muted-foreground">
          El proyecto debe estar activo para ejecutar el pipeline completo. Usa Dry Run para
          previsualizar.
        </p>
      )}
    </div>
  )
}

function StageNode({ stage }: { stage: Stage }) {
  const statusStyles = {
    pending: 'bg-muted text-muted-foreground',
    running: 'bg-primary text-primary-foreground',
    done: 'bg-green-500 text-white',
    error: 'bg-destructive text-destructive-foreground',
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className={cn(
          'w-12 h-12 rounded-full flex items-center justify-center transition-colors',
          statusStyles[stage.status],
          stage.status === 'running' && 'animate-pulse'
        )}
      >
        {stage.status === 'running' ? (
          <Loader2 className="w-6 h-6 animate-spin" />
        ) : stage.status === 'done' ? (
          <Check className="w-6 h-6" />
        ) : stage.status === 'error' ? (
          <XCircle className="w-6 h-6" />
        ) : (
          <stage.icon className="w-6 h-6" />
        )}
      </div>
      <span className="text-xs text-muted-foreground">{stage.name}</span>
    </div>
  )
}

function StatusBadge({ status }: { status: StageStatus }) {
  const styles = {
    pending: 'bg-muted text-muted-foreground',
    running: 'bg-primary/20 text-primary',
    done: 'bg-green-500/20 text-green-400',
    error: 'bg-destructive/20 text-destructive',
  }

  const labels = {
    pending: 'Pendiente',
    running: 'Ejecutando',
    done: 'Completado',
    error: 'Error',
  }

  return (
    <span className={cn('px-2 py-0.5 text-xs rounded-full', styles[status])}>{labels[status]}</span>
  )
}
