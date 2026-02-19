import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  ActivityActionType,
  ActivityEvent,
  ActivityQueryResult,
} from '../../../shared/types/activity.types'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { ACTIVITY_FEED_PAGE_SIZE } from '../../../shared/constants/activity.constants'

export interface ActivityFeedFilters {
  actionTypes?: ActivityActionType[]
  featureId?: string
}

export function useActivityFeed(
  projectId: string | null | undefined,
  pageSize = ACTIVITY_FEED_PAGE_SIZE,
  filters?: ActivityFeedFilters
) {
  const [events, setEvents] = useState<ActivityEvent[]>([])
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const offsetRef = useRef(0)

  const fetchPage = useCallback(
    async (offset: number, append: boolean) => {
      if (!projectId) return
      setIsLoading(true)
      try {
        const result = await window.api.invoke<ActivityQueryResult>(
          IPC_CHANNELS.ACTIVITY_GET_BY_PROJECT,
          {
            projectId,
            limit: pageSize,
            offset,
            actionTypes: filters?.actionTypes?.length ? filters.actionTypes : undefined,
            featureId: filters?.featureId || undefined,
          }
        )
        if (result) {
          setEvents((prev) => (append ? [...prev, ...result.events] : result.events))
          setTotal(result.total)
          offsetRef.current = offset + result.events.length
        }
      } catch {
        // Fire-and-forget: no bloquear la UI por errores de actividad
      } finally {
        setIsLoading(false)
      }
    },
    [projectId, pageSize, filters?.actionTypes, filters?.featureId]
  )

  useEffect(() => {
    offsetRef.current = 0
    setEvents([])
    setTotal(0)
    fetchPage(0, false)
  }, [fetchPage])

  const loadMore = useCallback(() => {
    if (!isLoading) {
      fetchPage(offsetRef.current, true)
    }
  }, [fetchPage, isLoading])

  const refresh = useCallback(() => {
    offsetRef.current = 0
    fetchPage(0, false)
  }, [fetchPage])

  const hasMore = events.length < total

  return { events, total, isLoading, hasMore, loadMore, refresh }
}
