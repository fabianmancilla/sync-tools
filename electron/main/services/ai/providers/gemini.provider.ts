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

/** Convert AIMessageContent to Gemini parts array */
function toGeminiParts(content: AIMessageContent): Array<Record<string, unknown>> {
  if (typeof content === 'string') return [{ text: content }]
  return content.map((part) => {
    if (part.type === 'text') return { text: part.text }
    return { inline_data: { mime_type: part.mimeType, data: part.base64Data } }
  })
}

/** Extract text-only content as string */
function textOnly(content: AIMessageContent): string {
  if (typeof content === 'string') return content
  return content
    .filter((p) => p.type === 'text')
    .map((p) => (p as { text: string }).text)
    .join('\n')
}

interface GeminiStoreSchema {
  apiKey: string | null
  model: string
}

const store = new Store<GeminiStoreSchema>({
  name: 'sync-tools-ai-gemini',
  defaults: {
    apiKey: null,
    model: 'gemini-1.5-flash',
  },
})

export class GeminiProvider {
  readonly type = 'gemini' as const
  private apiKey: string
  private model: string
  private apiUrl = 'https://generativelanguage.googleapis.com/v1beta'

  constructor(config?: { apiKey?: string; model?: string }) {
    this.apiKey = config?.apiKey || store.get('apiKey') || ''
    this.model = config?.model || store.get('model') || 'gemini-1.5-flash'
  }

  // Static methods for config management
  static setConfig(config: { apiKey?: string; model?: string }): void {
    if (config.apiKey !== undefined) {
      store.set('apiKey', config.apiKey)
    }
    if (config.model) {
      store.set('model', config.model)
    }
  }

  static getConfig(): GeminiStoreSchema {
    return {
      apiKey: store.get('apiKey'),
      model: store.get('model'),
    }
  }

  static hasApiKey(): boolean {
    return !!store.get('apiKey')
  }

  static clearConfig(): void {
    store.set('apiKey', null)
  }

  async isAvailable(): Promise<boolean> {
    return !!this.apiKey
  }

  async testConnection(): Promise<AIConnectionTestResult> {
    if (!this.apiKey) {
      return { success: false, error: 'API key no configurada' }
    }

    try {
      const models = await this.getAvailableModels()
      if (models.length > 0) {
        return { success: true, models }
      }
      return { success: false, error: 'No se encontraron modelos disponibles' }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error desconocido',
      }
    }
  }

  async getAvailableModels(): Promise<string[]> {
    if (!this.apiKey) return []

    try {
      const response = await fetch(`${this.apiUrl}/models`, {
        headers: { 'x-goog-api-key': this.apiKey },
        signal: AbortSignal.timeout(10_000),
      })

      if (!response.ok) return []

      const data = await response.json()
      return (data.models || [])
        .filter((m: { supportedGenerationMethods?: string[] }) =>
          m.supportedGenerationMethods?.includes('generateContent')
        )
        .map((m: { name: string }) => m.name.replace('models/', ''))
    } catch {
      return []
    }
  }

  async complete(prompt: string, options?: AICompletionOptions): Promise<AICompletionResult> {
    if (!this.apiKey) {
      return {
        success: false,
        content: '',
        error: 'API key de Gemini no configurada',
        provider: 'gemini',
      }
    }

    try {
      const timeout = options?.timeout ?? 60_000

      const body: Record<string, unknown> = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: options?.maxTokens || 2048,
          temperature: options?.temperature ?? 0.3,
        },
      }

      if (options?.systemPrompt) {
        body.system_instruction = { parts: [{ text: options.systemPrompt }] }
      }

      const response = await fetch(`${this.apiUrl}/models/${this.model}:generateContent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        signal: AbortSignal.timeout(timeout),
        body: JSON.stringify(body),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMessage = errorData?.error?.message || `Error HTTP ${response.status}`
        throw new Error(errorMessage)
      }

      const data = await response.json()
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text || ''

      return {
        success: true,
        content,
        provider: 'gemini',
        tokensUsed: data.usageMetadata?.totalTokenCount,
      }
    } catch (error) {
      const isTimeout = error instanceof DOMException && error.name === 'TimeoutError'
      return {
        success: false,
        content: '',
        error: isTimeout
          ? `Timeout: Gemini no respondió en ${Math.round((options?.timeout ?? 60_000) / 1000)}s`
          : error instanceof Error
            ? error.message
            : 'Error en Gemini API',
        provider: 'gemini',
      }
    }
  }

  async completeStream(
    prompt: string,
    options?: AICompletionOptions,
    onChunk?: AIStreamCallback
  ): Promise<AICompletionResult> {
    if (!this.apiKey) {
      return {
        success: false,
        content: '',
        error: 'API key de Gemini no configurada',
        provider: 'gemini',
      }
    }

    const timeout = options?.timeout ?? 60_000
    const controller = new AbortController()

    // Link external signal (e.g., window closed)
    const externalSignal = options?.signal
    if (externalSignal?.aborted) {
      return { success: false, content: '', error: 'Cancelado', provider: 'gemini' }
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
      const body: Record<string, unknown> = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: options?.maxTokens || 2048,
          temperature: options?.temperature ?? 0.3,
        },
      }

      if (options?.systemPrompt) {
        body.system_instruction = { parts: [{ text: options.systemPrompt }] }
      }

      const response = await fetch(
        `${this.apiUrl}/models/${this.model}:streamGenerateContent?alt=sse`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': this.apiKey,
          },
          signal: controller.signal,
          body: JSON.stringify(body),
        }
      )

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData?.error?.message || `Error HTTP ${response.status}`)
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

            try {
              const parsed = JSON.parse(trimmed.slice(6))
              const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text
              if (text) {
                fullContent += text
                onChunk?.(text)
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
        provider: 'gemini',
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
              : 'Error en Gemini API',
        provider: 'gemini',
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
    if (!this.apiKey) {
      return {
        success: false,
        content: '',
        error: 'API key de Gemini no configurada',
        provider: 'gemini',
      }
    }

    const timeout = options?.timeout ?? 60_000
    const controller = new AbortController()

    const externalSignal = options?.signal
    if (externalSignal?.aborted) {
      return { success: false, content: '', error: 'Cancelado', provider: 'gemini' }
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
      const body: Record<string, unknown> = {
        generationConfig: {
          maxOutputTokens: options?.maxTokens || 4096,
          temperature: options?.temperature ?? 0.3,
        },
      }

      // Extract system message → system_instruction
      const systemMsg = messages.find((m) => m.role === 'system')
      if (systemMsg) {
        body.system_instruction = { parts: [{ text: textOnly(systemMsg.content) }] }
      }

      // Map conversation messages (assistant → model for Gemini) with multimodal support
      const contents = messages
        .filter((m) => m.role !== 'system')
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: toGeminiParts(m.content),
        }))
      body.contents = contents

      const modelToUse = options?.model || this.model

      const response = await fetch(
        `${this.apiUrl}/models/${modelToUse}:streamGenerateContent?alt=sse`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': this.apiKey,
          },
          signal: controller.signal,
          body: JSON.stringify(body),
        }
      )

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData?.error?.message || `Error HTTP ${response.status}`)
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

            try {
              const parsed = JSON.parse(trimmed.slice(6))
              const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text
              if (text) {
                fullContent += text
                onChunk?.(text)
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
        provider: 'gemini',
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
              : 'Error en Gemini API',
        provider: 'gemini',
      }
    } finally {
      clearTimeout(activityTimer)
      externalSignal?.removeEventListener('abort', onExternalAbort)
    }
  }
}
