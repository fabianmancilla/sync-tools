import { useCallback, useState, useEffect } from 'react'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import type {
  SyncHubState,
  LinkActionRequest,
  CreateActionRequest,
  SyncActionResult,
  SyncPlatform,
  SyncDirection,
  SyncEvent,
} from '../../../shared/types/sync-hub.types'

/**
 * Main hook for Sync Hub functionality
 */
export function useSyncHub(projectId: string | null) {
  const [state, setState] = useState<SyncHubState | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Load state
  const loadState = useCallback(async () => {
    if (!projectId) {
      setState(null)
      return null
    }

    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<SyncHubState>(
        IPC_CHANNELS.SYNC_HUB_GET_STATE,
        projectId
      )
      setState(result)
      return result
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Error al cargar estado'
      setError(errorMsg)
      return null
    } finally {
      setLoading(false)
    }
  }, [projectId])

  // Refresh state
  const refresh = useCallback(
    async (platforms?: SyncPlatform[]) => {
      if (!projectId) return null

      setLoading(true)
      setError(null)

      try {
        const result = await window.api.invoke<SyncHubState>(
          IPC_CHANNELS.SYNC_HUB_REFRESH,
          projectId,
          platforms
        )
        setState(result)
        return result
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Error al refrescar'
        setError(errorMsg)
        return null
      } finally {
        setLoading(false)
      }
    },
    [projectId]
  )

  // Link feature to platform item
  const link = useCallback(
    async (request: Omit<LinkActionRequest, 'projectId'>) => {
      if (!projectId) return { success: false, error: 'No project' } as SyncActionResult

      try {
        const result = await window.api.invoke<SyncActionResult>(IPC_CHANNELS.SYNC_HUB_LINK, {
          ...request,
          projectId,
        })
        // Refresh state after linking
        await loadState()
        return result
      } catch (err) {
        return {
          success: false,
          featureId: request.featureId,
          platform: request.platform,
          action: 'link',
          error: err instanceof Error ? err.message : 'Error desconocido',
        } as SyncActionResult
      }
    },
    [projectId, loadState]
  )

  // Unlink feature from platform
  const unlink = useCallback(
    async (featureId: string, platform: SyncPlatform) => {
      if (!projectId) return { success: false, error: 'No project' } as SyncActionResult

      try {
        const result = await window.api.invoke<SyncActionResult>(
          IPC_CHANNELS.SYNC_HUB_UNLINK,
          projectId,
          featureId,
          platform
        )
        // Refresh state after unlinking
        await loadState()
        return result
      } catch (err) {
        return {
          success: false,
          featureId,
          platform,
          action: 'unlink',
          error: err instanceof Error ? err.message : 'Error desconocido',
        } as SyncActionResult
      }
    },
    [projectId, loadState]
  )

  // Create item from feature
  const createItem = useCallback(
    async (request: Omit<CreateActionRequest, 'projectId'>) => {
      if (!projectId) return { success: false, error: 'No project' } as SyncActionResult

      try {
        const result = await window.api.invoke<SyncActionResult>(
          IPC_CHANNELS.SYNC_HUB_CREATE_ITEM,
          { ...request, projectId }
        )
        // Refresh state after creating
        await loadState()
        return result
      } catch (err) {
        return {
          success: false,
          featureId: request.featureId,
          platform: request.platform,
          action: 'create',
          error: err instanceof Error ? err.message : 'Error desconocido',
        } as SyncActionResult
      }
    },
    [projectId, loadState]
  )

  // Sync single item
  const syncItem = useCallback(
    async (featureId: string, direction: SyncDirection, platforms: SyncPlatform[]) => {
      if (!projectId) return []

      try {
        const results = await window.api.invoke<SyncActionResult[]>(
          IPC_CHANNELS.SYNC_HUB_SYNC_ITEM,
          projectId,
          featureId,
          direction,
          platforms
        )
        // Refresh state after syncing
        await loadState()
        return results
      } catch (err) {
        return [
          {
            success: false,
            featureId,
            platform: platforms[0] || 'github',
            action: 'sync',
            error: err instanceof Error ? err.message : 'Error desconocido',
          },
        ] as SyncActionResult[]
      }
    },
    [projectId, loadState]
  )

  // Sync all items
  const syncAll = useCallback(
    async (direction: SyncDirection) => {
      if (!projectId) return []

      try {
        const results = await window.api.invoke<SyncActionResult[]>(
          IPC_CHANNELS.SYNC_HUB_SYNC_ALL,
          projectId,
          direction
        )
        // Refresh state after syncing
        await loadState()
        return results
      } catch (_err) {
        return []
      }
    },
    [projectId, loadState]
  )

  // Load on mount and when projectId changes
  useEffect(() => {
    loadState()
  }, [loadState])

  return {
    state,
    loading,
    error,
    loadState,
    refresh,
    link,
    unlink,
    createItem,
    syncItem,
    syncAll,
  }
}

/**
 * Hook for sync events history
 */
export function useSyncEvents(projectId: string | null, limit?: number) {
  const [events, setEvents] = useState<SyncEvent[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadEvents = useCallback(async () => {
    if (!projectId) {
      setEvents([])
      return []
    }

    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<SyncEvent[]>(
        IPC_CHANNELS.SYNC_HUB_GET_EVENTS,
        projectId,
        limit
      )
      setEvents(result)
      return result
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Error al cargar eventos'
      setError(errorMsg)
      return []
    } finally {
      setLoading(false)
    }
  }, [projectId, limit])

  useEffect(() => {
    loadEvents()
  }, [loadEvents])

  return { events, loading, error, loadEvents }
}

/**
 * Hook for AI suggestions (placeholder)
 */
export function useAISuggestions(projectId: string | null) {
  const [suggestions, setSuggestions] = useState<unknown[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadSuggestions = useCallback(async () => {
    if (!projectId) {
      setSuggestions([])
      return []
    }

    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<unknown[]>(
        IPC_CHANNELS.SYNC_HUB_AI_SUGGESTIONS,
        projectId
      )
      setSuggestions(result)
      return result
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Error al cargar sugerencias'
      setError(errorMsg)
      return []
    } finally {
      setLoading(false)
    }
  }, [projectId])

  return { suggestions, loading, error, loadSuggestions }
}
