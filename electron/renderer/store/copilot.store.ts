import { create } from 'zustand'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { useChecklistStore } from './checklist.store'
import type {
  CopilotMessage,
  CopilotStreamChunk,
  CopilotSendMessageResult,
  CopilotConfirmationInfo,
  MultiToolPreviewInfo,
  MultiToolAction,
} from '../../../shared/types/copilot.types'
import type { AIFullConfig } from '../../../shared/types/ai.types'

type StreamingPhase = 'idle' | 'thinking' | 'reading' | 'executing' | 'writing'

const READ_TOOLS = new Set([
  'list_features',
  'get_feature',
  'search_features',
  'get_project_summary',
  'get_branch',
  'get_memory',
  'get_notes',
])

interface CopilotState {
  // UI State
  isOpen: boolean
  messages: CopilotMessage[]
  isStreaming: boolean
  streamingContent: string
  activeToolCall: string | null
  streamingPhase: StreamingPhase
  toolStepCount: number
  error: string | null
  pendingConfirmation: CopilotConfirmationInfo | null
  pendingMultiToolPreview: MultiToolPreviewInfo | null
  isLoadingHistory: boolean
  completedToolCalls: Array<{ name: string; result: unknown; success: boolean }>
  suggestions: string[]
  currentPlan: string | null
  pipelineSteps: Array<{ id: string; label: string; status: string }>

  // Feature context
  selectedFeatureId: string | null

  // Model selector
  selectedModel: string | null
  defaultModel: string
  availableModels: string[]
  isLoadingModels: boolean

  // Actions
  toggle: () => void
  open: () => void
  close: () => void
  setSelectedFeatureId: (id: string | null) => void
  sendMessage: (projectId: string | undefined, message: string) => Promise<void>
  stopGeneration: (projectId: string | undefined) => Promise<void>
  clearHistory: (projectId: string | undefined) => Promise<void>
  loadHistory: (projectId: string | undefined) => Promise<void>
  confirmAction: (projectId: string | undefined, confirmed: boolean) => Promise<void>
  multiToolAction: (projectId: string | undefined, action: MultiToolAction) => Promise<void>
  setSelectedModel: (model: string | null) => void
  loadAvailableModels: () => Promise<void>
}

export const useCopilotStore = create<CopilotState>((set, get) => ({
  isOpen: localStorage.getItem('copilot-open') === 'true',
  messages: [],
  isStreaming: false,
  streamingContent: '',
  activeToolCall: null,
  streamingPhase: 'idle' as StreamingPhase,
  toolStepCount: 0,
  error: null,
  pendingConfirmation: null,
  pendingMultiToolPreview: null,
  isLoadingHistory: false,
  completedToolCalls: [],
  suggestions: [],
  currentPlan: null,
  pipelineSteps: [],
  selectedFeatureId: null,
  selectedModel: null,
  defaultModel: '',
  availableModels: [],
  isLoadingModels: false,

  setSelectedFeatureId: (id) => set({ selectedFeatureId: id }),

  toggle: () => {
    const next = !get().isOpen
    set({ isOpen: next })
    localStorage.setItem('copilot-open', String(next))
  },

  open: () => {
    set({ isOpen: true })
    localStorage.setItem('copilot-open', 'true')
  },

  close: () => {
    set({ isOpen: false })
    localStorage.setItem('copilot-open', 'false')
  },

  sendMessage: async (projectId, message) => {
    useChecklistStore.getState().completeStep('try-copilot')
    const selectedFeatureId = get().selectedFeatureId || undefined
    const userMsg: CopilotMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      role: 'user',
      content: message,
      timestamp: new Date().toISOString(),
    }

    set((s) => ({
      messages: [...s.messages, userMsg],
      isStreaming: true,
      streamingContent: '',
      activeToolCall: null,
      streamingPhase: 'thinking' as StreamingPhase,
      toolStepCount: 0,
      error: null,
      completedToolCalls: [],
      suggestions: [],
      currentPlan: null,
      pipelineSteps: [],
    }))

    let cleanup: (() => void) | undefined

    try {
      // Listen for streaming chunks — inside try so cleanup is guaranteed
      cleanup = window.api.on(IPC_CHANNELS.COPILOT_STREAM_CHUNK, (...args: unknown[]) => {
        const chunk = args[0] as CopilotStreamChunk
        switch (chunk.type) {
          case 'text':
            set((s) => ({
              streamingContent: s.streamingContent + (chunk.content || ''),
              streamingPhase: 'writing' as StreamingPhase,
            }))
            break
          case 'tool_call_start': {
            const toolName = chunk.toolCall?.name || ''
            const phase = READ_TOOLS.has(toolName) ? 'reading' : 'executing'
            set((s) => ({
              activeToolCall: toolName || null,
              streamingPhase: phase as StreamingPhase,
              toolStepCount: s.toolStepCount + 1,
            }))
            break
          }
          case 'tool_result':
            if (chunk.toolResult) {
              set((s) => ({
                activeToolCall: null,
                streamingContent: '',
                completedToolCalls: [...s.completedToolCalls, chunk.toolResult!],
              }))
            } else {
              set({ activeToolCall: null, streamingContent: '' })
            }
            break
          case 'confirmation_required':
            set({
              pendingConfirmation: chunk.confirmation || null,
              activeToolCall: null,
            })
            break
          case 'multi_tool_preview':
            set({
              pendingMultiToolPreview: chunk.multiToolPreview || null,
              activeToolCall: null,
            })
            break
          case 'plan':
            set({ currentPlan: chunk.plan || null })
            break
          case 'pipeline_step':
            if (chunk.pipelineStep) {
              set((s) => {
                const existing = s.pipelineSteps.find((p) => p.id === chunk.pipelineStep!.id)
                if (existing) {
                  return {
                    pipelineSteps: s.pipelineSteps.map((p) =>
                      p.id === chunk.pipelineStep!.id
                        ? { ...p, status: chunk.pipelineStep!.status }
                        : p
                    ),
                  }
                }
                return {
                  pipelineSteps: [...s.pipelineSteps, chunk.pipelineStep!],
                  streamingPhase: 'executing' as StreamingPhase,
                }
              })
            }
            break
          case 'error':
            set({ error: chunk.error || 'Error desconocido' })
            break
          case 'done':
            set({
              activeToolCall: null,
              pendingConfirmation: null,
              pendingMultiToolPreview: null,
              suggestions: chunk.suggestions || [],
              streamingPhase: 'idle' as StreamingPhase,
              currentPlan: null,
              pipelineSteps: [],
            })
            break
        }
      })
      const result = await window.api.invoke<CopilotSendMessageResult>(
        IPC_CHANNELS.COPILOT_SEND_MESSAGE,
        { projectId, message, selectedFeatureId, modelOverride: get().selectedModel || undefined }
      )

      if (result.success && result.assistantMessage) {
        const assistantMsg = result.assistantMessage
        set((s) => ({
          messages: [...s.messages, assistantMsg],
          streamingContent: '',
          isStreaming: false,
          streamingPhase: 'idle' as StreamingPhase,
          completedToolCalls: [],
        }))
      } else {
        // If streaming content exists, use it as the message
        const { streamingContent } = get()
        if (streamingContent) {
          const partialMsg: CopilotMessage = {
            id: `msg-${Date.now()}`,
            role: 'assistant',
            content: streamingContent,
            timestamp: new Date().toISOString(),
          }
          set((s) => ({
            messages: [...s.messages, partialMsg],
            streamingContent: '',
            isStreaming: false,
            streamingPhase: 'idle' as StreamingPhase,
            error: result.error || null,
            completedToolCalls: [],
          }))
        } else {
          set({
            isStreaming: false,
            streamingPhase: 'idle' as StreamingPhase,
            error: result.error || 'Error al enviar mensaje',
            completedToolCalls: [],
          })
        }
      }
    } catch (error) {
      set({
        isStreaming: false,
        streamingPhase: 'idle' as StreamingPhase,
        error: error instanceof Error ? error.message : 'Error de comunicación',
        completedToolCalls: [],
      })
    } finally {
      cleanup?.()
    }
  },

  stopGeneration: async (projectId) => {
    try {
      await window.api.invoke(IPC_CHANNELS.COPILOT_STOP_GENERATION, projectId || '')
      const { streamingContent, completedToolCalls } = get()
      if (streamingContent) {
        const partialMsg: CopilotMessage = {
          id: `msg-${Date.now()}`,
          role: 'assistant',
          content: streamingContent,
          timestamp: new Date().toISOString(),
          ...(completedToolCalls.length > 0 ? { completedTools: completedToolCalls } : {}),
        }
        set((s) => ({
          messages: [...s.messages, partialMsg],
          streamingContent: '',
          isStreaming: false,
          pendingConfirmation: null,
          pendingMultiToolPreview: null,
          completedToolCalls: [],
        }))
      } else {
        set({
          isStreaming: false,
          pendingConfirmation: null,
          pendingMultiToolPreview: null,
          completedToolCalls: [],
        })
      }
    } catch {
      set({
        isStreaming: false,
        pendingConfirmation: null,
        pendingMultiToolPreview: null,
        completedToolCalls: [],
      })
    }
  },

  clearHistory: async (projectId) => {
    try {
      await window.api.invoke(IPC_CHANNELS.COPILOT_CLEAR_HISTORY, projectId || '')
      set({ messages: [], streamingContent: '', error: null })
    } catch {
      // Silent fail
    }
  },

  confirmAction: async (projectId, confirmed) => {
    try {
      await window.api.invoke(IPC_CHANNELS.COPILOT_CONFIRM_ACTION, projectId || '', confirmed)
      set({ pendingConfirmation: null })
    } catch {
      set({ pendingConfirmation: null })
    }
  },

  multiToolAction: async (projectId, action) => {
    try {
      await window.api.invoke(IPC_CHANNELS.COPILOT_MULTI_TOOL_ACTION, projectId || '', action)
      set({ pendingMultiToolPreview: null })
    } catch {
      set({ pendingMultiToolPreview: null })
    }
  },

  loadHistory: async (projectId) => {
    set({ isLoadingHistory: true })
    try {
      const history = await window.api.invoke<CopilotMessage[]>(
        IPC_CHANNELS.COPILOT_GET_HISTORY,
        projectId || ''
      )
      // Only show user and assistant messages (not tool_result)
      const displayMessages = (history || []).filter(
        (m) => m.role === 'user' || m.role === 'assistant'
      )
      set({ messages: displayMessages, isLoadingHistory: false })
    } catch {
      set({ isLoadingHistory: false })
    }
  },

  setSelectedModel: (model) => {
    set({ selectedModel: model })
    if (model) {
      localStorage.setItem('copilot-selected-model', model)
    } else {
      localStorage.removeItem('copilot-selected-model')
    }
  },

  loadAvailableModels: async () => {
    set({ isLoadingModels: true })
    try {
      const config = await window.api.invoke<AIFullConfig>(IPC_CHANNELS.AI_GET_CONFIG)

      const defaultModel =
        config.activeProvider === 'gemini'
          ? config.gemini.model
          : config.activeProvider === 'openai-compatible'
            ? config.openaiCompatible.model
            : ''

      if (config.activeProvider === 'none') {
        set({ defaultModel: '', availableModels: [], isLoadingModels: false, selectedModel: null })
        return
      }

      const result = await window.api.invoke<{
        success: boolean
        models: string[]
        error?: string
      }>(IPC_CHANNELS.AI_GET_AVAILABLE_MODELS)

      const models = result.success ? result.models : []

      // Restore saved selection if still valid
      const saved = localStorage.getItem('copilot-selected-model')
      const selectedModel = saved && models.includes(saved) ? saved : null

      set({ defaultModel, availableModels: models, isLoadingModels: false, selectedModel })
    } catch {
      set({ isLoadingModels: false })
    }
  },
}))
