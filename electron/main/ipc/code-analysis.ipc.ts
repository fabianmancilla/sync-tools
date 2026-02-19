import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { safeHandle } from './ipc-wrapper'
import { CodeAnalysisService } from '../services/ai/code-analysis.service'
import type {
  CodeAnalysisResult,
  AIProgressEstimate,
  RangeAnalysisResult,
  AnalyzeCommitParams,
  EstimateProgressParams,
} from '../../../shared/types/ai-analysis.types'

interface CacheStats {
  totalEntries: number
  byType: Record<string, number>
  oldestEntry: string | null
  newestEntry: string | null
}

export function registerCodeAnalysisHandlers(ipcMain: IpcMain) {
  // Analizar un commit individual
  safeHandle(
    ipcMain,
    IPC_CHANNELS.CODE_ANALYSIS_ANALYZE_COMMIT,
    async (
      _event,
      params: AnalyzeCommitParams
    ): Promise<{ success: boolean; result?: CodeAnalysisResult; error?: string }> => {
      try {
        const service = CodeAnalysisService.getInstance()
        const result = await service.analyzeCommit(params)

        if (!result) {
          return { success: false, error: 'No se pudo analizar el commit' }
        }

        return { success: true, result }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  // Analizar rango de commits
  safeHandle(
    ipcMain,
    IPC_CHANNELS.CODE_ANALYSIS_ANALYZE_RANGE,
    async (
      _event,
      params: { projectId: string; fromCommit: string; toCommit?: string; maxCommits?: number }
    ): Promise<{ success: boolean; result?: RangeAnalysisResult; error?: string }> => {
      try {
        const service = CodeAnalysisService.getInstance()
        const result = await service.analyzeRange(
          params.projectId,
          params.fromCommit,
          params.toCommit,
          params.maxCommits
        )

        if (!result) {
          return { success: false, error: 'No se pudo analizar el rango de commits' }
        }

        return { success: true, result }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  // Estimar progreso de una feature
  safeHandle(
    ipcMain,
    IPC_CHANNELS.CODE_ANALYSIS_ESTIMATE_PROGRESS,
    async (
      _event,
      params: EstimateProgressParams
    ): Promise<{ success: boolean; result?: AIProgressEstimate; error?: string }> => {
      try {
        const service = CodeAnalysisService.getInstance()
        const result = await service.estimateProgress(params)

        if (!result) {
          return { success: false, error: 'No se pudo estimar el progreso' }
        }

        return { success: true, result }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  // Obtener estadísticas del cache
  safeHandle(
    ipcMain,
    IPC_CHANNELS.CODE_ANALYSIS_GET_CACHE,
    async (
      _event,
      projectId: string
    ): Promise<{ success: boolean; stats?: CacheStats; error?: string }> => {
      try {
        const service = CodeAnalysisService.getInstance()
        const stats = service.getCacheStats(projectId)
        return { success: true, stats }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  // Limpiar cache
  safeHandle(
    ipcMain,
    IPC_CHANNELS.CODE_ANALYSIS_CLEAR_CACHE,
    async (
      _event,
      projectId?: string
    ): Promise<{ success: boolean; deleted: number; error?: string }> => {
      try {
        const service = CodeAnalysisService.getInstance()
        const deleted = service.clearCache(projectId)
        return { success: true, deleted }
      } catch (error) {
        return {
          success: false,
          deleted: 0,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )
}
