import type { IpcMain } from 'electron'
import { dialog } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { safeHandle } from './ipc-wrapper'
import { ProjectFolderService } from '../services/project-folder.service'
import { ProjectService } from '../services/project.service'
import { DocGeneratorService, computeTreeHash } from '../services/doc-generator.service'
import { FeatureService } from '../services/feature.service'
import { MockupAnalysisService } from '../services/mockup-analysis.service'
import type {
  SetFolderResult,
  FolderStructure,
  StaleDocInfo,
} from '../../../shared/types/project-folder.types'
import type {
  DocGenerationParams,
  DocGenerationResult,
} from '../../../shared/types/doc-generator.types'
import type {
  MockupAnalysisParams,
  MockupAnalysisResult,
  MockupCreateFromAnalysisParams,
} from '../../../shared/types/mockup-analysis.types'

export function registerProjectFolderHandlers(ipcMain: IpcMain): void {
  // Set (link) an existing folder
  safeHandle(
    ipcMain,
    IPC_CHANNELS.FOLDER_SET,
    async (_event, projectId: string): Promise<SetFolderResult> => {
      try {
        const result = await dialog.showOpenDialog({
          properties: ['openDirectory'],
          title: 'Seleccionar carpeta del proyecto',
        })

        if (result.canceled || !result.filePaths[0]) {
          return { success: false, error: 'cancelled' }
        }

        return ProjectFolderService.setFolder(projectId, result.filePaths[0])
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error al vincular carpeta',
        }
      }
    }
  )

  // Create a new folder and link it
  safeHandle(
    ipcMain,
    IPC_CHANNELS.FOLDER_CREATE,
    async (_event, projectId: string): Promise<SetFolderResult> => {
      try {
        const project = ProjectService.get(projectId)
        if (!project) {
          return { success: false, error: 'Proyecto no encontrado' }
        }

        const result = await dialog.showOpenDialog({
          properties: ['openDirectory'],
          title: 'Seleccionar ubicacion para la carpeta del proyecto',
        })

        if (result.canceled || !result.filePaths[0]) {
          return { success: false, error: 'cancelled' }
        }

        return ProjectFolderService.createFolder(projectId, result.filePaths[0], project.name)
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error al crear carpeta',
        }
      }
    }
  )

  // List files in the project folder
  safeHandle(
    ipcMain,
    IPC_CHANNELS.FOLDER_LIST_FILES,
    async (
      _event,
      folderPath: string
    ): Promise<{ success: boolean; error?: string; result?: FolderStructure }> => {
      try {
        const result = ProjectFolderService.listFiles(folderPath)
        return { success: true, result }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error al listar archivos',
        }
      }
    }
  )

  // Open file with system default app
  safeHandle(
    ipcMain,
    IPC_CHANNELS.FOLDER_OPEN_FILE,
    async (_event, absolutePath: string): Promise<{ success: boolean; error?: string }> => {
      try {
        const errorMsg = await ProjectFolderService.openFile(absolutePath)
        if (errorMsg) {
          return { success: false, error: errorMsg }
        }
        return { success: true }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error al abrir archivo',
        }
      }
    }
  )

  // Open file in VSCode
  safeHandle(
    ipcMain,
    IPC_CHANNELS.FOLDER_OPEN_IN_EDITOR,
    async (_event, absolutePath: string): Promise<{ success: boolean; error?: string }> => {
      try {
        ProjectFolderService.openInEditor(absolutePath)
        return { success: true }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error al abrir en editor',
        }
      }
    }
  )

  // Generate a document
  safeHandle(
    ipcMain,
    IPC_CHANNELS.FOLDER_GENERATE_DOC,
    async (_event, params: DocGenerationParams): Promise<DocGenerationResult> => {
      try {
        return await DocGeneratorService.generate(params)
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error al generar documento',
        }
      }
    }
  )

  // Import mockup(s) via file dialog
  safeHandle(
    ipcMain,
    IPC_CHANNELS.FOLDER_IMPORT_MOCKUP,
    async (
      _event,
      folderPath: string
    ): Promise<{ success: boolean; error?: string; importedPaths?: string[] }> => {
      try {
        const result = await dialog.showOpenDialog({
          properties: ['openFile', 'multiSelections'],
          title: 'Importar mockups',
          filters: [{ name: 'Imagenes', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'] }],
        })

        if (result.canceled || result.filePaths.length === 0) {
          return { success: false, error: 'cancelled' }
        }

        const importedPaths: string[] = []
        for (const sourcePath of result.filePaths) {
          const dest = ProjectFolderService.importMockup(folderPath, sourcePath)
          importedPaths.push(dest)
        }

        return { success: true, importedPaths }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error al importar mockups',
        }
      }
    }
  )

  // Analyze a mockup image with AI
  safeHandle(
    ipcMain,
    IPC_CHANNELS.MOCKUP_ANALYZE,
    async (_event, params: MockupAnalysisParams): Promise<MockupAnalysisResult> => {
      try {
        return await MockupAnalysisService.analyzeAndCreate(params)
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error al analizar mockup',
        }
      }
    }
  )

  // Create features from pre-edited analysis results
  safeHandle(
    ipcMain,
    IPC_CHANNELS.MOCKUP_CREATE_FROM_ANALYSIS,
    async (
      _event,
      params: MockupCreateFromAnalysisParams
    ): Promise<{ success: boolean; createdFeatureIds?: string[]; error?: string }> => {
      try {
        return MockupAnalysisService.createFromElements(
          params.projectId,
          params.elements,
          params.parentFeatureId
        )
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error al crear elementos',
        }
      }
    }
  )

  // Check staleness of generated docs
  safeHandle(
    ipcMain,
    IPC_CHANNELS.FOLDER_CHECK_STALENESS,
    async (_event, folderPath: string, projectId: string): Promise<StaleDocInfo[]> => {
      try {
        const features = FeatureService.list(projectId)
        const hash = computeTreeHash(features)
        return ProjectFolderService.checkStaleness(folderPath, hash, features.length)
      } catch {
        return []
      }
    }
  )
}
