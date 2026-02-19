import { useState, useCallback } from 'react'
import { IPC_CHANNELS } from '@shared/constants/ipc-channels'
import type {
  ImportSourceType,
  ImportSource,
  ParseResult,
  ParsedFeature,
  ImportOptions,
  ImportResult,
  ImportProgress,
  SelectImportFileResult,
} from '@shared/types'
import type {
  HierarchyNode,
  CsvAnalysisResult,
  ImportConfiguration,
  AnalysisStage,
} from '@shared/types/classifier.types'
import type { AIFullConfig } from '@shared/types/ai.types'

export type ImportStep = 'select' | 'configure' | 'preview' | 'importing' | 'result'

export interface NatureInferenceStats {
  total: number
  alreadySet: number
  heuristicInferred: number
  aiInferred: number
  unchanged: number
}

interface UseImportState {
  step: ImportStep
  source: ImportSource | null
  csvAnalysis: CsvAnalysisResult | null
  analysisStage: AnalysisStage
  importConfig: ImportConfiguration | null
  hierarchyPreview: HierarchyNode[]
  parseResult: ParseResult | null
  importResult: ImportResult | null
  importProgress: ImportProgress | null
  inferringNatures: boolean
  natureInferenceStats: NatureInferenceStats | null
  aiAvailable: boolean
  useAIForInference: boolean
  cancelling: boolean
  loading: boolean
  error: string | null
}

const initialState: UseImportState = {
  step: 'select',
  source: null,
  csvAnalysis: null,
  analysisStage: 'idle',
  importConfig: null,
  hierarchyPreview: [],
  parseResult: null,
  importResult: null,
  importProgress: null,
  inferringNatures: false,
  natureInferenceStats: null,
  aiAvailable: false,
  useAIForInference: false,
  cancelling: false,
  loading: false,
  error: null,
}

export function useImport(projectId: string) {
  const [state, setState] = useState<UseImportState>(initialState)

  const reset = useCallback(() => {
    setState(initialState)
  }, [])

  const selectFile = useCallback(async (sourceType: ImportSourceType) => {
    setState((prev) => ({ ...prev, loading: true, error: null, analysisStage: 'idle' }))

    // Pequeño delay para permitir que React renderice el estado de loading
    // antes de que el diálogo nativo del sistema bloquee la UI
    await new Promise((resolve) => setTimeout(resolve, 50))

    try {
      const result: SelectImportFileResult = await window.api.invoke(
        IPC_CHANNELS.SYSTEM_SELECT_FILE,
        sourceType
      )

      if (result.canceled || !result.path || !result.type) {
        setState((prev) => ({ ...prev, loading: false }))
        return false
      }

      const source: ImportSource = {
        type: result.type,
        path: result.path,
      }

      // Para CSV, usar flujo unificado con análisis de IA
      if (result.type === 'csv') {
        setState((prev) => ({
          ...prev,
          source,
          analysisStage: 'reading',
        }))

        // Escuchar eventos de progreso del análisis
        const unsubStage = window.api.on(
          IPC_CHANNELS.IMPORT_ANALYSIS_STAGE,
          (...args: unknown[]) => {
            const stage = args[0] as AnalysisStage
            setState((prev) => ({ ...prev, analysisStage: stage }))
          }
        )

        try {
          const analysisResult = await window.api.invoke<CsvAnalysisResult>(
            IPC_CHANNELS.IMPORT_ANALYZE_CSV,
            result.path
          )

          if (!analysisResult.success) {
            setState((prev) => ({
              ...prev,
              loading: false,
              analysisStage: 'error',
              error: analysisResult.error || 'Error analizando CSV',
            }))
            return false
          }

          // Detectar si la IA está configurada
          let aiIsConfigured = analysisResult.aiUsed
          if (!aiIsConfigured) {
            try {
              const aiConfig = await window.api.invoke<AIFullConfig>(IPC_CHANNELS.AI_GET_CONFIG)
              aiIsConfigured = aiConfig.activeProvider !== 'none'
            } catch {
              // Si falla, asumir sin IA
            }
          }

          setState((prev) => ({
            ...prev,
            step: 'configure',
            source,
            csvAnalysis: analysisResult,
            hierarchyPreview: analysisResult.hierarchyPreview,
            analysisStage: 'complete',
            aiAvailable: aiIsConfigured,
            useAIForInference: aiIsConfigured,
            loading: false,
          }))

          return true
        } finally {
          unsubStage()
        }
      }

      // Para otros tipos, parsear directamente e ir a preview
      const parseResult: ParseResult = await window.api.invoke(IPC_CHANNELS.IMPORT_PARSE, source)

      setState((prev) => ({
        ...prev,
        step: 'preview',
        source,
        parseResult,
        loading: false,
        error: parseResult.success ? null : (parseResult.errors[0] ?? 'Error desconocido'),
      }))

      return parseResult.success
    } catch (err) {
      setState((prev) => ({
        ...prev,
        loading: false,
        analysisStage: 'error',
        error: err instanceof Error ? err.message : 'Error seleccionando archivo',
      }))
      return false
    }
  }, [])

  const applyConfiguration = useCallback(
    async (config: ImportConfiguration) => {
      if (!state.source) return false

      setState((prev) => ({ ...prev, loading: true, error: null, importConfig: config }))

      try {
        const parseResult: ParseResult = await window.api.invoke(
          IPC_CHANNELS.IMPORT_PARSE_WITH_CONFIG,
          state.source.path,
          config
        )

        if (!parseResult.success) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: parseResult.errors[0] ?? 'Error parseando archivo',
          }))
          return false
        }

        // Inferir naturalezas para features que no la tienen
        const needsInference = parseResult.features.some((f) => !f.nature)
        let natureStats: NatureInferenceStats | null = null

        if (needsInference) {
          setState((prev) => ({ ...prev, inferringNatures: true }))

          const unsubProgress = window.api.on(
            IPC_CHANNELS.IMPORT_INFER_NATURES_PROGRESS,
            () => {} // Progreso silencioso por ahora
          )

          try {
            const inferResult = await window.api.invoke<{
              features: ParsedFeature[]
              stats: NatureInferenceStats
            }>(IPC_CHANNELS.IMPORT_INFER_NATURES, parseResult.features, !state.useAIForInference)

            parseResult.features = inferResult.features
            natureStats = inferResult.stats
          } catch {
            // Si falla la inferencia, continuar sin ella
          } finally {
            unsubProgress()
          }
        }

        setState((prev) => ({
          ...prev,
          step: 'preview',
          importConfig: config,
          parseResult,
          inferringNatures: false,
          natureInferenceStats: natureStats,
          loading: false,
          error: null,
        }))

        return true
      } catch (err) {
        setState((prev) => ({
          ...prev,
          loading: false,
          inferringNatures: false,
          error: err instanceof Error ? err.message : 'Error aplicando configuración',
        }))
        return false
      }
    },
    [state.source, state.useAIForInference]
  )

  const setUseAIForInference = useCallback((value: boolean) => {
    setState((prev) => ({ ...prev, useAIForInference: value }))
  }, [])

  const regenerateHierarchyPreview = useCallback(
    async (classifierColumns: string[]): Promise<HierarchyNode[]> => {
      if (!state.source) return []

      try {
        const result = await window.api.invoke<{
          success: boolean
          preview: HierarchyNode[]
          error?: string
        }>(IPC_CHANNELS.IMPORT_REGENERATE_PREVIEW, state.source.path, classifierColumns)

        if (result.success) {
          setState((prev) => ({
            ...prev,
            hierarchyPreview: result.preview,
          }))
          return result.preview
        }
        return []
      } catch {
        return []
      }
    },
    [state.source]
  )

  const executeImport = useCallback(
    async (features: ParsedFeature[], options: ImportOptions) => {
      setState((prev) => ({
        ...prev,
        step: 'importing',
        loading: true,
        error: null,
        importProgress: null,
        cancelling: false,
      }))

      const unsubscribe = window.api.on(IPC_CHANNELS.IMPORT_PROGRESS, (...args: unknown[]) => {
        const progress = args[0] as ImportProgress
        setState((prev) => ({ ...prev, importProgress: progress }))
      })

      try {
        const result: ImportResult = await window.api.invoke(
          IPC_CHANNELS.IMPORT_EXECUTE,
          projectId,
          features,
          options
        )

        setState((prev) => ({
          ...prev,
          step: 'result',
          importResult: result,
          importProgress: null,
          loading: false,
          error: !result.success && result.errors.length === 0 ? 'Error en importación' : null,
        }))

        return result
      } catch (err) {
        setState((prev) => ({
          ...prev,
          step: 'result',
          importProgress: null,
          loading: false,
          error: err instanceof Error ? err.message : 'Error ejecutando importación',
        }))
        return null
      } finally {
        unsubscribe()
      }
    },
    [projectId]
  )

  const retryFailed = useCallback(() => {
    setState((prev) => {
      if (!prev.importResult?.errors.length) return prev

      const failedFeatures = prev.importResult.errors.map((e) => e.originalData)
      return {
        ...prev,
        step: 'preview' as const,
        parseResult: prev.parseResult
          ? {
              ...prev.parseResult,
              features: failedFeatures,
              warnings: [],
              errors: [],
            }
          : {
              success: true,
              features: failedFeatures,
              warnings: [],
              errors: [],
              sourceInfo: { type: 'csv' as const, path: '', parsedAt: new Date().toISOString() },
            },
        importResult: null,
        error: null,
      }
    })
  }, [])

  const cancelImport = useCallback(async () => {
    setState((prev) => ({ ...prev, cancelling: true }))
    try {
      await window.api.invoke(IPC_CHANNELS.IMPORT_CANCEL)
    } catch {
      // Si falla el cancel, el import seguirá y terminará normalmente
    }
  }, [])

  const discardImport = useCallback(async () => {
    const featureIds = state.importResult?.featureIds
    if (!featureIds?.length) return

    setState((prev) => ({ ...prev, loading: true }))
    try {
      await window.api.invoke(IPC_CHANNELS.IMPORT_DISCARD, projectId, featureIds)
      setState((prev) => ({
        ...prev,
        loading: false,
        importResult: prev.importResult
          ? {
              ...prev.importResult,
              imported: 0,
              importedFeatures: 0,
              createdContainers: 0,
              featureIds: [],
            }
          : null,
      }))
    } catch (err) {
      setState((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : 'Error descartando importación',
      }))
    }
  }, [projectId, state.importResult?.featureIds])

  const goBack = useCallback(() => {
    setState((prev) => {
      if (prev.step === 'configure') {
        return { ...initialState }
      }
      if (prev.step === 'preview') {
        if (prev.csvAnalysis) {
          return { ...prev, step: 'configure' as const, parseResult: null, importConfig: null }
        }
        return { ...initialState }
      }
      if (prev.step === 'result') {
        return { ...prev, step: 'preview' as const, importResult: null }
      }
      return prev
    })
  }, [])

  return {
    ...state,
    selectFile,
    applyConfiguration,
    regenerateHierarchyPreview,
    executeImport,
    cancelImport,
    discardImport,
    retryFailed,
    goBack,
    reset,
    setUseAIForInference,
    inferringNatures: state.inferringNatures,
    natureInferenceStats: state.natureInferenceStats,
  }
}
