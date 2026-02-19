import { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Key,
  Moon,
  Sun,
  Bell,
  Shield,
  Loader2,
  CheckCircle2,
  XCircle,
  Layers,
  RotateCcw,
  Gift,
  Cpu,
  Save,
} from 'lucide-react'
import { toast } from 'sonner'
import { AISettingsSection } from './ai-settings-section'
const AIConnectionTestDialog = lazy(() =>
  import('./ai-connection-test-dialog').then((m) => ({ default: m.AIConnectionTestDialog }))
)
import { Button, Input, Label, Badge } from '../../components/ui'
import { Switch } from '../../components/ui/switch'
import { cn } from '../../lib/utils'
import { useChecklistStore } from '../../store/checklist.store'
import { AnnouncementCard } from '../../components/whats-new'
import { ANNOUNCEMENTS } from '../../../../shared/constants/whats-new.constants'
import type { Announcement } from '../../../../shared/constants/whats-new.constants'
import { useProjectStore } from '../../store/project.store'
import { useCopilotStore } from '../../store/copilot.store'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'
import type {
  AIProviderType,
  AIFullConfig,
  LocalLLMPreset,
} from '../../../../shared/types/ai.types'
import type { AppSettings, HITLMode, ThemeMode } from '../../../../shared/types/settings.types'

// Función para aplicar tema al documento
function applyThemeToDocument(newTheme: ThemeMode) {
  const root = document.documentElement
  if (newTheme === 'light') {
    root.classList.add('light')
    root.classList.remove('dark')
  } else {
    root.classList.add('dark')
    root.classList.remove('light')
  }
}

import { LOCAL_LLM_PRESETS } from '../../../../shared/constants/ai.constants'

export function SettingsPage() {
  const settingsNavigate = useNavigate()
  const { currentProject } = useProjectStore()

  function handleAnnouncementAction(announcement: Announcement) {
    if (!announcement.action) return
    if (announcement.action.route === '__copilot__') {
      useCopilotStore.getState().open()
      return
    }
    if (announcement.action.requiresProject && currentProject?.id) {
      settingsNavigate(`/projects/${currentProject.id}/${announcement.action.route}`)
    } else if (!announcement.action.requiresProject) {
      settingsNavigate(announcement.action.route)
    }
  }

  // AI Config State
  const [aiConfig, setAiConfig] = useState<AIFullConfig | null>(null)
  const [aiLoading, setAiLoading] = useState(true)
  const [availableModels, setAvailableModels] = useState<string[]>([])
  const [deepTestOpen, setDeepTestOpen] = useState(false)

  // Form state
  const [activeProvider, setActiveProvider] = useState<AIProviderType>('none')
  const [geminiApiKey, setGeminiApiKey] = useState('')
  const [geminiModel, setGeminiModel] = useState('gemini-1.5-flash')
  const [localPreset, setLocalPreset] = useState<LocalLLMPreset>('ollama')
  const [localBaseUrl, setLocalBaseUrl] = useState('http://127.0.0.1:11434/v1')
  const [localModel, setLocalModel] = useState('llama3.2')
  const [localApiKey, setLocalApiKey] = useState('')
  const [customJsonMode, setCustomJsonMode] = useState(false)

  // Save state
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState<boolean | null>(null)

  // App Settings state
  const [hitlMode, setHitlMode] = useState<HITLMode>('low-confidence')
  const [theme, setTheme] = useState<ThemeMode>('dark')
  const [notifyNewChanges, setNotifyNewChanges] = useState(true)
  const [notifySyncErrors, setNotifySyncErrors] = useState(true)
  const [notifySound, setNotifySound] = useState(false)
  const [mondayToken, setMondayToken] = useState('')
  const [githubToken, setGithubToken] = useState('')
  const [unlockAllNatures, setUnlockAllNatures] = useState(false)

  // Original values for dirty state detection
  const savedAppSettings = useRef<{
    hitlMode: HITLMode
    theme: ThemeMode
    notifyNewChanges: boolean
    notifySyncErrors: boolean
    notifySound: boolean
    mondayToken: string
    githubToken: string
    unlockAllNatures: boolean
  } | null>(null)

  const isDirty = useMemo(() => {
    // AI config dirty check
    const aiDirty = aiConfig
      ? activeProvider !== aiConfig.activeProvider ||
      geminiApiKey !== (aiConfig.gemini.apiKey || '') ||
      geminiModel !== aiConfig.gemini.model ||
      localPreset !== aiConfig.openaiCompatible.preset ||
      localBaseUrl !== aiConfig.openaiCompatible.baseUrl ||
      localModel !== aiConfig.openaiCompatible.model ||
      localApiKey !== (aiConfig.openaiCompatible.apiKey || '') ||
      customJsonMode !== (aiConfig.openaiCompatible.customJsonMode ?? false)
      : false

    // App settings dirty check
    const ref = savedAppSettings.current
    const settingsDirty = ref
      ? hitlMode !== ref.hitlMode ||
      theme !== ref.theme ||
      notifyNewChanges !== ref.notifyNewChanges ||
      notifySyncErrors !== ref.notifySyncErrors ||
      notifySound !== ref.notifySound ||
      mondayToken !== ref.mondayToken ||
      githubToken !== ref.githubToken ||
      unlockAllNatures !== ref.unlockAllNatures
      : false

    return aiDirty || settingsDirty
  }, [
    aiConfig,
    activeProvider,
    geminiApiKey,
    geminiModel,
    localPreset,
    localBaseUrl,
    localModel,
    localApiKey,
    customJsonMode,
    hitlMode,
    theme,
    notifyNewChanges,
    notifySyncErrors,
    notifySound,
    mondayToken,
    githubToken,
    unlockAllNatures,
  ])

  // Load all config on mount
  useEffect(() => {
    loadAIConfig()
    loadAppSettings()
  }, [])

  async function loadAppSettings() {
    try {
      const settings = await window.api.invoke<AppSettings>(IPC_CHANNELS.SETTINGS_GET)
      setHitlMode(settings.hitlMode)
      setTheme(settings.theme)
      setNotifyNewChanges(settings.notifications.newChanges)
      setNotifySyncErrors(settings.notifications.syncErrors)
      setNotifySound(settings.notifications.sound)
      setMondayToken(settings.integrations.mondayToken || '')
      setGithubToken(settings.integrations.githubToken || '')
      setUnlockAllNatures(settings.unlockAllNatures ?? false)
      savedAppSettings.current = {
        hitlMode: settings.hitlMode,
        theme: settings.theme,
        notifyNewChanges: settings.notifications.newChanges,
        notifySyncErrors: settings.notifications.syncErrors,
        notifySound: settings.notifications.sound,
        mondayToken: settings.integrations.mondayToken || '',
        githubToken: settings.integrations.githubToken || '',
        unlockAllNatures: settings.unlockAllNatures ?? false,
      }
    } catch (error) {
      console.error('Error loading app settings:', error)
    }
  }

  async function loadAIConfig() {
    try {
      const config = await window.api.invoke<AIFullConfig>(IPC_CHANNELS.AI_GET_CONFIG)
      setAiConfig(config)
      setActiveProvider(config.activeProvider)
      setGeminiApiKey(config.gemini.apiKey || '')
      setGeminiModel(config.gemini.model)
      // OpenAI-compatible config
      setLocalPreset(config.openaiCompatible.preset)
      setLocalBaseUrl(config.openaiCompatible.baseUrl)
      setLocalModel(config.openaiCompatible.model)
      setLocalApiKey(config.openaiCompatible.apiKey || '')
      setCustomJsonMode(config.openaiCompatible.customJsonMode ?? false)
    } catch (error) {
      console.error('Error loading AI config:', error)
    } finally {
      setAiLoading(false)
    }
  }

  async function saveAIConfig(): Promise<boolean> {
    try {
      const result = await window.api.invoke<{ success: boolean; error?: string }>(
        IPC_CHANNELS.AI_SET_CONFIG,
        {
          activeProvider,
          gemini: { apiKey: geminiApiKey, model: geminiModel },
          openaiCompatible: {
            baseUrl: localBaseUrl,
            model: localModel,
            apiKey: localApiKey || null,
            preset: localPreset,
            customJsonMode,
          },
        }
      )
      if (!result.success) {
        console.error('Error saving AI config:', result.error)
        return false
      }

      return true
    } catch (error) {
      console.error('Error saving AI config:', error)
      return false
    }
  }

  async function saveAppSettings(): Promise<boolean> {
    try {
      await window.api.invoke(IPC_CHANNELS.SETTINGS_SET, {
        hitlMode,
        theme,
        notifications: {
          newChanges: notifyNewChanges,
          syncErrors: notifySyncErrors,
          sound: notifySound,
        },
        integrations: {
          mondayToken: mondayToken || null,
          githubToken: githubToken || null,
        },
        unlockAllNatures,
      })
      return true
    } catch (error) {
      console.error('Error saving app settings:', error)
      return false
    }
  }

  async function handleSaveAll() {
    setSaving(true)
    setSaveSuccess(null)

    const [aiSuccess, settingsSuccess] = await Promise.all([saveAIConfig(), saveAppSettings()])

    const success = aiSuccess && settingsSuccess
    setSaveSuccess(success)
    setSaving(false)

    if (success) {
      setAiConfig({
        activeProvider,
        gemini: { apiKey: geminiApiKey || null, model: geminiModel },
        openaiCompatible: {
          baseUrl: localBaseUrl,
          model: localModel,
          apiKey: localApiKey || null,
          preset: localPreset,
          customJsonMode,
        },
      })
      savedAppSettings.current = {
        hitlMode,
        theme,
        notifyNewChanges,
        notifySyncErrors,
        notifySound,
        mondayToken,
        githubToken,
        unlockAllNatures,
      }
      setTimeout(() => setSaveSuccess(null), 3000)
    }
  }

  function getTemporaryAIConfig() {
    return {
      activeProvider,
      gemini: { apiKey: geminiApiKey, model: geminiModel },
      openaiCompatible: {
        baseUrl: localBaseUrl,
        model: localModel,
        apiKey: localApiKey || null,
      },
    }
  }

  function handlePresetChange(preset: LocalLLMPreset) {
    setLocalPreset(preset)
    if (preset !== 'custom') {
      const presetConfig = LOCAL_LLM_PRESETS[preset]
      setLocalBaseUrl(presetConfig.baseUrl)
      setLocalModel(presetConfig.defaultModel)
    }
    setAvailableModels([])
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-20">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Configuración</h1>
          <p className="text-muted-foreground mt-1">Ajustes de la aplicación, IA e integraciones</p>
        </div>

        <Button
          onClick={handleSaveAll}
          disabled={saving || !isDirty}
          className="shadow-md min-w-[140px]"
          size="lg"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
              Guardando...
            </>
          ) : (
            <>
              <Save className="w-4 h-4 mr-2" />
              Guardar Cambios
            </>
          )}
        </Button>
      </div>

      {isDirty && saveSuccess === null && (
        <div className="bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 px-4 py-2 rounded-lg text-sm font-medium flex items-center justify-center animate-in fade-in slide-in-from-top-2">
          ⚠ Tienes cambios sin guardar
        </div>
      )}

      {saveSuccess !== null && (
        <div
          className={cn(
            'px-4 py-2 rounded-lg text-sm font-medium flex items-center justify-center animate-in fade-in slide-in-from-top-2',
            saveSuccess
              ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
              : 'bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400'
          )}
        >
          {saveSuccess ? (
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Configuración guardada correctamente</span>
          ) : (
            <span className="flex items-center gap-2"><XCircle className="w-4 h-4" /> Error al guardar configuración</span>
          )}
        </div>
      )}


      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

        {/* Column 1: Core Settings & Appearance */}
        <div className="space-y-6">
          {/* Section: Appearance */}
          <section className="bg-card/50 border border-border/50 rounded-xl p-6 hover:border-primary/20 transition-colors shadow-sm">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Sun className="w-5 h-5 text-primary" />
              Apariencia
            </h2>
            <div className="bg-muted/50 p-1 rounded-lg flex">
              <button
                onClick={() => {
                  setTheme('light')
                  applyThemeToDocument('light')
                }}
                className={cn(
                  'flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md transition-all',
                  theme === 'light' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Sun className="w-4 h-4" /> Claro
              </button>
              <button
                onClick={() => {
                  setTheme('dark')
                  applyThemeToDocument('dark')
                }}
                className={cn(
                  'flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md transition-all',
                  theme === 'dark' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Moon className="w-4 h-4" /> Oscuro
              </button>
            </div>
          </section>

          {/* Section: HITL */}
          <section className="bg-card/50 border border-border/50 rounded-xl p-6 hover:border-primary/20 transition-colors shadow-sm">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" />
              Revisión Humana (HITL)
            </h2>
            <div className="space-y-3">
              {[
                { value: 'disabled' as HITLMode, title: 'Optimista', desc: 'No interrumpir' },
                { value: 'low-confidence' as HITLMode, title: 'Estándar', desc: 'Revisar baja confianza' },
                { value: 'always' as HITLMode, title: 'Estricto', desc: 'Revisar todo' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setHitlMode(opt.value)}
                  className={cn(
                    'w-full flex items-center gap-3 p-3 text-left rounded-lg border transition-all',
                    hitlMode === opt.value
                      ? 'border-primary/50 bg-primary/5 shadow-xs'
                      : 'border-border/60 hover:bg-muted/50'
                  )}
                >
                  <div className={cn("w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0", hitlMode === opt.value ? "border-primary" : "border-muted-foreground/30")}>
                    {hitlMode === opt.value && <div className="w-2 h-2 rounded-full bg-primary" />}
                  </div>
                  <div>
                    <div className="font-medium text-sm">{opt.title}</div>
                    <div className="text-xs text-muted-foreground">{opt.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Section: Notifications */}
          <section className="bg-card/50 border border-border/50 rounded-xl p-6 hover:border-primary/20 transition-colors shadow-sm">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Bell className="w-5 h-5 text-primary" />
              Notificaciones
            </h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm">Nuevos cambios</span>
                <Switch checked={notifyNewChanges} onCheckedChange={setNotifyNewChanges} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Errores de sync</span>
                <Switch checked={notifySyncErrors} onCheckedChange={setNotifySyncErrors} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Sonido</span>
                <Switch checked={notifySound} onCheckedChange={setNotifySound} />
              </div>
            </div>
          </section>
        </div>


        {/* Column 2: AI Settings (Takes full height in middle) */}
        <div className="space-y-6">
          <section className="bg-card/50 border border-border/50 rounded-xl p-6 hover:border-primary/20 transition-colors shadow-sm h-full">
            <div className="flex items-center gap-2 mb-6">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                <Cpu className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-semibold">Inteligencia Artificial</h2>
            </div>

            <AISettingsSection
              aiLoading={aiLoading}
              activeProvider={activeProvider}
              setActiveProvider={(p) => {
                setActiveProvider(p)
                setAvailableModels([])
              }}
              geminiApiKey={geminiApiKey}
              setGeminiApiKey={setGeminiApiKey}
              geminiModel={geminiModel}
              setGeminiModel={setGeminiModel}
              localPreset={localPreset}
              onPresetChange={handlePresetChange}
              localBaseUrl={localBaseUrl}
              setLocalBaseUrl={(u) => {
                setLocalBaseUrl(u)
                if (localPreset !== 'custom') setLocalPreset('custom')
              }}
              localModel={localModel}
              setLocalModel={setLocalModel}
              localApiKey={localApiKey}
              setLocalApiKey={setLocalApiKey}
              availableModels={availableModels}
              onTestConnection={() => setDeepTestOpen(true)}
              customJsonMode={customJsonMode}
              setCustomJsonMode={setCustomJsonMode}
            />
          </section>
        </div>


        {/* Column 3: Integrations & Extras */}
        <div className="space-y-6">
          {/* Integrations */}
          <section className="bg-card/50 border border-border/50 rounded-xl p-6 hover:border-primary/20 transition-colors shadow-sm">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Key className="w-5 h-5 text-primary" />
              Integraciones
            </h2>
            <div className="space-y-4">
              <div>
                <Label className="text-xs mb-1.5 block text-muted-foreground">Monday.com Token</Label>
                <Input
                  type="password"
                  value={mondayToken}
                  onChange={e => setMondayToken(e.target.value)}
                  placeholder="••••••••"
                  className="bg-background/50"
                />
              </div>
              <div>
                <Label className="text-xs mb-1.5 block text-muted-foreground">GitHub Token</Label>
                <Input
                  type="password"
                  value={githubToken}
                  onChange={e => setGithubToken(e.target.value)}
                  placeholder="ghp_••••••••"
                  className="bg-background/50"
                />
              </div>
            </div>
          </section>

          {/* Advanced / Reset */}
          <section className="bg-card/50 border border-border/50 rounded-xl p-6 hover:border-primary/20 transition-colors shadow-sm">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Layers className="w-5 h-5 text-primary" />
              Avanzado
            </h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-sm">
                  <div className="font-medium">Naturalezas</div>
                  <div className="text-xs text-muted-foreground">Desbloquear todas</div>
                </div>
                <Switch checked={unlockAllNatures} onCheckedChange={setUnlockAllNatures} />
              </div>

              <div className="pt-4 border-t border-border/50 space-y-2">
                <Button variant="outline" size="sm" className="w-full justify-start text-muted-foreground" onClick={() => {
                  useChecklistStore.getState().reset()
                  toast.success('Checklist reiniciado')
                }}>
                  <RotateCcw className="w-3.5 h-3.5 mr-2" /> Reiniciar Checklist
                </Button>
                <Button variant="outline" size="sm" className="w-full justify-start text-muted-foreground" onClick={async () => {
                  await window.api.invoke(IPC_CHANNELS.SETTINGS_SET, { dismissedOnboardingTooltips: [] })
                  toast.success('Tooltips reiniciados')
                }}>
                  <RotateCcw className="w-3.5 h-3.5 mr-2" /> Reiniciar Tooltips
                </Button>
              </div>
            </div>
          </section>

          {/* Changelog */}
          {ANNOUNCEMENTS.length > 0 && (
            <section className="bg-card/50 border border-border/50 rounded-xl p-6 hover:border-primary/20 transition-colors shadow-sm">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Gift className="w-5 h-5 text-primary" />
                Novedades
              </h2>
              <div className="space-y-3">
                {ANNOUNCEMENTS.slice(0, 2).map((announcement) => (
                  <AnnouncementCard
                    key={announcement.id}
                    announcement={announcement}
                    onAction={handleAnnouncementAction}
                  />
                ))}
              </div>
            </section>
          )}
        </div>

      </div>

      <Suspense fallback={null}>
        <AIConnectionTestDialog
          open={deepTestOpen}
          onOpenChange={setDeepTestOpen}
          config={getTemporaryAIConfig()}
          onConfigSaved={async (model, models) => {
            if (activeProvider === 'openai-compatible') {
              setLocalModel(model)
            } else if (activeProvider === 'gemini') {
              setGeminiModel(model)
            }
            setAvailableModels(models)

            const configToSave = {
              activeProvider,
              gemini: {
                apiKey: geminiApiKey,
                model: activeProvider === 'gemini' ? model : geminiModel,
              },
              openaiCompatible: {
                baseUrl: localBaseUrl,
                model: activeProvider === 'openai-compatible' ? model : localModel,
                apiKey: localApiKey || null,
                preset: localPreset,
                customJsonMode,
              },
            }
            try {
              const result = await window.api.invoke<{ success: boolean; error?: string }>(
                IPC_CHANNELS.AI_SET_CONFIG,
                configToSave
              )
              if (result.success) {
                setAiConfig({
                  ...configToSave,
                  gemini: { ...configToSave.gemini, apiKey: configToSave.gemini.apiKey || null },
                  openaiCompatible: { ...configToSave.openaiCompatible },
                })
                return true
              }
              return false
            } catch (err) {
              console.error('Error saving AI config from deep test:', err)
              return false
            }
          }}
        />
      </Suspense>
    </div>
  )
}
