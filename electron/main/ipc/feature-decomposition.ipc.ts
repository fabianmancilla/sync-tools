import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { safeHandle } from './ipc-wrapper'
import { FeatureDecompositionService } from '../services/ai/feature-decomposition.service'
import type {
  DecompositionResult,
  DecomposeFeatureParams,
  CreateSubtasksParams,
  CreateSubtasksResult,
  GetRelationshipsResult,
  LinkParentParams,
  RelationshipOperationResult,
} from '../../../shared/types/ai-analysis.types'

export function registerFeatureDecompositionHandlers(ipcMain: IpcMain) {
  // Descomponer feature en subtareas
  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_DECOMPOSE,
    async (
      _event,
      params: DecomposeFeatureParams
    ): Promise<{ success: boolean; result?: DecompositionResult | null; error?: string }> => {
      try {
        const service = FeatureDecompositionService.getInstance()
        const result = await service.decompose(params)
        return { success: true, result }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  // Crear subtareas a partir de sugerencias
  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_CREATE_SUBTASKS,
    async (
      _event,
      params: CreateSubtasksParams
    ): Promise<{ success: boolean; result?: CreateSubtasksResult; error?: string }> => {
      try {
        const service = FeatureDecompositionService.getInstance()
        const result = await service.createSubtasks(params)
        return { success: true, result }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  // Obtener relaciones de una feature
  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_GET_RELATIONSHIPS,
    async (
      _event,
      projectId: string,
      featureId: string
    ): Promise<{ success: boolean; result?: GetRelationshipsResult; error?: string }> => {
      try {
        const service = FeatureDecompositionService.getInstance()
        const result = service.getRelationships(projectId, featureId)
        return { success: true, result }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  // Vincular feature a un parent
  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_LINK_PARENT,
    async (
      _event,
      params: LinkParentParams
    ): Promise<{ success: boolean; result?: RelationshipOperationResult; error?: string }> => {
      try {
        const service = FeatureDecompositionService.getInstance()
        const result = service.linkParent(params)
        return { success: true, result }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  // Desvincular feature de su parent
  safeHandle(
    ipcMain,
    IPC_CHANNELS.FEATURE_UNLINK_PARENT,
    async (
      _event,
      projectId: string,
      childFeatureId: string
    ): Promise<{ success: boolean; result?: RelationshipOperationResult; error?: string }> => {
      try {
        const service = FeatureDecompositionService.getInstance()
        const result = service.unlinkParent(projectId, childFeatureId)
        return { success: true, result }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )
}
