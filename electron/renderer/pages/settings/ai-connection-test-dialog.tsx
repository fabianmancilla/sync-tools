import { useState, useEffect, useCallback, useRef } from 'react'
import {
  Wifi,
  Brain,
  FileJson,
  CheckCircle2,
  XCircle,
  Loader2,
  RotateCcw,
  Save,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../../components/ui/dialog'
import { Button } from '../../components/ui/button'
import { cn } from '../../lib/utils'
import { IPC_CHANNELS } from '@shared/constants/ipc-channels'
import type {
  AIProviderType,
  AIDeepTestStep,
  AIDeepTestResult,
  AIDeepTestConfig,
} from '@shared/types/ai.types'

interface AIConnectionTestDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  config: {
    activeProvider: AIProviderType
    gemini?: { apiKey?: string; model?: string }
    openaiCompatible?: { baseUrl?: string; model?: string; apiKey?: string | null }
  }
  onConfigSaved?: (model: string, models: string[]) => Promise<boolean>
}

const STEP_CONFIG: Record<
  AIDeepTestStep['id'],
  { icon: React.ElementType; label: string; runningLabel: string }
> = {
  connectivity: {
    icon: Wifi,
    label: 'Conectividad del servidor',
    runningLabel: 'Conectando al servidor...',
  },
  prompt: {
    icon: Brain,
    label: 'Analisis con prompt de prueba',
    runningLabel: 'Enviando prompt de analisis CSV...',
  },
  'json-validation': {
    icon: FileJson,
    label: 'Validacion de respuesta',
    runningLabel: 'Validando formato JSON...',
  },
  summary: { icon: CheckCircle2, label: 'Resumen', runningLabel: '' },
}

export function AIConnectionTestDialog({
  open,
  onOpenChange,
  config,
  onConfigSaved,
}: AIConnectionTestDialogProps) {
  const [result, setResult] = useState<AIDeepTestResult | null>(null)
  const [running, setRunning] = useState(false)
  const [liveSteps, setLiveSteps] = useState<Map<AIDeepTestStep['id'], AIDeepTestStep>>(new Map())
  const [detectedModels, setDetectedModels] = useState<string[]>([])
  const [selectedModel, setSelectedModel] = useState<string>(
    config.openaiCompatible?.model || config.gemini?.model || ''
  )
  const [saved, setSaved] = useState(false)

  // Ref para cancelar test previo (P1)
  const abortRef = useRef<AbortController | null>(null)
  const unsubStepRef = useRef<(() => void) | null>(null)

  // Cleanup del listener de pasos
  function cleanupStepListener() {
    if (unsubStepRef.current) {
      unsubStepRef.current()
      unsubStepRef.current = null
    }
  }

  const runTest = useCallback(
    async (modelOverride?: string, skipConnectivity?: boolean) => {
      // Cancelar test previo si existe (P1)
      if (abortRef.current) {
        abortRef.current.abort()
      }
      cleanupStepListener()

      const controller = new AbortController()
      abortRef.current = controller

      setResult(null)
      setRunning(true)
      setLiveSteps(new Map())
      setSaved(false)

      const testModel = modelOverride ?? selectedModel
      const testConfig: AIDeepTestConfig = {
        ...config,
        ...(config.activeProvider === 'openai-compatible' && config.openaiCompatible
          ? { openaiCompatible: { ...config.openaiCompatible, model: testModel } }
          : {}),
        ...(config.activeProvider === 'gemini' && config.gemini
          ? { gemini: { ...config.gemini, model: testModel } }
          : {}),
        skipConnectivity,
      }

      // Suscribirse a eventos de paso en tiempo real (P2)
      const unsub = window.api.on(IPC_CHANNELS.AI_DEEP_TEST_STEP, (...args: unknown[]) => {
        if (controller.signal.aborted) return
        const step = args[0] as AIDeepTestStep
        setLiveSteps((prev) => {
          const next = new Map(prev)
          next.set(step.id, step)
          return next
        })
      })
      unsubStepRef.current = unsub

      try {
        const deepResult = await window.api.invoke<AIDeepTestResult>(
          IPC_CHANNELS.AI_DEEP_TEST,
          testConfig
        )
        // Verificar que no fue abortado antes de actualizar estado
        if (controller.signal.aborted) return
        setResult(deepResult)
        if (deepResult.models && deepResult.models.length > 0) {
          setDetectedModels(deepResult.models)
        }
      } catch (error) {
        if (controller.signal.aborted) return
        setResult({
          success: false,
          steps: [
            {
              id: 'connectivity',
              status: 'error',
              detail: error instanceof Error ? error.message : 'Error desconocido',
            },
          ],
          totalDurationMs: 0,
        })
      } finally {
        if (!controller.signal.aborted) {
          setRunning(false)
        }
        cleanupStepListener()
      }
    },
    [config, selectedModel]
  )

  useEffect(() => {
    if (open) {
      const initialModel = config.openaiCompatible?.model || config.gemini?.model || ''
      setSelectedModel(initialModel)
      setDetectedModels([])
      setSaved(false)
      runTest(initialModel)
    } else {
      // Al cerrar, abortar test en curso (P1)
      if (abortRef.current) {
        abortRef.current.abort()
        abortRef.current = null
      }
      cleanupStepListener()
      setResult(null)
      setRunning(false)
      setLiveSteps(new Map())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Cleanup al desmontar
  useEffect(() => {
    return () => {
      if (abortRef.current) {
        abortRef.current.abort()
      }
      cleanupStepListener()
    }
  }, [])

  function handleModelChange(model: string) {
    setSelectedModel(model)
    setSaved(false)
    // Re-ejecutar sin paso de conectividad (P4)
    runTest(model, true)
  }

  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  async function handleSave() {
    if (!onConfigSaved) return
    setSaving(true)
    setSaveError(null)
    try {
      const success = await onConfigSaved(selectedModel, detectedModels)
      if (success) {
        setSaved(true)
      } else {
        setSaveError('Error al guardar configuración')
      }
    } catch {
      setSaveError('Error al guardar configuración')
    } finally {
      setSaving(false)
    }
  }

  function getStepStatus(stepId: AIDeepTestStep['id']): AIDeepTestStep['status'] {
    // Si hay resultado final, usarlo
    if (result) {
      const step = result.steps.find((s) => s.id === stepId)
      return step?.status ?? 'pending'
    }
    // Si hay paso en vivo del streaming, usarlo
    const live = liveSteps.get(stepId)
    if (live) return live.status
    // Sin datos: pendiente
    return running ? 'pending' : 'pending'
  }

  function getStepDetail(stepId: AIDeepTestStep['id']): string | undefined {
    if (result) {
      return result.steps.find((s) => s.id === stepId)?.detail
    }
    return liveSteps.get(stepId)?.detail
  }

  function getStepDuration(stepId: AIDeepTestStep['id']): number | undefined {
    if (result) {
      return result.steps.find((s) => s.id === stepId)?.durationMs
    }
    return liveSteps.get(stepId)?.durationMs
  }

  function formatDuration(ms: number): string {
    return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`
  }

  const stepIds: AIDeepTestStep['id'][] = ['connectivity', 'prompt', 'json-validation']
  const connectivityDone = result?.steps.find((s) => s.id === 'connectivity')?.status === 'success'

  // P5: Asegurar que el modelo seleccionado esté en las opciones
  const modelOptions = detectedModels.includes(selectedModel)
    ? detectedModels
    : [selectedModel, ...detectedModels]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Prueba de conexion IA</DialogTitle>
          <DialogDescription>
            Verifica que el pipeline completo de analisis funcione
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1 py-2">
          {stepIds.map((stepId) => {
            const cfg = STEP_CONFIG[stepId]
            const Icon = cfg.icon
            const status = getStepStatus(stepId)
            const detail = getStepDetail(stepId)
            const duration = getStepDuration(stepId)

            return (
              <div
                key={stepId}
                className={cn(
                  'flex items-start gap-3 rounded-lg px-3 py-3 transition-colors',
                  status === 'success' && 'bg-green-500/5',
                  status === 'error' && 'bg-red-500/5',
                  status === 'running' && 'bg-blue-500/5',
                  status === 'pending' && 'opacity-40'
                )}
              >
                {/* Icono de estado */}
                <div className="mt-0.5 flex-shrink-0">
                  {status === 'running' && (
                    <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
                  )}
                  {status === 'success' && <CheckCircle2 className="h-5 w-5 text-green-500" />}
                  {status === 'error' && <XCircle className="h-5 w-5 text-red-500" />}
                  {status === 'pending' && <Icon className="h-5 w-5 text-muted-foreground" />}
                </div>

                {/* Contenido */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'text-sm font-medium',
                        status === 'success' && 'text-green-700 dark:text-green-400',
                        status === 'error' && 'text-red-700 dark:text-red-400',
                        status === 'running' && 'text-blue-700 dark:text-blue-400',
                        status === 'pending' && 'text-muted-foreground'
                      )}
                    >
                      {status === 'running' ? cfg.runningLabel : cfg.label}
                    </span>
                    {duration !== undefined && (
                      <span className="text-xs text-muted-foreground flex-shrink-0">
                        {formatDuration(duration)}
                      </span>
                    )}
                  </div>
                  {detail && (
                    <p
                      className={cn(
                        'text-xs mt-0.5 break-words',
                        status === 'error'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-muted-foreground'
                      )}
                    >
                      {detail}
                    </p>
                  )}
                </div>
              </div>
            )
          })}

          {/* Selector de modelo (aparece cuando hay modelos detectados) */}
          {connectivityDone && detectedModels.length > 0 && (
            <div className="px-3 py-3 border border-border rounded-lg mt-2">
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                Modelo ({detectedModels.length} disponibles)
              </label>
              <select
                value={selectedModel}
                onChange={(e) => handleModelChange(e.target.value)}
                disabled={running}
                className="w-full px-2.5 py-1.5 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
              >
                {modelOptions.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Resumen */}
          {result && (
            <div
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-3 mt-2 border',
                result.success
                  ? 'bg-green-500/10 border-green-500/30'
                  : 'bg-red-500/10 border-red-500/30'
              )}
            >
              {result.success ? (
                <CheckCircle2 className="h-5 w-5 text-green-500 flex-shrink-0" />
              ) : (
                <XCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
              )}
              <div className="flex-1">
                <span
                  className={cn(
                    'text-sm font-medium',
                    result.success
                      ? 'text-green-700 dark:text-green-400'
                      : 'text-red-700 dark:text-red-400'
                  )}
                >
                  {result.success ? 'Pipeline validado correctamente' : 'La prueba fallo'}
                </span>
              </div>
              <span className="text-xs text-muted-foreground">
                {formatDuration(result.totalDurationMs)}
              </span>
            </div>
          )}
        </div>

        <DialogFooter>
          {result && !result.success && (
            <Button variant="outline" onClick={() => runTest()} disabled={running}>
              <RotateCcw className="h-4 w-4 mr-2" />
              Reintentar
            </Button>
          )}
          {result?.success && onConfigSaved && (
            <div className="flex items-center gap-2">
              {saveError && <span className="text-xs text-red-500">{saveError}</span>}
              <Button onClick={handleSave} disabled={saved || saving}>
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Guardando...
                  </>
                ) : saved ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Guardado
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Guardar configuracion
                  </>
                )}
              </Button>
            </div>
          )}
          <Button
            variant={result?.success ? 'outline' : 'default'}
            onClick={() => onOpenChange(false)}
          >
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
