import { useCallback, useState } from 'react'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import type {
  HomologationReport,
  HomologationApplyResult,
  HomologationBulkApplyResult,
  HomologationAnalyzeParams,
  HomologationApplyParams,
  HomologationBulkApplyParams,
  HomologationAction,
} from '../../../shared/types/homologation.types'

interface AnalyzeResponse {
  success: boolean
  report?: HomologationReport
  error?: string
}

interface ApplyResponse {
  success: boolean
  result?: HomologationApplyResult
  error?: string
}

interface BulkApplyResponse {
  success: boolean
  result?: HomologationBulkApplyResult
  error?: string
}

interface ReportResponse {
  success: boolean
  report?: HomologationReport | null
  error?: string
}

/**
 * Hook para funcionalidad de homologación
 */
export function useHomologation(projectId: string | null) {
  const [report, setReport] = useState<HomologationReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Analizar y obtener sugerencias
  const analyze = useCallback(
    async (options?: Partial<Omit<HomologationAnalyzeParams, 'projectId'>>) => {
      if (!projectId) return null

      setAnalyzing(true)
      setError(null)

      try {
        const params: HomologationAnalyzeParams = {
          projectId,
          includeLinked: options?.includeLinked ?? false,
          minConfidence: options?.minConfidence ?? 0,
        }

        const response = await window.api.invoke<AnalyzeResponse>(
          IPC_CHANNELS.HOMOLOGATION_ANALYZE,
          params
        )

        if (response.success && response.report) {
          setReport(response.report)
          return response.report
        } else {
          setError(response.error || 'Error al analizar')
          return null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Error desconocido'
        setError(errorMsg)
        return null
      } finally {
        setAnalyzing(false)
      }
    },
    [projectId]
  )

  // Cargar último reporte sin re-analizar
  const loadReport = useCallback(async () => {
    if (!projectId) return null

    setLoading(true)
    setError(null)

    try {
      const response = await window.api.invoke<ReportResponse>(
        IPC_CHANNELS.HOMOLOGATION_GET_REPORT,
        projectId
      )

      if (response.success) {
        setReport(response.report || null)
        return response.report
      } else {
        setError(response.error || 'Error al cargar reporte')
        return null
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Error desconocido'
      setError(errorMsg)
      return null
    } finally {
      setLoading(false)
    }
  }, [projectId])

  // Aplicar una sugerencia
  const apply = useCallback(
    async (
      suggestionId: string,
      options?: {
        overrideAction?: HomologationAction
        createOptions?: HomologationApplyParams['createOptions']
      }
    ) => {
      if (!projectId) return null

      try {
        const params: HomologationApplyParams = {
          projectId,
          suggestionId,
          overrideAction: options?.overrideAction,
          createOptions: options?.createOptions,
        }

        const response = await window.api.invoke<ApplyResponse>(
          IPC_CHANNELS.HOMOLOGATION_APPLY,
          params
        )

        if (response.success && response.result) {
          // Actualizar reporte local removiendo la sugerencia aplicada
          if (report) {
            setReport({
              ...report,
              suggestions: report.suggestions.filter((s) => s.id !== suggestionId),
            })
          }
          return response.result
        } else {
          setError(response.error || 'Error al aplicar')
          return null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Error desconocido'
        setError(errorMsg)
        return null
      }
    },
    [projectId, report]
  )

  // Aplicar múltiples sugerencias
  const bulkApply = useCallback(
    async (suggestionIds: string[], filterActions?: HomologationAction[]) => {
      if (!projectId) return null

      setLoading(true)

      try {
        const params: HomologationBulkApplyParams = {
          projectId,
          suggestionIds,
          filterActions,
        }

        const response = await window.api.invoke<BulkApplyResponse>(
          IPC_CHANNELS.HOMOLOGATION_BULK_APPLY,
          params
        )

        if (response.success && response.result) {
          // Actualizar reporte local removiendo las sugerencias aplicadas exitosamente
          if (report) {
            const appliedIds = new Set(
              response.result.results.filter((r) => r.success).map((r) => r.suggestionId)
            )
            setReport({
              ...report,
              suggestions: report.suggestions.filter((s) => !appliedIds.has(s.id)),
            })
          }
          return response.result
        } else {
          setError(response.error || 'Error al aplicar en lote')
          return null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Error desconocido'
        setError(errorMsg)
        return null
      } finally {
        setLoading(false)
      }
    },
    [projectId, report]
  )

  // Aplicar todas las de alta confianza (>= 0.7)
  const applyHighConfidence = useCallback(async () => {
    if (!report) return null

    const highConfidenceIds = report.suggestions
      .filter((s) => s.confidence >= 0.7 && s.action !== 'ignore')
      .map((s) => s.id)

    if (highConfidenceIds.length === 0) {
      return { total: 0, successful: 0, failed: 0, results: [] }
    }

    return bulkApply(highConfidenceIds)
  }, [report, bulkApply])

  // Rechazar/ignorar sugerencia (remover del reporte local)
  const dismiss = useCallback(
    (suggestionId: string) => {
      if (!report) return

      setReport({
        ...report,
        suggestions: report.suggestions.filter((s) => s.id !== suggestionId),
      })
    },
    [report]
  )

  // Limpiar error
  const clearError = useCallback(() => {
    setError(null)
  }, [])

  return {
    report,
    loading,
    analyzing,
    error,
    analyze,
    loadReport,
    apply,
    bulkApply,
    applyHighConfidence,
    dismiss,
    clearError,
  }
}
