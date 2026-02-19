import { Fragment } from 'react'
import { Check, Pause, GitBranch } from 'lucide-react'
import { cn } from '../../lib/utils'
import { getHierarchyLevel } from '../../../../shared/constants/hierarchy.constants'
import type { FeatureStatus } from '../../../../shared/types/feature.types'

const STEPPER_STEPS = [
  {
    status: 'pending' as const,
    label: 'Pendiente',
    colorDot: 'bg-status-warning',
    colorRing: 'ring-status-warning',
    colorBg: 'bg-status-warning/20',
    colorText: 'text-status-warning',
    colorLine: 'bg-status-warning',
  },
  {
    status: 'active' as const,
    label: 'Activa',
    colorDot: 'bg-primary',
    colorRing: 'ring-primary',
    colorBg: 'bg-primary/20',
    colorText: 'text-primary',
    colorLine: 'bg-primary',
  },
  {
    status: 'completed' as const,
    label: 'Completada',
    colorDot: 'bg-status-success',
    colorRing: 'ring-status-success',
    colorBg: 'bg-status-success/20',
    colorText: 'text-status-success',
    colorLine: 'bg-status-success',
  },
]

function getStepIndex(status: FeatureStatus): number {
  return STEPPER_STEPS.findIndex((s) => s.status === status)
}

interface StatusStepperProps {
  status: FeatureStatus
  onStatusChange: (status: FeatureStatus) => void
  hierarchyDepth?: number
  showHierarchyBadge?: boolean
}

export function StatusStepper({
  status,
  onStatusChange,
  hierarchyDepth,
  showHierarchyBadge,
}: StatusStepperProps) {
  const isPaused = status === 'paused'
  const currentIndex = isPaused ? -1 : getStepIndex(status)

  const handlePauseToggle = () => {
    onStatusChange(isPaused ? 'active' : 'paused')
  }

  const handleStepClick = (stepStatus: FeatureStatus) => {
    if (stepStatus !== status) {
      onStatusChange(stepStatus)
    }
  }

  const handleStepKeyDown = (e: React.KeyboardEvent, index: number) => {
    let targetIndex = -1
    if (e.key === 'ArrowRight') targetIndex = Math.min(index + 1, STEPPER_STEPS.length - 1)
    if (e.key === 'ArrowLeft') targetIndex = Math.max(index - 1, 0)
    if (targetIndex >= 0 && targetIndex !== index) {
      e.preventDefault()
      const buttons = (
        e.currentTarget.closest('[role="radiogroup"]') as HTMLElement
      )?.querySelectorAll<HTMLElement>('[role="radio"]')
      buttons?.[targetIndex]?.focus()
    }
  }

  return (
    <div className="flex flex-col gap-1.5" role="group" aria-label="Estado del elemento">
      {/* Progress track */}
      <div
        className={cn('flex items-center', isPaused && 'opacity-40')}
        role="radiogroup"
        aria-label="Progreso"
      >
        {STEPPER_STEPS.map((step, index) => {
          const isCompleted = index < currentIndex
          const isCurrent = index === currentIndex
          const isFuture = index > currentIndex || isPaused

          return (
            <Fragment key={step.status}>
              <button
                role="radio"
                aria-checked={isCurrent}
                aria-label={`${step.label}${isCurrent ? ' (actual)' : ''}`}
                tabIndex={isCurrent || (isPaused && index === 0) ? 0 : -1}
                className="flex flex-col items-center gap-0.5 group/step cursor-pointer"
                onClick={() => handleStepClick(step.status)}
                onKeyDown={(e) => handleStepKeyDown(e, index)}
              >
                <span
                  className={cn(
                    'w-5 h-5 rounded-full flex items-center justify-center transition-all',
                    isCompleted && `${step.colorDot} text-white`,
                    isCurrent && `ring-2 ${step.colorRing} ${step.colorBg}`,
                    isFuture && 'border-2 border-muted-foreground/30',
                    !isPaused && 'group-hover/step:scale-110'
                  )}
                >
                  {isCompleted && <Check className="w-3 h-3" strokeWidth={3} />}
                  {isCurrent && <span className={cn('w-2 h-2 rounded-full', step.colorDot)} />}
                </span>
                <span
                  className={cn(
                    'text-[11px] leading-tight transition-colors',
                    isCurrent && `${step.colorText} font-medium`,
                    isCompleted && 'text-muted-foreground',
                    isFuture && 'text-muted-foreground/50'
                  )}
                >
                  {step.label}
                </span>
              </button>

              {index < STEPPER_STEPS.length - 1 && (
                <div
                  className={cn(
                    'flex-1 h-0.5 mx-1.5 rounded-full transition-colors -mt-3.5',
                    index < currentIndex ? step.colorLine : 'bg-muted-foreground/20'
                  )}
                />
              )}
            </Fragment>
          )
        })}
      </div>

      {/* Pause toggle + hierarchy badge */}
      <div className="flex items-center justify-between">
        <button
          className={cn(
            'flex items-center gap-1 px-1.5 py-0.5 text-[11px] rounded-md transition-colors',
            isPaused
              ? 'bg-muted text-muted-foreground font-medium ring-1 ring-muted-foreground/20'
              : 'text-muted-foreground/60 hover:text-muted-foreground hover:bg-muted/50'
          )}
          onClick={handlePauseToggle}
          aria-pressed={isPaused}
          aria-label={isPaused ? 'Reanudar elemento' : 'Pausar elemento'}
        >
          <Pause className="w-3 h-3" />
          {isPaused ? 'Pausada' : 'Pausar'}
        </button>

        {showHierarchyBadge && hierarchyDepth !== undefined && (
          <span className="flex items-center gap-1 text-xs text-primary">
            <GitBranch className="h-3 w-3" aria-hidden="true" />
            {getHierarchyLevel(hierarchyDepth).displayName.toLowerCase()}
          </span>
        )}
      </div>
    </div>
  )
}
