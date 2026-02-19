import Store from 'electron-store'
import type {
  AIProviderType,
  AICompletionOptions,
  AICompletionResult,
  AIConnectionTestResult,
  AIFullConfig,
  LocalLLMPreset,
  AIStreamCallback,
  AIChatMessage,
  AIChatOptions,
  AIProviderCapabilities,
} from '../../../../shared/types/ai.types'
import { GeminiProvider } from './providers/gemini.provider'
import { OpenAICompatibleProvider } from './providers/openai-compatible.provider'

interface AIServiceStoreSchema {
  activeProvider: AIProviderType
}

const store = new Store<AIServiceStoreSchema>({
  name: 'sync-tools-ai',
  defaults: {
    activeProvider: 'none',
  },
})

type AIProvider = GeminiProvider | OpenAICompatibleProvider

export class AIService {
  private static instance: AIService | null = null
  private provider: AIProvider | null = null

  private constructor() {
    this.initializeProvider()
  }

  static getInstance(): AIService {
    if (!AIService.instance) {
      AIService.instance = new AIService()
    }
    return AIService.instance
  }

  private initializeProvider(): void {
    const activeType = store.get('activeProvider')

    switch (activeType) {
      case 'gemini':
        this.provider = new GeminiProvider()
        break
      case 'openai-compatible':
        this.provider = new OpenAICompatibleProvider()
        break
      default:
        this.provider = null
    }
  }

  // Static config methods
  static getActiveProvider(): AIProviderType {
    return store.get('activeProvider')
  }

  static setActiveProvider(type: AIProviderType): void {
    store.set('activeProvider', type)
    if (AIService.instance) {
      AIService.instance.initializeProvider()
    }
  }

  static getFullConfig(): AIFullConfig {
    return {
      activeProvider: store.get('activeProvider'),
      gemini: GeminiProvider.getConfig(),
      openaiCompatible: OpenAICompatibleProvider.getConfig(),
    }
  }

  static setFullConfig(
    config: Partial<{
      activeProvider: AIProviderType
      gemini: { apiKey?: string; model?: string }
      openaiCompatible: {
        baseUrl?: string
        model?: string
        apiKey?: string | null
        preset?: LocalLLMPreset
        customJsonMode?: boolean
      }
    }>
  ): void {
    if (config.activeProvider !== undefined) {
      store.set('activeProvider', config.activeProvider)
    }
    if (config.gemini) {
      GeminiProvider.setConfig(config.gemini)
    }
    if (config.openaiCompatible) {
      OpenAICompatibleProvider.setConfig(config.openaiCompatible)
    }
    // Reinitialize provider if config changed
    if (AIService.instance) {
      AIService.instance.initializeProvider()
    }
  }

  // Instance methods
  async isAvailable(): Promise<boolean> {
    if (!this.provider) return false
    return this.provider.isAvailable()
  }

  async complete(prompt: string, options?: AICompletionOptions): Promise<AICompletionResult> {
    if (!this.provider) {
      return {
        success: false,
        content: '',
        error: 'No hay proveedor de IA configurado',
        provider: 'none',
      }
    }
    return this.provider.complete(prompt, options)
  }

  async completeStream(
    prompt: string,
    options?: AICompletionOptions,
    onChunk?: AIStreamCallback
  ): Promise<AICompletionResult> {
    if (!this.provider) {
      return {
        success: false,
        content: '',
        error: 'No hay proveedor de IA configurado',
        provider: 'none',
      }
    }
    return this.provider.completeStream(prompt, options, onChunk)
  }

  async chatStream(
    messages: AIChatMessage[],
    options?: AIChatOptions,
    onChunk?: AIStreamCallback
  ): Promise<AICompletionResult> {
    if (!this.provider) {
      return {
        success: false,
        content: '',
        error: 'No hay proveedor de IA configurado',
        provider: 'none',
      }
    }
    return this.provider.chatStream(messages, options, onChunk)
  }

  async testConnection(): Promise<AIConnectionTestResult> {
    if (!this.provider) {
      return { success: false, error: 'No hay proveedor configurado' }
    }
    return this.provider.testConnection()
  }

  async getAvailableModels(): Promise<string[]> {
    if (!this.provider) return []
    return this.provider.getAvailableModels()
  }

  getProviderType(): AIProviderType {
    return this.provider?.type || 'none'
  }

  getProviderCapabilities(): AIProviderCapabilities {
    if (this.provider instanceof OpenAICompatibleProvider) {
      return OpenAICompatibleProvider.getCapabilities()
    }
    // Gemini always supports vision natively
    if (this.provider instanceof GeminiProvider) {
      return { supportsJsonMode: false, supportsJsonSchema: false, supportsVision: true }
    }
    return { supportsJsonMode: false, supportsJsonSchema: false }
  }
}

// Export singleton getter
export const getAIService = () => AIService.getInstance()
