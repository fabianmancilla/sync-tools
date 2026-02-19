// AI Provider Types

export type AIProviderType = 'gemini' | 'openai-compatible' | 'none'

// Local LLM preset types
export type LocalLLMPreset = 'ollama' | 'lmstudio' | 'custom'

// Base provider config
export interface AIProviderConfigBase {
  type: AIProviderType
  enabled: boolean
}

// Gemini specific config
export interface GeminiConfig extends AIProviderConfigBase {
  type: 'gemini'
  apiKey: string
  model: string // default: 'gemini-1.5-flash'
}

// OpenAI-compatible config (Ollama, LM Studio, LocalAI, etc.)
export interface OpenAICompatibleConfig extends AIProviderConfigBase {
  type: 'openai-compatible'
  baseUrl: string // e.g., 'http://localhost:11434/v1' or 'http://localhost:1234/v1'
  model: string // e.g., 'llama3.2', 'mistral', 'local-model'
  apiKey?: string | null // Optional, some servers ignore it
  preset: LocalLLMPreset // 'ollama', 'lmstudio', 'custom'
}

// Disabled config
export interface DisabledAIConfig extends AIProviderConfigBase {
  type: 'none'
  enabled: false
}

// Union type for AI config
export type AIConfig = GeminiConfig | OpenAICompatibleConfig | DisabledAIConfig

// Full AI configuration (all providers)
export interface AIFullConfig {
  activeProvider: AIProviderType
  gemini: {
    apiKey: string | null
    model: string
  }
  openaiCompatible: {
    baseUrl: string
    model: string
    apiKey: string | null
    preset: LocalLLMPreset
    customJsonMode?: boolean
  }
}

// Streaming callback
export type AIStreamCallback = (chunk: string) => void

// Completion options
export interface AICompletionOptions {
  maxTokens?: number
  temperature?: number
  systemPrompt?: string
  timeout?: number // ms, default 60_000
  signal?: AbortSignal // external abort signal (e.g., window closed)
}

// Completion result
export interface AICompletionResult {
  success: boolean
  content: string
  error?: string
  provider: AIProviderType
  tokensUsed?: number
}

// Connection test result
export interface AIConnectionTestResult {
  success: boolean
  error?: string
  models?: string[] // Available models (for Ollama)
}

// Multimodal content types
export interface AITextContent {
  type: 'text'
  text: string
}

export interface AIImageContent {
  type: 'image'
  mimeType: string // e.g. 'image/png', 'image/jpeg'
  base64Data: string // raw base64 without data: prefix
}

export type AIMessageContent = string | Array<AITextContent | AIImageContent>

// Chat message for multi-turn conversations (copilot)
export interface AIChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: AIMessageContent
}

// Chat options (no systemPrompt — it's in the messages array)
export interface AIChatOptions {
  maxTokens?: number
  temperature?: number
  timeout?: number
  signal?: AbortSignal
  model?: string // Override model for this specific call
  responseFormat?: 'json_object' | 'json_schema'
  jsonSchema?: object // Only used with 'json_schema' mode
}

// Provider capabilities for structured outputs
export interface AIProviderCapabilities {
  supportsJsonMode: boolean // response_format: { type: "json_object" }
  supportsJsonSchema: boolean // response_format: { type: "json_schema", json_schema: {...} }
  supportsVision?: boolean // Can process image content in messages
}

// Deep test types
export type DeepTestStepId = 'connectivity' | 'prompt' | 'json-validation' | 'summary'

export interface AIDeepTestStep {
  id: DeepTestStepId
  status: 'pending' | 'running' | 'success' | 'error'
  detail?: string
  durationMs?: number
}

export interface AIDeepTestResult {
  success: boolean
  steps: AIDeepTestStep[]
  totalDurationMs: number
  models?: string[]
}

export interface AIDeepTestConfig {
  activeProvider: AIProviderType
  gemini?: { apiKey?: string; model?: string }
  openaiCompatible?: { baseUrl?: string; model?: string; apiKey?: string | null }
  skipConnectivity?: boolean
}
