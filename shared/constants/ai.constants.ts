import type { AIProviderCapabilities, LocalLLMPreset } from '../types/ai.types'

// Recommended model for a specific platform
export interface RecommendedModel {
  id: string // Model identifier (ollama pull name or LM Studio id)
  name: string // Display name
  description: string // Short description
  toolCallQuality: 'excellent' | 'good' | 'basic' // Tool calling capability level
  size: string // Parameter count ("8B", "1.2B", etc.)
}

// LLM preset configuration
export interface LLMPresetConfig {
  name: string
  baseUrl: string
  defaultModel: string
  capabilities: AIProviderCapabilities
  recommendedModels: RecommendedModel[]
}

export const LOCAL_LLM_PRESETS: Record<LocalLLMPreset, LLMPresetConfig> = {
  ollama: {
    name: 'Ollama',
    baseUrl: 'http://127.0.0.1:11434/v1',
    defaultModel: 'llama3.2',
    capabilities: { supportsJsonMode: true, supportsJsonSchema: false, supportsVision: false },
    recommendedModels: [
      {
        id: 'qwen3:8b',
        name: 'Qwen3 8B',
        description: 'Excelente para tool calling',
        toolCallQuality: 'excellent',
        size: '8B',
      },
      {
        id: 'xlam:8b',
        name: 'xLAM-2 8B FC-R',
        description: 'Especializado en function calling',
        toolCallQuality: 'excellent',
        size: '8B',
      },
      {
        id: 'qwen2.5-coder:7b',
        name: 'Qwen 2.5 Coder 7B',
        description: 'Bueno para código y herramientas',
        toolCallQuality: 'good',
        size: '7B',
      },
      {
        id: 'llama3.2',
        name: 'Llama 3.2 3B',
        description: 'Ligero, uso general',
        toolCallQuality: 'basic',
        size: '3B',
      },
    ],
  },
  lmstudio: {
    name: 'LM Studio',
    baseUrl: 'http://127.0.0.1:1234/v1',
    defaultModel: 'local-model',
    capabilities: { supportsJsonMode: false, supportsJsonSchema: false, supportsVision: false },
    recommendedModels: [
      {
        id: 'qwen3-8b',
        name: 'Qwen3 8B',
        description: 'Excelente para tool calling',
        toolCallQuality: 'excellent',
        size: '8B',
      },
      {
        id: 'xlam-2-8b-fc-r',
        name: 'xLAM-2 8B FC-R',
        description: 'Especializado en function calling',
        toolCallQuality: 'excellent',
        size: '8B',
      },
      {
        id: 'lfm2.5-1.2b',
        name: 'LFM 2.5 1.2B',
        description: 'Ultra ligero, rápido',
        toolCallQuality: 'basic',
        size: '1.2B',
      },
      {
        id: 'qwen2.5-coder-7b',
        name: 'Qwen 2.5 Coder 7B',
        description: 'Bueno para código y herramientas',
        toolCallQuality: 'good',
        size: '7B',
      },
    ],
  },
  custom: {
    name: 'Personalizado',
    baseUrl: '',
    defaultModel: '',
    capabilities: { supportsJsonMode: false, supportsJsonSchema: false },
    recommendedModels: [],
  },
}

// Tool call quality labels for UI
export const TOOL_CALL_QUALITY_CONFIG: Record<
  RecommendedModel['toolCallQuality'],
  { label: string; color: string }
> = {
  excellent: { label: 'Excelente', color: 'text-emerald-400' },
  good: { label: 'Bueno', color: 'text-blue-400' },
  basic: { label: 'Básico', color: 'text-zinc-400' },
}
