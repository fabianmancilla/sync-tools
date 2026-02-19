import { Check, ChevronDown, ChevronUp, Circle, ListChecks, PartyPopper, X } from 'lucide-react'
import { Button } from '../ui'
import { useChecklistStore } from '../../store/checklist.store'
import {
  CHECKLIST_STEP_CONFIGS,
  TOTAL_CHECKLIST_STEPS,
} from '../../../../shared/constants/checklist.constants'
import { ConfettiCelebration } from './confetti-celebration'

export function OnboardingChecklist() {
  const {
    completedSteps,
    dismissed,
    collapsed,
    isLoaded,
    showCelebration,
    completedCount,
    isAllComplete,
    toggleCollapsed,
    dismiss,
    hideCelebration: _hideCelebration,
  } = useChecklistStore()

  if (!isLoaded || dismissed) return null

  const progressPercent = (completedCount / TOTAL_CHECKLIST_STEPS) * 100

  // Estado colapsado: barra compacta
  if (collapsed) {
    return (
      <div className="absolute bottom-4 left-4 z-[50] animate-scale-in">
        <button
          onClick={toggleCollapsed}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-card border border-border shadow-lg hover:shadow-xl transition-shadow"
          aria-label={`Primeros pasos: ${completedCount} de ${TOTAL_CHECKLIST_STEPS} completados. Expandir.`}
        >
          <ListChecks className="w-4 h-4 text-primary" />
          <span className="text-xs font-medium text-foreground">
            {completedCount}/{TOTAL_CHECKLIST_STEPS}
          </span>
          <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
        </button>
      </div>
    )
  }

  // Estado completado: celebración
  if (isAllComplete && showCelebration) {
    return (
      <div className="absolute bottom-4 left-4 z-[50] w-[300px] animate-scale-in">
        <div className="relative bg-card border border-border rounded-xl shadow-lg overflow-hidden">
          <ConfettiCelebration />
          <div className="p-5 text-center">
            <PartyPopper className="w-8 h-8 text-primary mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-foreground mb-1">¡Felicidades!</h3>
            <p className="text-xs text-muted-foreground mb-4">
              Completaste todos los primeros pasos. Ya conoces las herramientas principales.
            </p>
            <Button size="sm" onClick={dismiss}>
              Cerrar guía
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // Si ya completó todo pero ya vio la celebración
  if (isAllComplete) {
    return (
      <div className="absolute bottom-4 left-4 z-[50] w-[300px] animate-scale-in">
        <div className="bg-card border border-border rounded-xl shadow-lg p-4 text-center">
          <PartyPopper className="w-6 h-6 text-primary mx-auto mb-2" />
          <p className="text-xs text-muted-foreground mb-3">¡Todos los pasos completados!</p>
          <Button size="sm" onClick={dismiss}>
            Cerrar guía
          </Button>
        </div>
      </div>
    )
  }

  // Estado expandido: lista de pasos
  return (
    <div className="absolute bottom-4 left-4 z-[50] w-[300px] animate-scale-in">
      <div className="bg-card border border-border rounded-xl shadow-lg overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <div className="flex items-center gap-2">
            <ListChecks className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Primeros pasos</h3>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-xs text-muted-foreground">
              {completedCount}/{TOTAL_CHECKLIST_STEPS}
            </span>
            <button
              onClick={toggleCollapsed}
              className="p-1 rounded hover:bg-accent transition-colors"
              aria-label="Minimizar checklist"
            >
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* Barra de progreso */}
        <div className="mx-4 mb-3 h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Lista de pasos */}
        <div className="px-4 pb-2 space-y-1">
          {CHECKLIST_STEP_CONFIGS.map((step) => {
            const completed = completedSteps.has(step.id)
            return (
              <div key={step.id} className="flex items-start gap-2.5 py-1.5">
                {completed ? (
                  <div className="mt-0.5 w-4 h-4 rounded-full bg-emerald-500/15 flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                ) : (
                  <Circle className="mt-0.5 w-4 h-4 text-muted-foreground/40 shrink-0" />
                )}
                <div className="min-w-0">
                  <p
                    className={`text-xs font-medium leading-tight ${
                      completed
                        ? 'text-muted-foreground line-through decoration-muted-foreground/40'
                        : 'text-foreground'
                    }`}
                  >
                    {step.title}
                  </p>
                  {!completed && (
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
                      {step.description}
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Footer */}
        <div className="px-4 pb-3 pt-1 border-t border-border">
          <button
            onClick={dismiss}
            className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-3 h-3" />
            Saltar guía
          </button>
        </div>
      </div>
    </div>
  )
}
