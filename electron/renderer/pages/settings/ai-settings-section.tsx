import { useState } from 'react'
import { BrainCircuit, ChevronDown, ChevronUp, Loader2, Sparkles, Zap } from 'lucide-react'
import {
  LOCAL_LLM_PRESETS,
  TOOL_CALL_QUALITY_CONFIG,
} from '../../../../shared/constants/ai.constants'
import type { AIProviderType, LocalLLMPreset } from '../../../../shared/types/ai.types'

interface AISettingsSectionProps {
  aiLoading: boolean
  activeProvider: AIProviderType
  setActiveProvider: (p: AIProviderType) => void
  geminiApiKey: string
  setGeminiApiKey: (k: string) => void
  geminiModel: string
  setGeminiModel: (m: string) => void
  localPreset: LocalLLMPreset
  onPresetChange: (p: LocalLLMPreset) => void
  localBaseUrl: string
  setLocalBaseUrl: (u: string) => void
  localModel: string
  setLocalModel: (m: string) => void
  localApiKey: string
  setLocalApiKey: (k: string) => void
  availableModels: string[]
  onTestConnection: () => void
  customJsonMode: boolean
  setCustomJsonMode: (v: boolean) => void
}

export function AISettingsSection({
  aiLoading,
  activeProvider,
  setActiveProvider,
  geminiApiKey,
  setGeminiApiKey,
  geminiModel,
  setGeminiModel,
  localPreset,
  onPresetChange,
  localBaseUrl,
  setLocalBaseUrl,
  localModel,
  setLocalModel,
  localApiKey,
  setLocalApiKey,
  availableModels,
  onTestConnection,
  customJsonMode,
  setCustomJsonMode,
}: AISettingsSectionProps) {
  const [showRecommended, setShowRecommended] = useState(false)
  const presetConfig = LOCAL_LLM_PRESETS[localPreset]
  const capabilities =
    localPreset === 'custom' && customJsonMode
      ? { supportsJsonMode: true, supportsJsonSchema: false }
      : presetConfig.capabilities

  return (
    <section className="bg-card border border-border rounded-lg p-6">
      <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
        <BrainCircuit className="w-5 h-5 text-primary" />
        Inteligencia Artificial
      </h2>

      {aiLoading ? (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          Cargando configuración...
        </div>
      ) : (
        <div className="space-y-4">
          {/* Provider selector */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">Proveedor</label>
            <select
              value={activeProvider}
              onChange={(e) => setActiveProvider(e.target.value as AIProviderType)}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="none">Desactivado</option>
              <option value="gemini">Google Gemini (cloud)</option>
              <option value="openai-compatible">LLM Local (Ollama, LM Studio, etc.)</option>
            </select>
            <p className="text-xs text-muted-foreground mt-1">
              La IA se usa para mapear automáticamente columnas al importar features
            </p>
          </div>

          {/* Gemini config */}
          {activeProvider === 'gemini' && (
            <div className="space-y-3 p-4 bg-muted/50 rounded-lg">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">
                  API Key de Gemini
                </label>
                <input
                  type="password"
                  value={geminiApiKey}
                  onChange={(e) => setGeminiApiKey(e.target.value)}
                  placeholder="AIza..."
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Obtén tu API key en{' '}
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline"
                  >
                    Google AI Studio
                  </a>
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Modelo</label>
                <select
                  value={geminiModel}
                  onChange={(e) => setGeminiModel(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="gemini-1.5-flash">Gemini 1.5 Flash (recomendado)</option>
                  <option value="gemini-1.5-pro">Gemini 1.5 Pro</option>
                  <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
                </select>
              </div>
            </div>
          )}

          {/* OpenAI-compatible config (Ollama, LM Studio, etc.) */}
          {activeProvider === 'openai-compatible' && (
            <div className="space-y-3 p-4 bg-muted/50 rounded-lg">
              {/* Preset selector */}
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Servidor</label>
                <div className="flex gap-2">
                  {(Object.keys(LOCAL_LLM_PRESETS) as LocalLLMPreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onPresetChange(preset)}
                      className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        localPreset === preset
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-background border border-border hover:bg-accent'
                      }`}
                    >
                      {LOCAL_LLM_PRESETS[preset].name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Capability badges */}
              {(capabilities.supportsJsonMode || capabilities.supportsJsonSchema) && (
                <div className="flex items-center gap-2">
                  {capabilities.supportsJsonSchema ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20">
                      <Sparkles className="w-3 h-3" />
                      JSON Schema
                    </span>
                  ) : capabilities.supportsJsonMode ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-500/10 text-blue-400 ring-1 ring-blue-500/20">
                      <Zap className="w-3 h-3" />
                      JSON mode
                    </span>
                  ) : null}
                  <span className="text-xs text-muted-foreground">
                    Copilot usa structured outputs para tool calling
                  </span>
                </div>
              )}

              {/* Base URL */}
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">URL Base</label>
                <input
                  type="text"
                  value={localBaseUrl}
                  onChange={(e) => setLocalBaseUrl(e.target.value)}
                  placeholder="http://127.0.0.1:11434/v1"
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {localPreset === 'ollama' && 'Asegúrate de que Ollama esté ejecutándose'}
                  {localPreset === 'lmstudio' && 'Inicia el servidor local en LM Studio'}
                  {localPreset === 'custom' &&
                    'Endpoint compatible con API OpenAI (/v1/chat/completions)'}
                </p>
              </div>

              {/* Model */}
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Modelo</label>
                {availableModels.length > 0 ? (
                  <select
                    value={localModel}
                    onChange={(e) => setLocalModel(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {availableModels.map((model) => (
                      <option key={model} value={model}>
                        {model}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={localModel}
                    onChange={(e) => setLocalModel(e.target.value)}
                    placeholder="llama3.2"
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  Prueba la conexión para detectar modelos disponibles
                </p>
              </div>

              {/* Recommended models */}
              {presetConfig.recommendedModels.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowRecommended(!showRecommended)}
                    className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showRecommended ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                    Modelos recomendados para tool calling
                  </button>
                  {showRecommended && (
                    <div className="mt-2 space-y-1">
                      {presetConfig.recommendedModels.map((model) => {
                        const quality = TOOL_CALL_QUALITY_CONFIG[model.toolCallQuality]
                        return (
                          <button
                            key={model.id}
                            type="button"
                            onClick={() => setLocalModel(model.id)}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors ${
                              localModel === model.id
                                ? 'bg-primary/10 text-primary ring-1 ring-primary/20'
                                : 'bg-background/50 hover:bg-accent text-foreground'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{model.name}</span>
                              <span className="text-xs text-muted-foreground">{model.size}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground">
                                {model.description}
                              </span>
                              <span className={`text-xs font-medium ${quality.color}`}>
                                {quality.label}
                              </span>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* API Key (optional) */}
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">
                  API Key <span className="text-muted-foreground font-normal">(opcional)</span>
                </label>
                <input
                  type="password"
                  value={localApiKey}
                  onChange={(e) => setLocalApiKey(e.target.value)}
                  placeholder="Solo si el servidor lo requiere"
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              {/* JSON mode toggle for custom preset */}
              {localPreset === 'custom' && (
                <div className="flex items-center justify-between py-2">
                  <div>
                    <span className="text-sm font-medium text-foreground">
                      Modo JSON estructurado
                    </span>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Activa si tu servidor soporta{' '}
                      <code className="text-xs">response_format: json_object</code>
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={customJsonMode}
                    onClick={() => setCustomJsonMode(!customJsonMode)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
                      customJsonMode ? 'bg-primary' : 'bg-zinc-600'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform mt-0.5 ${
                        customJsonMode ? 'translate-x-4 ml-0.5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Test connection button */}
          {activeProvider !== 'none' && (
            <button
              onClick={onTestConnection}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors flex items-center gap-2"
            >
              Probar conexión
            </button>
          )}
        </div>
      )}
    </section>
  )
}
