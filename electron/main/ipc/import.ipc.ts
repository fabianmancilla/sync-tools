import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import type {
  ImportSource,
  ParseResult,
  ParsedFeature,
  ImportOptions,
  ImportResult,
  ImportProgress,
} from '../../../shared/types/import.types'
import { sendToRenderer } from '../window'
import type {
  HierarchyNode,
  CsvAnalysisResult,
  ImportConfiguration,
} from '../../../shared/types/classifier.types'
import { ImportService } from '../services/import/import.service'
import { CsvAnalyzerService } from '../services/ai/csv-analyzer.service'
import { NatureInferenceService } from '../services/import/nature-inference.service'
import type { NatureInferenceResult } from '../services/import/nature-inference.service'
import { FeatureService } from '../services/feature.service'
import {
  getCsvHeaders,
  getAllCsvRows,
  parseCsvWithConfig,
} from '../services/import/parsers/csv.parser'
import { safeHandle } from './ipc-wrapper'

let activeImportController: AbortController | null = null

export function registerImportHandlers(ipcMain: IpcMain) {
  safeHandle(
    ipcMain,
    IPC_CHANNELS.IMPORT_PARSE,
    async (_event, source: ImportSource): Promise<ParseResult> => {
      return ImportService.parse(source)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.IMPORT_EXECUTE,
    async (
      _event,
      projectId: string,
      features: ParsedFeature[],
      options: ImportOptions
    ): Promise<ImportResult> => {
      activeImportController?.abort()
      const controller = new AbortController()
      activeImportController = controller

      const onProgress = (progress: ImportProgress) => {
        sendToRenderer(IPC_CHANNELS.IMPORT_PROGRESS, progress)
      }

      try {
        return await ImportService.execute(
          projectId,
          features,
          options,
          onProgress,
          controller.signal
        )
      } finally {
        if (activeImportController === controller) {
          activeImportController = null
        }
      }
    }
  )

  safeHandle(ipcMain, IPC_CHANNELS.IMPORT_CANCEL, async () => {
    if (activeImportController) {
      activeImportController.abort()
      return { success: true }
    }
    return { success: false }
  })

  safeHandle(
    ipcMain,
    IPC_CHANNELS.IMPORT_DISCARD,
    async (
      _event,
      projectId: string,
      featureIds: string[]
    ): Promise<{ success: boolean; deleted: number; error?: string }> => {
      try {
        const deleted = FeatureService.deleteMany(projectId, featureIds)
        return { success: true, deleted }
      } catch (err) {
        return {
          success: false,
          deleted: 0,
          error: err instanceof Error ? err.message : 'Error descartando',
        }
      }
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.IMPORT_REGENERATE_PREVIEW,
    async (
      _event,
      filePath: string,
      classifierColumns: string[]
    ): Promise<{ success: boolean; preview: HierarchyNode[]; error?: string }> => {
      try {
        const headers = getCsvHeaders(filePath)
        const allRows = getAllCsvRows(filePath)

        if (headers.length === 0 || classifierColumns.length === 0) {
          return { success: true, preview: [] }
        }

        const preview = CsvAnalyzerService.generateHierarchyPreview(
          classifierColumns,
          allRows,
          headers
        )

        return { success: true, preview }
      } catch (error) {
        return {
          success: false,
          preview: [],
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.IMPORT_ANALYZE_CSV,
    async (_event, filePath: string, skipAI?: boolean): Promise<CsvAnalysisResult> => {
      try {
        return await CsvAnalyzerService.analyze(
          filePath,
          (stage) => {
            sendToRenderer(IPC_CHANNELS.IMPORT_ANALYSIS_STAGE, stage)
          },
          skipAI
        )
      } catch (error) {
        return {
          success: false,
          columns: [],
          suggestedHierarchy: [],
          suggestedMetadata: [],
          hierarchyPreview: [],
          aiUsed: false,
          aiWarnings: [],
          overallConfidence: 0,
          totalRows: 0,
          headers: [],
          sampleRows: [],
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.IMPORT_INFER_NATURES,
    async (_event, features: ParsedFeature[], skipAI?: boolean): Promise<NatureInferenceResult> => {
      return NatureInferenceService.inferNatures(
        features,
        (progress) => {
          sendToRenderer(IPC_CHANNELS.IMPORT_INFER_NATURES_PROGRESS, progress)
        },
        skipAI
      )
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.IMPORT_PARSE_WITH_CONFIG,
    async (_event, filePath: string, config: ImportConfiguration): Promise<ParseResult> => {
      try {
        return parseCsvWithConfig(filePath, config)
      } catch (error) {
        return {
          success: false,
          features: [],
          warnings: [],
          errors: [error instanceof Error ? error.message : 'Error desconocido'],
          sourceInfo: {
            type: 'csv',
            path: filePath,
            parsedAt: new Date().toISOString(),
          },
        }
      }
    }
  )
}
