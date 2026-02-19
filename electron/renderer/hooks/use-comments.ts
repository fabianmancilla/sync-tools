import { useCallback, useEffect, useState } from 'react'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import type {
  FeatureComment,
  FeatureCommentCreateParams,
  CommentCountMap,
} from '../../../shared/types/comment.types'

export function useComments(
  projectId: string | null | undefined,
  featureId: string | null | undefined
) {
  const [comments, setComments] = useState<FeatureComment[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const fetchComments = useCallback(async () => {
    if (!projectId || !featureId) return
    setIsLoading(true)
    try {
      const result = await window.api.invoke<FeatureComment[]>(
        IPC_CHANNELS.COMMENT_LIST,
        projectId,
        featureId
      )
      if (result) setComments(result)
    } catch {
      // Silent
    } finally {
      setIsLoading(false)
    }
  }, [projectId, featureId])

  useEffect(() => {
    setComments([])
    fetchComments()
  }, [fetchComments])

  const addComment = useCallback(
    async (text: string, parentCommentId?: string) => {
      if (!projectId || !featureId) return null
      try {
        const params: FeatureCommentCreateParams = {
          projectId,
          featureId,
          text,
          parentCommentId: parentCommentId ?? null,
          source: 'user',
        }
        const result = await window.api.invoke<FeatureComment>(IPC_CHANNELS.COMMENT_CREATE, params)
        if (result) {
          await fetchComments()
          return result
        }
      } catch {
        // Silent
      }
      return null
    },
    [projectId, featureId, fetchComments]
  )

  const updateComment = useCallback(
    async (commentId: string, text: string) => {
      try {
        const result = await window.api.invoke<FeatureComment | null>(
          IPC_CHANNELS.COMMENT_UPDATE,
          commentId,
          { text }
        )
        if (result) await fetchComments()
        return !!result
      } catch {
        return false
      }
    },
    [fetchComments]
  )

  const deleteComment = useCallback(
    async (commentId: string) => {
      try {
        const result = await window.api.invoke<boolean>(IPC_CHANNELS.COMMENT_DELETE, commentId)
        if (result) await fetchComments()
        return !!result
      } catch {
        return false
      }
    },
    [fetchComments]
  )

  return { comments, isLoading, addComment, updateComment, deleteComment, refresh: fetchComments }
}

export function useCommentCounts(projectId: string | null | undefined) {
  const [counts, setCounts] = useState<CommentCountMap>({})

  const fetchCounts = useCallback(async () => {
    if (!projectId) return
    try {
      const result = await window.api.invoke<CommentCountMap>(
        IPC_CHANNELS.COMMENT_COUNTS,
        projectId
      )
      if (result) setCounts(result)
    } catch {
      // Silent
    }
  }, [projectId])

  useEffect(() => {
    fetchCounts()
  }, [fetchCounts])

  return { counts, refreshCounts: fetchCounts }
}
