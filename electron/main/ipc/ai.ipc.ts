import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { safeHandle } from './ipc-wrapper'
import { AIService } from '../services/ai/ai.service'
import { GeminiProvider } from '../services/ai/providers/gemini.provider'
import { OpenAICompatibleProvider } from '../services/ai/providers/openai-compatible.provider'
import type {
  AIProviderType,
  AIFullConfig,
  AIConnectionTestResult,
  AIDeepTestStep,
  AIDeepTestResult,
  AIDeepTestConfig,
  LocalLLMPreset,
} from '../../../shared/types/ai.types'
import { CsvAnalyzerService } from '../services/ai/csv-analyzer.service'

export function registerAIHandlers(ipcMain: IpcMain) {
  // Obtener configuración actual de todos los proveedores
  safeHandle(ipcMain, IPC_CHANNELS.AI_GET_CONFIG, async (): Promise<AIFullConfig> => {
    return AIService.getFullConfig()
  })

  // Guardar configuración
  safeHandle(
    ipcMain,
    IPC_CHANNELS.AI_SET_CONFIG,
    async (
      _event,
      config: Partial<{
        activeProvider: AIProviderType
        gemini: { apiKey?: string; model?: string }
        openaiCompatible: {
          baseUrl?: string
          model?: string
          apiKey?: string | null
          preset?: LocalLLMPreset
        }
      }>
    ): Promise<{ success: boolean; error?: string }> => {
      try {
        AIService.setFullConfig(config)
        return { success: true }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error al guardar configuración de IA',
        }
      }
    }
  )

  // Probar conexión (con config temporal o del singleton)
  safeHandle(
    ipcMain,
    IPC_CHANNELS.AI_TEST_CONNECTION,
    async (
      _event,
      tempConfig?: {
        activeProvider: AIProviderType
        gemini?: { apiKey?: string; model?: string }
        openaiCompatible?: { baseUrl?: string; model?: string; apiKey?: string | null }
      }
    ): Promise<AIConnectionTestResult> => {
      // Si hay config temporal, crear provider efímero sin persistir
      if (tempConfig) {
        const providerType = tempConfig.activeProvider

        if (providerType === 'gemini' && tempConfig.gemini?.apiKey) {
          const provider = new GeminiProvider({
            apiKey: tempConfig.gemini.apiKey,
            model: tempConfig.gemini.model,
          })
          return provider.testConnection()
        }

        if (providerType === 'openai-compatible' && tempConfig.openaiCompatible?.baseUrl) {
          const provider = new OpenAICompatibleProvider({
            baseUrl: tempConfig.openaiCompatible.baseUrl,
            model: tempConfig.openaiCompatible.model,
            apiKey: tempConfig.openaiCompatible.apiKey,
          })
          return provider.testConnection()
        }

        return { success: false, error: 'Configuración de proveedor incompleta' }
      }

      // Sin config temporal: usar singleton
      const aiService = AIService.getInstance()
      return aiService.testConnection()
    }
  )

  // Prueba profunda: conectividad + prompt real + validación JSON
  // Emite AI_DEEP_TEST_STEP por cada paso completado para progreso en tiempo real
  safeHandle(
    ipcMain,
    IPC_CHANNELS.AI_DEEP_TEST,
    async (event, tempConfig: AIDeepTestConfig): Promise<AIDeepTestResult> => {
      const steps: AIDeepTestStep[] = [
        { id: 'connectivity', status: 'pending' },
        { id: 'prompt', status: 'pending' },
        { id: 'json-validation', status: 'pending' },
      ]
      const totalStart = Date.now()

      // Obtener webContents del sender para streaming de pasos
      const sender = event.sender
      function emitStep(step: AIDeepTestStep) {
        try {
          sender.send(IPC_CHANNELS.AI_DEEP_TEST_STEP, step)
        } catch {
          // Sender destroyed (dialog cerrado), ignorar
        }
      }

      // Crear provider efímero
      let provider: GeminiProvider | OpenAICompatibleProvider | null = null
      const providerType = tempConfig.activeProvider

      if (providerType === 'gemini' && tempConfig.gemini?.apiKey) {
        provider = new GeminiProvider({
          apiKey: tempConfig.gemini.apiKey,
          model: tempConfig.gemini.model,
        })
      } else if (providerType === 'openai-compatible' && tempConfig.openaiCompatible?.baseUrl) {
        provider = new OpenAICompatibleProvider({
          baseUrl: tempConfig.openaiCompatible.baseUrl,
          model: tempConfig.openaiCompatible.model,
          apiKey: tempConfig.openaiCompatible.apiKey,
        })
      }

      let detectedModels: string[] = []

      if (!provider) {
        steps[0] = {
          id: 'connectivity',
          status: 'error',
          detail: 'Configuración de proveedor incompleta',
        }
        emitStep(steps[0])
        return {
          success: false,
          steps,
          totalDurationMs: Date.now() - totalStart,
          models: detectedModels,
        }
      }

      // Paso 1: Conectividad (saltar si skipConnectivity)
      if (tempConfig.skipConnectivity) {
        steps[0] = {
          id: 'connectivity',
          status: 'success',
          durationMs: 0,
          detail: 'Verificado previamente',
        }
        emitStep(steps[0])
      } else {
        emitStep({ id: 'connectivity', status: 'running' })
        const step1Start = Date.now()
        try {
          const testResult = await provider.testConnection()
          if (!testResult.success) throw new Error(testResult.error || 'Servidor no responde')
          detectedModels = testResult.models ?? []
          const modelCount = detectedModels.length
          steps[0] = {
            id: 'connectivity',
            status: 'success',
            durationMs: Date.now() - step1Start,
            detail: modelCount > 0 ? `${modelCount} modelos disponibles` : 'Servidor conectado',
          }
          emitStep(steps[0])
        } catch (err) {
          steps[0] = {
            id: 'connectivity',
            status: 'error',
            durationMs: Date.now() - step1Start,
            detail: err instanceof Error ? err.message : String(err),
          }
          emitStep(steps[0])
          return {
            success: false,
            steps,
            totalDurationMs: Date.now() - totalStart,
            models: detectedModels,
          }
        }
      }

      // Paso 2: Envío de prompt mini CSV (simplificado — P9)
      const miniPrompt = `Clasifica estas 2 columnas CSV. RESPONDE SOLO JSON.

COLUMNAS:
- "módulo": 3 únicos, ej: [Auth, Payments]
- "feature": 5 únicos, ej: [Login, Checkout]

RESPONDE SOLO con JSON:
{"columns":[{"csvColumn":"módulo","mapping":"classifier","confidence":0.9},{"csvColumn":"feature","mapping":"name","confidence":0.9}],"overallConfidence":0.9}`

      emitStep({ id: 'prompt', status: 'running' })
      const step2Start = Date.now()
      let aiContent = ''
      try {
        const result = await provider.complete(miniPrompt, {
          temperature: 0.2,
          maxTokens: 512,
          timeout: 120_000,
        })
        const promptDuration = Date.now() - step2Start

        if (!result.success) throw new Error(result.error || 'Sin respuesta del modelo')
        aiContent = result.content

        steps[1] = {
          id: 'prompt',
          status: 'success',
          durationMs: promptDuration,
          detail: `Respuesta en ${(promptDuration / 1000).toFixed(1)}s${result.tokensUsed ? ` (${result.tokensUsed} tokens)` : ''}`,
        }
        emitStep(steps[1])
      } catch (err) {
        steps[1] = {
          id: 'prompt',
          status: 'error',
          durationMs: Date.now() - step2Start,
          detail: err instanceof Error ? err.message : String(err),
        }
        emitStep(steps[1])
        return {
          success: false,
          steps,
          totalDurationMs: Date.now() - totalStart,
          models: detectedModels,
        }
      }

      // Paso 3: Validación JSON
      emitStep({ id: 'json-validation', status: 'running' })
      const step3Start = Date.now()
      try {
        const parsed = CsvAnalyzerService.extractJSON(aiContent)
        const columnCount = Array.isArray(parsed.columns) ? parsed.columns.length : 0

        if (columnCount === 0) {
          throw new Error('La respuesta no contiene columnas clasificadas')
        }

        const confidence =
          typeof parsed.overallConfidence === 'number' ? parsed.overallConfidence : null
        steps[2] = {
          id: 'json-validation',
          status: 'success',
          durationMs: Date.now() - step3Start,
          detail: `${columnCount} columnas clasificadas${confidence !== null ? `, confianza ${Math.round(confidence * 100)}%` : ''}`,
        }
        emitStep(steps[2])
      } catch (err) {
        steps[2] = {
          id: 'json-validation',
          status: 'error',
          durationMs: Date.now() - step3Start,
          detail: err instanceof Error ? err.message : String(err),
        }
        emitStep(steps[2])
        return {
          success: false,
          steps,
          totalDurationMs: Date.now() - totalStart,
          models: detectedModels,
        }
      }

      return {
        success: true,
        steps,
        totalDurationMs: Date.now() - totalStart,
        models: detectedModels,
      }
    }
  )

  // Obtener modelos disponibles (para servidores OpenAI-compatible)
  safeHandle(
    ipcMain,
    IPC_CHANNELS.AI_GET_AVAILABLE_MODELS,
    async (): Promise<{ success: boolean; models: string[]; error?: string }> => {
      try {
        const aiService = AIService.getInstance()
        const models = await aiService.getAvailableModels()
        return { success: true, models }
      } catch (error) {
        return {
          success: false,
          models: [],
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )
}
