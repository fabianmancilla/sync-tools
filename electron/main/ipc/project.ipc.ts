import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { ProjectService } from '../services/project.service'
import { TutorialService } from '../services/tutorial.service'
import { ProjectSummaryService } from '../services/ai/project-summary.service'
import { createStreamBuffer } from '../../../shared/lib/ipc-buffer'
import type { GenerateSummaryResult } from '../services/ai/project-summary.service'
import type {
  Project,
  ProjectCreateParams,
  ProjectListResult,
  ProjectStats,
} from '../../../shared/types/project.types'
import { safeHandle } from './ipc-wrapper'
import { projectCreateSchema } from './ipc-schemas'

export function registerProjectHandlers(ipcMain: IpcMain) {
  safeHandle(ipcMain, IPC_CHANNELS.PROJECT_LIST, async (): Promise<ProjectListResult> => {
    return ProjectService.list()
  })

  safeHandle(ipcMain, IPC_CHANNELS.PROJECT_GET, async (_event, id: string): Promise<Project | null> => {
    return ProjectService.get(id)
  })

  safeHandle(
    ipcMain,
    IPC_CHANNELS.PROJECT_CREATE,
    async (_event, params: ProjectCreateParams): Promise<Project> => {
      projectCreateSchema.parse(params)
      return ProjectService.create(params)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.PROJECT_UPDATE,
    async (_event, id: string, updates: Partial<Project>): Promise<Project | null> => {
      return ProjectService.update(id, updates)
    }
  )

  safeHandle(ipcMain, IPC_CHANNELS.PROJECT_DELETE, async (_event, id: string): Promise<boolean> => {
    // Clean up tutorial reference if deleting tutorial project
    if (TutorialService.isTutorialProject(id)) {
      TutorialService.clearTutorialRef()
    }
    // Clean up copilot resources before deleting
    try {
      const { CopilotService } = await import('../services/ai/copilot/copilot.service')
      CopilotService.getInstance().cleanup(id)
    } catch {
      // CopilotService might not be initialized yet
    }
    return ProjectService.delete(id)
  })

  safeHandle(
    ipcMain,
    IPC_CHANNELS.PROJECT_TOGGLE_STATUS,
    async (_event, id: string): Promise<Project | null> => {
      return ProjectService.toggleStatus(id)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.PROJECT_GET_STATS,
    async (_event, id: string): Promise<ProjectStats | null> => {
      return ProjectService.getStats(id)
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.PROJECT_IMPORT_FEATURES,
    async (_event, id: string, features: Project['features']): Promise<Project | null> => {
      return ProjectService.importFeatureMap(id, features)
    }
  )

  safeHandle(ipcMain, IPC_CHANNELS.PROJECT_EXPORT_CONFIG, async (_event, id: string) => {
    return ProjectService.exportConfig(id)
  })

  safeHandle(
    ipcMain,
    IPC_CHANNELS.TUTORIAL_CREATE,
    async (): Promise<{ success: boolean; projectId?: string; error?: string }> => {
      try {
        const projectId = TutorialService.create()
        return { success: true, projectId }
      } catch (err) {
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Error creando tutorial',
        }
      }
    }
  )

  safeHandle(
    ipcMain,
    IPC_CHANNELS.PROJECT_GENERATE_SUMMARY,
    async (
      event,
      projectId: string,
      options?: { stream?: boolean }
    ): Promise<GenerateSummaryResult> => {
      try {
        const service = ProjectSummaryService.getInstance()

        if (options?.stream) {
          const abortController = new AbortController()
          const buffer = createStreamBuffer<string>(
            (merged) => {
              try {
                if (event.sender.isDestroyed()) {
                  abortController.abort()
                  return
                }
                event.sender.send(IPC_CHANNELS.PROJECT_SUMMARY_CHUNK, merged)
              } catch {
                abortController.abort()
              }
            },
            {
              intervalMs: 50,
              merge: (chunks) => chunks.join(''),
            }
          )

          try {
            return await service.generateSummaryStream(
              projectId,
              (chunk) => {
                if (event.sender.isDestroyed()) {
                  abortController.abort()
                  return
                }
                buffer.push(chunk)
              },
              abortController.signal
            )
          } finally {
            buffer.destroy()
          }
        }

        return await service.generateSummary(projectId)
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )
}
