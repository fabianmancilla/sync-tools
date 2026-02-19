import Store from 'electron-store'
import type {
  AICompletionOptions,
  AICompletionResult,
  AIConnectionTestResult,
  AIStreamCallback,
  AIChatMessage,
  AIChatOptions,
  AIMessageContent,
} from '../../../../../shared/types/ai.types'

/** Convert AIMessageContent to OpenAI content format */
function toOpenAIContent(content: AIMessageContent): string | Array<Record<string, unknown>> {
  if (typeof content === 'string') return content
  return content.map((part) => {
    if (part.type === 'text') return { type: 'text', text: part.text }
    return {
      type: 'image_url',
      image_url: { url: `data:${part.mimeType};base64,${part.base64Data}` },
    }
  })
}

import { LOCAL_LLM_PRESETS } from '../../../../../shared/constants/ai.constants'
import type { LocalLLMPreset, AIProviderCapabilities } from '../../../../../shared/types/ai.types'

interface OpenAICompatibleStoreSchema {
  baseUrl: string
  model: string
  apiKey: string | null
  preset: LocalLLMPreset
  customJsonMode: boolean
}

const store = new Store<OpenAICompatibleStoreSchema>({
  name: 'sync-tools-ai-openai-compatible',
  defaults: {
    baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'llama3.2',
    apiKey: null,
    preset: 'ollama',
    customJsonMode: false,
  },
})

export class OpenAICompatibleProvider {
  readonly type = 'openai-compatible' as const
  private baseUrl: string
  private model: string
  private apiKey: string | null
  private static availabilityCache: { result: boolean; timestamp: number } | null = null
  private static readonly AVAILABILITY_CACHE_TTL = 30_000

  constructor(config?: { baseUrl?: string; model?: string; apiKey?: string | null }) {
    this.baseUrl = config?.baseUrl || store.get('baseUrl')
    this.model = config?.model || store.get('model')
    this.apiKey = config?.apiKey !== undefined ? config.apiKey : store.get('apiKey')
  }

  // Static methods for config management
  static setConfig(config: {
    baseUrl?: string
    model?: string
    apiKey?: string | null
    preset?: LocalLLMPreset
    customJsonMode?: boolean
  }): void {
    // Save preset first
    if (config.preset) {
      store.set('preset', config.preset)
    }

    // For non-custom presets, use preset values for URL (ignore frontend value)
    if (config.preset && config.preset !== 'custom') {
      const presetConfig = LOCAL_LLM_PRESETS[config.preset]
      store.set('baseUrl', presetConfig.baseUrl)
      // Only use preset model if no model specified
      if (!config.model) {
        store.set('model', presetConfig.defaultModel)
      } else {
        store.set('model', config.model)
      }
    } else {
      // For custom preset, use frontend values
      if (config.baseUrl !== undefined) {
        store.set('baseUrl', config.baseUrl)
      }
      if (config.model !== undefined) {
        store.set('model', config.model)
      }
    }

    if (config.apiKey !== undefined) {
      store.set('apiKey', config.apiKey)
    }
    if (config.customJsonMode !== undefined) {
      store.set('customJsonMode', config.customJsonMode)
    }

    // Invalidate availability cache on config change
    OpenAICompatibleProvider.availabilityCache = null
  }

  static getConfig(): OpenAICompatibleStoreSchema {
    return {
      baseUrl: store.get('baseUrl'),
      model: store.get('model'),
      apiKey: store.get('apiKey'),
      preset: store.get('preset'),
      customJsonMode: store.get('customJsonMode'),
    }
  }

  static applyPreset(preset: LocalLLMPreset): void {
    const presetConfig = LOCAL_LLM_PRESETS[preset]
    store.set('preset', preset)
    if (preset !== 'custom') {
      store.set('baseUrl', presetConfig.baseUrl)
      store.set('model', presetConfig.defaultModel)
    }
  }

  static getCapabilities(): AIProviderCapabilities {
    const preset = store.get('preset')
    if (preset === 'custom') {
      const customJsonMode = store.get('customJsonMode')
      return { supportsJsonMode: customJsonMode, supportsJsonSchema: false }
    }
    const presetConfig = LOCAL_LLM_PRESETS[preset]
    return presetConfig
      ? { ...presetConfig.capabilities }
      : { supportsJsonMode: false, supportsJsonSchema: false }
  }

  async isAvailable(): Promise<boolean> {
    if (
      OpenAICompatibleProvider.availabilityCache &&
      Date.now() - OpenAICompatibleProvider.availabilityCache.timestamp <
        OpenAICompatibleProvider.AVAILABILITY_CACHE_TTL
    ) {
      return OpenAICompatibleProvider.availabilityCache.result
    }

    try {
      const response = await fetch(`${this.baseUrl}/models`, {
        method: 'GET',
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(5000),
      })
      const result = response.ok
      OpenAICompatibleProvider.availabilityCache = { result, timestamp: Date.now() }
      return result
    } catch {
      OpenAICompatibleProvider.availabilityCache = { result: false, timestamp: Date.now() }
      return false
    }
  }

  async testConnection(): Promise<AIConnectionTestResult> {
    try {
      const response = await fetch(`${this.baseUrl}/models`, {
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(5000),
      })

      if (!response.ok) {
        return {
          success: false,
          error: `Servidor no responde: HTTP ${response.status}`,
        }
      }

      const data = await response.json()
      // OpenAI format: { data: [{ id: "model-name" }, ...] }
      const models = data.data?.map((m: { id: string }) => m.id) || []

      return {
        success: true,
        models,
      }
    } catch {
      return {
        success: false,
        error: `No se puede conectar al servidor. Verifica que esté ejecutándose en ${this.baseUrl}`,
      }
    }
  }

  async getAvailableModels(): Promise<string[]> {
    try {
      const response = await fetch(`${this.baseUrl}/models`, {
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(5000),
      })

      if (!response.ok) {
        return []
      }

      const data = await response.json()
      return data.data?.map((m: { id: string }) => m.id) || []
    } catch {
      return []
    }
  }

  async complete(prompt: string, options?: AICompletionOptions): Promise<AICompletionResult> {
    try {
      const messages: Array<{ role: string; content: string }> = []

      if (options?.systemPrompt) {
        messages.push({ role: 'system', content: options.systemPrompt })
      }
      messages.push({ role: 'user', content: prompt })

      const timeout = options?.timeout ?? 60_000
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(timeout),
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: options?.temperature ?? 0.3,
          max_tokens: options?.maxTokens || 2048,
          stream: false,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMessage = errorData?.error?.message || `HTTP ${response.status}`
        throw new Error(errorMessage)
      }

      const data = await response.json()
      const content = data.choices?.[0]?.message?.content || ''

      return {
        success: true,
        content,
        provider: 'openai-compatible',
        tokensUsed: data.usage?.total_tokens,
      }
    } catch (error) {
      const isTimeout = error instanceof DOMException && error.name === 'TimeoutError'
      return {
        success: false,
        content: '',
        error: isTimeout
          ? `Timeout: el servidor no respondió en ${Math.round((options?.timeout ?? 60_000) / 1000)}s`
          : error instanceof Error
            ? error.message
            : 'Error en servidor LLM',
        provider: 'openai-compatible',
      }
    }
  }

  async completeStream(
    prompt: string,
    options?: AICompletionOptions,
    onChunk?: AIStreamCallback
  ): Promise<AICompletionResult> {
    const timeout = options?.timeout ?? 60_000
    const controller = new AbortController()

    // Link external signal (e.g., window closed)
    const externalSignal = options?.signal
    if (externalSignal?.aborted) {
      return { success: false, content: '', error: 'Cancelado', provider: 'openai-compatible' }
    }
    const onExternalAbort = () => controller.abort()
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true })

    // Activity-based timeout: resets on each chunk received
    let timedOut = false
    let activityTimer: ReturnType<typeof setTimeout> | undefined
    const resetTimer = () => {
      clearTimeout(activityTimer)
      activityTimer = setTimeout(() => {
        timedOut = true
        controller.abort()
      }, timeout)
    }
    resetTimer()

    let fullContent = ''
    try {
      const messages: Array<{ role: string; content: string }> = []
      if (options?.systemPrompt) {
        messages.push({ role: 'system', content: options.systemPrompt })
      }
      messages.push({ role: 'user', content: prompt })

      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: this.getHeaders(),
        signal: controller.signal,
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: options?.temperature ?? 0.3,
          max_tokens: options?.maxTokens || 2048,
          stream: true,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData?.error?.message || `HTTP ${response.status}`)
      }

      if (!response.body) {
        throw new Error('No response body for streaming')
      }

      resetTimer()
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          resetTimer()
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          for (const line of lines) {
            const trimmed = line.trim()
            if (!trimmed || !trimmed.startsWith('data: ')) continue
            const data = trimmed.slice(6)
            if (data === '[DONE]') continue

            try {
              const parsed = JSON.parse(data)
              const delta = parsed.choices?.[0]?.delta?.content
              if (delta) {
                fullContent += delta
                onChunk?.(delta)
              }
            } catch {
              // Skip malformed JSON chunks
            }
          }
        }
      } finally {
        reader.releaseLock()
      }

      return {
        success: true,
        content: fullContent,
        provider: 'openai-compatible',
      }
    } catch (error) {
      const isAbort = error instanceof DOMException && error.name === 'AbortError'
      return {
        success: false,
        content: fullContent,
        error: timedOut
          ? `Timeout: sin actividad por ${Math.round(timeout / 1000)}s`
          : isAbort
            ? 'Generación cancelada'
            : error instanceof Error
              ? error.message
              : 'Error en servidor LLM',
        provider: 'openai-compatible',
      }
    } finally {
      clearTimeout(activityTimer)
      externalSignal?.removeEventListener('abort', onExternalAbort)
    }
  }

  async chatStream(
    messages: AIChatMessage[],
    options?: AIChatOptions,
    onChunk?: AIStreamCallback
  ): Promise<AICompletionResult> {
    const timeout = options?.timeout ?? 60_000
    const controller = new AbortController()

    const externalSignal = options?.signal
    if (externalSignal?.aborted) {
      return { success: false, content: '', error: 'Cancelado', provider: 'openai-compatible' }
    }
    const onExternalAbort = () => controller.abort()
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true })

    let timedOut = false
    let activityTimer: ReturnType<typeof setTimeout> | undefined
    const resetTimer = () => {
      clearTimeout(activityTimer)
      activityTimer = setTimeout(() => {
        timedOut = true
        controller.abort()
      }, timeout)
    }
    resetTimer()

    let fullContent = ''
    try {
      const apiMessages = messages.map((m) => ({
        role: m.role,
        content: toOpenAIContent(m.content),
      }))
      const modelToUse = options?.model || this.model

      const body: Record<string, unknown> = {
        model: modelToUse,
        messages: apiMessages,
        temperature: options?.temperature ?? 0.3,
        max_tokens: options?.maxTokens || 4096,
        stream: true,
      }

      // Structured output: response_format for JSON mode
      if (options?.responseFormat === 'json_schema' && options?.jsonSchema) {
        body.response_format = {
          type: 'json_schema',
          json_schema: {
            name: 'copilot_response',
            strict: true,
            schema: options.jsonSchema,
          },
        }
      } else if (options?.responseFormat === 'json_object') {
        body.response_format = { type: 'json_object' }
      }

      // DEBUG: log request details
      const systemLen = apiMessages.find((m) => m.role === 'system')?.content?.toString().length ?? 0
      console.error(`[OAI-DEBUG] model=${modelToUse} url=${this.baseUrl} systemPromptLen=${systemLen} msgs=${apiMessages.length} responseFormat=${JSON.stringify(body.response_format ?? 'none')}`)

      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: this.getHeaders(),
        signal: controller.signal,
        body: JSON.stringify(body),
      })

      console.error(`[OAI-DEBUG chatStream] response status=${response.status} ok=${response.ok}`)

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData?.error?.message || `HTTP ${response.status}`)
      }

      if (!response.body) {
        throw new Error('No response body for streaming')
      }

      resetTimer()
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          resetTimer()
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          for (const line of lines) {
            const trimmed = line.trim()
            if (!trimmed || !trimmed.startsWith('data: ')) continue
            const data = trimmed.slice(6)
            if (data === '[DONE]') continue

            try {
              const parsed = JSON.parse(data)
              const delta = parsed.choices?.[0]?.delta?.content
              if (delta) {
                fullContent += delta
                onChunk?.(delta)
              }
            } catch {
              // Skip malformed JSON chunks
            }
          }
        }
      } finally {
        reader.releaseLock()
      }

      return {
        success: true,
        content: fullContent,
        provider: 'openai-compatible',
      }
    } catch (error) {
      const isAbort = error instanceof DOMException && error.name === 'AbortError'
      return {
        success: false,
        content: fullContent,
        error: timedOut
          ? `Timeout: sin actividad por ${Math.round(timeout / 1000)}s`
          : isAbort
            ? 'Generación cancelada'
            : error instanceof Error
              ? error.message
              : 'Error en servidor LLM',
        provider: 'openai-compatible',
      }
    } finally {
      clearTimeout(activityTimer)
      externalSignal?.removeEventListener('abort', onExternalAbort)
    }
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    // API key is optional for local servers but required by some
    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`
    }
    return headers
  }
}
