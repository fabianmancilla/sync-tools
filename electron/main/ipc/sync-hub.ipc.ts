import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { safeHandle } from './ipc-wrapper'
import { SyncHubService } from '../services/sync-hub.service'
import { MondayBidirectionalSyncService } from '../services/sync/monday-bidirectional.service'
import { HomologationService } from '../services/sync/homologation.service'
import { FeatureService } from '../services/feature.service'
import type {
  LinkActionRequest,
  CreateActionRequest,
  SyncPlatform,
  SyncDirection,
} from '../../../shared/types/sync-hub.types'
import type { ResolveConflictParams, SyncConflict } from '../../../shared/types/homologation.types'

export function registerSyncHubHandlers(ipcMain: IpcMain) {
  // Get unified state
  safeHandle(ipcMain, IPC_CHANNELS.SYNC_HUB_GET_STATE, async (_event, projectId: string) => {
    return SyncHubService.getState(projectId)
  })

  // Refresh (same as get state for now, can be extended for partial refresh)
  safeHandle(
    ipcMain,
    IPC_CHANNELS.SYNC_HUB_REFRESH,
    async (_event, projectId: string, _platforms?: SyncPlatform[]) => {
      return SyncHubService.getState(projectId)
    }
  )

  // Link feature to platform item
  safeHandle(ipcMain, IPC_CHANNELS.SYNC_HUB_LINK, async (_event, request: LinkActionRequest) => {
    return SyncHubService.link(request)
  })

  // Unlink feature from platform
  safeHandle(
    ipcMain,
    IPC_CHANNELS.SYNC_HUB_UNLINK,
    async (_event, projectId: string, featureId: string, platform: SyncPlatform) => {
      return SyncHubService.unlink(projectId, featureId, platform)
    }
  )

  // Sync a single item
  safeHandle(
    ipcMain,
    IPC_CHANNELS.SYNC_HUB_SYNC_ITEM,
    async (
      _event,
      projectId: string,
      featureId: string,
      direction: SyncDirection,
      platforms: SyncPlatform[]
    ) => {
      return SyncHubService.syncItem(projectId, featureId, direction, platforms)
    }
  )

  // Sync all items (batch)
  safeHandle(
    ipcMain,
    IPC_CHANNELS.SYNC_HUB_SYNC_ALL,
    async (_event, projectId: string, direction: SyncDirection) => {
      // Get state and sync all linked items
      const state = await SyncHubService.getState(projectId)
      const results = []

      for (const item of state.items) {
        const platforms: SyncPlatform[] = []
        if (item.monday.linked) platforms.push('monday')
        if (item.github.linked) platforms.push('github')

        if (platforms.length > 0) {
          const itemResults = await SyncHubService.syncItem(
            projectId,
            item.featureId,
            direction,
            platforms
          )
          results.push(...itemResults)
        }
      }

      return results
    }
  )

  // Create item (issue/Monday item) from feature
  safeHandle(
    ipcMain,
    IPC_CHANNELS.SYNC_HUB_CREATE_ITEM,
    async (_event, request: CreateActionRequest) => {
      return SyncHubService.createItem(request)
    }
  )

  // Get AI suggestions using HomologationService
  safeHandle(ipcMain, IPC_CHANNELS.SYNC_HUB_AI_SUGGESTIONS, async (_event, projectId: string) => {
    try {
      const service = HomologationService.getInstance()
      const report = await service.analyze({ projectId })
      return report.suggestions
    } catch (error) {
      console.error('Error getting AI suggestions:', error)
      return []
    }
  })

  // Resolve conflict
  safeHandle(
    ipcMain,
    IPC_CHANNELS.SYNC_HUB_RESOLVE_CONFLICT,
    async (_event, params: ResolveConflictParams) => {
      try {
        const success = await MondayBidirectionalSyncService.resolveConflict(params)
        return { success }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Error desconocido',
        }
      }
    }
  )

  // Get sync events
  safeHandle(
    ipcMain,
    IPC_CHANNELS.SYNC_HUB_GET_EVENTS,
    async (_event, projectId: string, limit?: number) => {
      return SyncHubService.getEvents(projectId, limit)
    }
  )

  // ============================================
  // Bidirectional Sync Handlers
  // ============================================

  // Pull from Monday (sync Monday → Local)
  safeHandle(
    ipcMain,
    IPC_CHANNELS.SYNC_PULL_FROM_MONDAY,
    async (_event, projectId: string, featureId: string) => {
      return MondayBidirectionalSyncService.pullFromMonday(projectId, featureId)
    }
  )

  // Push to Monday (sync Local → Monday)
  safeHandle(
    ipcMain,
    IPC_CHANNELS.SYNC_PUSH_TO_MONDAY,
    async (_event, projectId: string, featureId: string) => {
      return MondayBidirectionalSyncService.pushToMonday(projectId, featureId)
    }
  )

  // Detect conflicts for a feature
  safeHandle(
    ipcMain,
    IPC_CHANNELS.SYNC_DETECT_CONFLICTS,
    async (_event, projectId: string, featureId: string) => {
      return MondayBidirectionalSyncService.detectConflicts(projectId, featureId)
    }
  )

  // Get all pending conflicts for a project
  safeHandle(ipcMain, IPC_CHANNELS.SYNC_GET_CONFLICTS, async (_event, projectId: string) => {
    return MondayBidirectionalSyncService.getConflicts(projectId)
  })

  // Detect conflicts for all features in a project
  safeHandle(ipcMain, IPC_CHANNELS.SYNC_DETECT_ALL_CONFLICTS, async (_event, projectId: string) => {
    const features = FeatureService.list(projectId)
    const linkedFeatures = features.filter((f) => f.mondayItemId)

    const allConflicts: SyncConflict[] = []

    for (const feature of linkedFeatures) {
      const conflicts = await MondayBidirectionalSyncService.detectConflicts(projectId, feature.id)
      allConflicts.push(...conflicts)
    }

    return allConflicts
  })
}
