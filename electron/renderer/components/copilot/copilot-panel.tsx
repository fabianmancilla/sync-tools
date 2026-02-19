import { useEffect, useRef, useCallback, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { X, Trash2, Bot, ListChecks, Loader2, CheckCircle2, XCircle } from 'lucide-react'
import { cn } from '../../lib/utils'
import { OnboardingTooltip } from '../onboarding'
import { Button, EmptyState, LoadingSpinner } from '../ui'
import { useCopilotStore } from '../../store/copilot.store'
import { CopilotMessage } from './copilot-message'
import { CopilotInput } from './copilot-input'
import { CopilotToolIndicator } from './copilot-tool-indicator'
import { CopilotConfirmation } from './copilot-confirmation'
import { CopilotErrorMessage } from './copilot-error-message'
import { CopilotMultiToolPreview } from './copilot-multi-tool-preview'
import { CopilotToolResultRenderer } from './tool-results'

export function CopilotPanel() {
  const {
    isOpen,
    messages,
    isStreaming,
    streamingContent,
    activeToolCall,
    pendingConfirmation,
    error,
    isLoadingHistory,
    completedToolCalls,
    suggestions,
    selectedModel,
    defaultModel,
    availableModels,
    isLoadingModels,
    close,
    sendMessage,
    stopGeneration,
    clearHistory,
    loadHistory,
    confirmAction,
    setSelectedModel,
    loadAvailableModels,
    selectedFeatureId,
    streamingPhase,
    toolStepCount,
    pendingMultiToolPreview,
    multiToolAction,
    currentPlan,
    pipelineSteps,
  } = useCopilotStore()

  const scrollRef = useRef<HTMLDivElement>(null)
  const location = useLocation()

  // Extract projectId from URL
  const projectIdMatch = location.pathname.match(/^\/projects\/([^/]+)/)
  const projectId = projectIdMatch?.[1]

  // Load history when project changes
  useEffect(() => {
    if (isOpen) {
      loadHistory(projectId)
    }
  }, [projectId, isOpen, loadHistory])

  // Load available models when panel opens
  useEffect(() => {
    if (isOpen) {
      loadAvailableModels()
    }
  }, [isOpen, loadAvailableModels])

  // Auto-scroll on new content
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [
    messages,
    streamingContent,
    activeToolCall,
    pendingConfirmation,
    pendingMultiToolPreview,
    completedToolCalls,
    suggestions,
    currentPlan,
    pipelineSteps,
  ])

  const handleSend = useCallback(
    (message: string) => {
      sendMessage(projectId, message)
    },
    [projectId, sendMessage]
  )

  const handleStop = useCallback(() => {
    stopGeneration(projectId)
  }, [projectId, stopGeneration])

  const handleClear = useCallback(() => {
    clearHistory(projectId)
  }, [projectId, clearHistory])

  const handleConfirm = useCallback(() => {
    confirmAction(projectId, true)
  }, [projectId, confirmAction])

  const handleCancelConfirm = useCallback(() => {
    confirmAction(projectId, false)
  }, [projectId, confirmAction])

  const handleMultiToolExecuteAll = useCallback(() => {
    multiToolAction(projectId, 'execute_all')
  }, [projectId, multiToolAction])

  const handleMultiToolStepByStep = useCallback(() => {
    multiToolAction(projectId, 'step_by_step')
  }, [projectId, multiToolAction])

  const handleMultiToolCancel = useCallback(() => {
    multiToolAction(projectId, 'cancel')
  }, [projectId, multiToolAction])

  const handleRetry = useCallback(() => {
    // Find last user message and resend it
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user')
    if (lastUserMsg) {
      useCopilotStore.setState({ error: null })
      sendMessage(projectId, lastUserMsg.content)
    }
  }, [messages, projectId, sendMessage])

  const handleDismissError = useCallback(() => {
    useCopilotStore.setState({ error: null })
  }, [])

  // Contextual suggestions for empty state
  const emptyStateSuggestions = useMemo(() => {
    if (!projectId) return []
    if (selectedFeatureId) {
      return [
        'Describe este elemento',
        'Sugiere hijos para este elemento',
        'Dame un resumen del proyecto',
      ]
    }
    return [
      'Dame un resumen del proyecto',
      'Lista los modulos',
      'Busca elementos pendientes',
      'Crea la estructura inicial del proyecto',
    ]
  }, [projectId, selectedFeatureId])

  return (
    <aside
      aria-label="Copilot asistente"
      className={cn(
        'h-full border-l border-border/40 bg-card/30 backdrop-blur-sm flex flex-col shrink-0 relative',
        'transition-[width] duration-300 ease-in-out overflow-hidden',
        isOpen ? 'w-[380px]' : 'w-0'
      )}
    >
      {/* Header - Sticky & Glassy */}
      <OnboardingTooltip id="copilot-first-open" side="left" align="start">
        <header className="absolute top-0 left-0 right-0 h-14 flex items-center justify-between px-5 glassy border-b border-border/40 z-20">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-primary/10 rounded-lg shadow-glow-sm">
              <Bot className="w-4 h-4 text-primary" />
            </div>
            <div className="flex flex-col">
              <span className="font-semibold text-sm tracking-tight text-foreground/90">Copilot</span>
              {!projectId ? (
                <span className="text-[10px] text-muted-foreground leading-none">Global</span>
              ) : (
                <span className="text-[10px] text-primary/70 leading-none">Asistente de proyecto</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {messages.length > 0 && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                onClick={handleClear}
                title="Limpiar historial"
                aria-label="Limpiar historial"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={close}
              title="Cerrar copilot"
              aria-label="Cerrar copilot"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </header>
      </OnboardingTooltip>

      {/* Messages area */}
      <div
        ref={scrollRef}
        role="log"
        aria-live="polite"
        className="flex-1 overflow-y-auto px-5 pt-20 pb-6 space-y-6 scroll-smooth"
      >
        {isLoadingHistory ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 opacity-60">
            <LoadingSpinner size="sm" />
            <span className="text-xs font-medium text-muted-foreground tracking-wide">Analizando contexto...</span>
          </div>
        ) : messages.length === 0 && !isStreaming ? (
          <div className="h-full flex flex-col items-center justify-center max-w-[280px] mx-auto text-center space-y-8 animate-fade-up">
            <div className="relative">
              <div className="absolute inset-0 bg-primary/20 blur-2xl rounded-full scale-150 animate-pulse" />
              <div className="relative w-16 h-16 bg-gradient-to-br from-primary/20 to-primary/5 rounded-2xl flex items-center justify-center border border-primary/20 shadow-glow">
                <Bot className="w-8 h-8 text-primary" />
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-semibold text-lg text-foreground/90">¿En qué puedo ayudarte?</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {projectId
                  ? 'Estoy listo para ayudarte con este proyecto. Puedo analizar código, sugerir mejoras o responder dudas.'
                  : 'Navega a un proyecto para que pueda tener contexto total sobre tus archivos y tareas.'}
              </p>
            </div>

            {emptyStateSuggestions.length > 0 && (
              <div className="flex flex-col gap-2 w-full pt-4">
                <p className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground/50 mb-1">Sugerencias</p>
                {emptyStateSuggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => handleSend(suggestion)}
                    className="p-3 text-left rounded-xl text-xs border border-border/50 bg-card/50 text-muted-foreground hover:bg-primary/5 hover:border-primary/20 hover:text-primary transition-all duration-200 group"
                  >
                    <span className="line-clamp-1">{suggestion}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <div key={msg.id} className="animate-fade-up">
                {msg.completedTools && msg.completedTools.length > 0 && (
                  <div className="space-y-2 mb-4">
                    {msg.completedTools.map((tc, i) => (
                      <CopilotToolResultRenderer
                        key={`${msg.id}-tc-${i}`}
                        toolName={tc.name}
                        result={tc}
                      />
                    ))}
                  </div>
                )}
                <CopilotMessage message={msg} />
              </div>
            ))}
            {completedToolCalls.length > 0 && (
              <div className="space-y-2 animate-fade-up">
                {completedToolCalls.map((tc, i) => (
                  <CopilotToolResultRenderer key={`tc-${i}`} toolName={tc.name} result={tc} />
                ))}
              </div>
            )}
            {isStreaming && streamingContent && (
              <div className="animate-fade-up">
                <CopilotMessage streamingContent={streamingContent} isStreaming />
              </div>
            )}

            {/* Plan indicator */}
            {isStreaming && currentPlan && (
              <div className="flex gap-3 animate-fade-up p-3 rounded-2xl bg-primary/5 border border-primary/10">
                <div className="flex items-center justify-center w-6 h-6 rounded-full shrink-0 mt-0.5 bg-primary/20 text-primary">
                  <ListChecks className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 text-xs">
                  <p className="font-bold text-[10px] uppercase tracking-wider text-primary mb-1.5 opacity-80">Estrategia de Ejecución</p>
                  <pre className="whitespace-pre-wrap font-sans leading-relaxed text-foreground/80">{currentPlan}</pre>
                </div>
              </div>
            )}

            {/* Pipeline steps */}
            {isStreaming && pipelineSteps.length > 0 && (
              <div className="flex gap-3 animate-fade-up p-3 rounded-2xl bg-muted/30 border border-border/40">
                <div className="flex items-center justify-center w-6 h-6 rounded-full shrink-0 mt-0.5 bg-muted text-muted-foreground">
                  <ListChecks className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 space-y-2">
                  <p className="font-bold text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5 opacity-80">Progreso</p>
                  {pipelineSteps.map((step) => (
                    <div key={step.id} className="flex items-center gap-2.5">
                      <div className="w-4 flex justify-center">
                        {step.status === 'running' && (
                          <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />
                        )}
                        {step.status === 'done' && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        )}
                        {step.status === 'error' && <XCircle className="w-3.5 h-3.5 text-red-500" />}
                      </div>
                      <span
                        className={cn(
                          'text-xs transition-all duration-300',
                          step.status === 'done' ? 'line-through opacity-40 italic' : 'text-foreground/80',
                          step.status === 'running' && 'font-medium text-primary'
                        )}
                      >
                        {step.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeToolCall ? (
              <div className="animate-fade-up">
                <CopilotToolIndicator toolName={activeToolCall} toolStep={toolStepCount} />
              </div>
            ) : (
              isStreaming &&
              !streamingContent &&
              !currentPlan &&
              pipelineSteps.length === 0 && (
                <div className="animate-fade-up">
                  <CopilotToolIndicator phase={streamingPhase} />
                </div>
              )
            )}
            {pendingMultiToolPreview && (
              <div className="animate-fade-up">
                <CopilotMultiToolPreview
                  preview={pendingMultiToolPreview}
                  onExecuteAll={handleMultiToolExecuteAll}
                  onStepByStep={handleMultiToolStepByStep}
                  onCancel={handleMultiToolCancel}
                />
              </div>
            )}
            {pendingConfirmation && (
              <div className="animate-fade-up">
                <CopilotConfirmation
                  confirmation={pendingConfirmation}
                  onConfirm={handleConfirm}
                  onCancel={handleCancelConfirm}
                />
              </div>
            )}

            {/* Inline error */}
            {error && !isStreaming && (
              <div className="animate-fade-up">
                <CopilotErrorMessage
                  error={error}
                  onRetry={handleRetry}
                  onDismiss={handleDismissError}
                />
              </div>
            )}

            {!isStreaming && !error && suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2 justify-center pt-4 animate-fade-up border-t border-border/30">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => handleSend(suggestion)}
                    className="px-3 py-1.5 rounded-full text-[11px] font-medium border border-border/60 bg-card/50 text-muted-foreground hover:bg-primary/5 hover:border-primary/30 hover:text-primary transition-all duration-200"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Input area */}
      <footer className="shrink-0 p-4 pt-1 glassy border-t border-border/40">
        <CopilotInput
          onSend={handleSend}
          onStop={handleStop}
          isStreaming={isStreaming}
          selectedModel={selectedModel}
          defaultModel={defaultModel}
          availableModels={availableModels}
          isLoadingModels={isLoadingModels}
          onModelSelect={setSelectedModel}
        />
      </footer>
    </aside>

  )
}
