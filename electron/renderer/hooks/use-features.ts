import { useCallback, useEffect, useState } from 'react'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import type {
  LocalFeature,
  LocalFeatureCreateParams,
  LocalFeatureUpdateParams,
  FeatureMatchPreview,
  CommitRef,
  KeywordsGenerationParams,
  KeywordsGenerationResult,
} from '../../../shared/types/feature.types'
import type { FeatureMoveParams, FeatureMoveResult } from '../../../shared/types/dnd.types'

/**
 * Hook para listar features de un proyecto
 */
export function useFeatureList(projectId: string | null) {
  const [features, setFeatures] = useState<LocalFeature[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!projectId) {
      setFeatures([])
      return
    }

    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<LocalFeature[]>(IPC_CHANNELS.FEATURE_LIST, projectId)
      setFeatures(result ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar features')
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { features, loading, error, refresh }
}

/**
 * Hook para obtener una feature especifica
 */
export function useFeature(projectId: string | null, featureId: string | null) {
  const [feature, setFeature] = useState<LocalFeature | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!projectId || !featureId) {
      setFeature(null)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<LocalFeature | null>(
        IPC_CHANNELS.FEATURE_GET,
        projectId,
        featureId
      )
      setFeature(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar feature')
    } finally {
      setLoading(false)
    }
  }, [projectId, featureId])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { feature, loading, error, refresh }
}

/**
 * Hook para operaciones CRUD de features
 */
export function useFeatureOperations() {
  const [creating, setCreating] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [linking, setLinking] = useState(false)
  const [unlinking, setUnlinking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const createFeature = useCallback(
    async (projectId: string, params: LocalFeatureCreateParams): Promise<LocalFeature | null> => {
      setCreating(true)
      setError(null)

      try {
        return await window.api.invoke(IPC_CHANNELS.FEATURE_CREATE, projectId, params)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al crear feature')
        return null
      } finally {
        setCreating(false)
      }
    },
    []
  )

  const updateFeature = useCallback(
    async (
      projectId: string,
      featureId: string,
      updates: LocalFeatureUpdateParams
    ): Promise<LocalFeature | null> => {
      setUpdating(true)
      setError(null)

      try {
        return await window.api.invoke(IPC_CHANNELS.FEATURE_UPDATE, projectId, featureId, updates)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al actualizar feature')
        return null
      } finally {
        setUpdating(false)
      }
    },
    []
  )

  const deleteFeature = useCallback(
    async (projectId: string, featureId: string): Promise<boolean> => {
      setDeleting(true)
      setError(null)

      try {
        return await window.api.invoke(IPC_CHANNELS.FEATURE_DELETE, projectId, featureId)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al eliminar feature')
        return false
      } finally {
        setDeleting(false)
      }
    },
    []
  )

  const linkToMonday = useCallback(
    async (
      projectId: string,
      featureId: string,
      mondayItemId: string,
      mondayItemName?: string
    ): Promise<boolean> => {
      setLinking(true)
      setError(null)

      try {
        await window.api.invoke(
          IPC_CHANNELS.FEATURE_LINK_MONDAY,
          projectId,
          featureId,
          mondayItemId,
          mondayItemName
        )
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al vincular')
        return false
      } finally {
        setLinking(false)
      }
    },
    []
  )

  const unlinkFromMonday = useCallback(
    async (projectId: string, featureId: string): Promise<boolean> => {
      setUnlinking(true)
      setError(null)

      try {
        await window.api.invoke(IPC_CHANNELS.FEATURE_UNLINK_MONDAY, projectId, featureId)
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al desvincular')
        return false
      } finally {
        setUnlinking(false)
      }
    },
    []
  )

  const analyzeAIProgress = useCallback(
    async (projectId: string, featureId: string): Promise<boolean> => {
      setError(null)

      try {
        await window.api.invoke(
          IPC_CHANNELS.FEATURE_CALCULATE_AI_PROGRESS,
          projectId,
          featureId,
          true
        )
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al analizar progreso IA')
        return false
      }
    },
    []
  )

  const moveFeature = useCallback(
    async (projectId: string, params: FeatureMoveParams): Promise<FeatureMoveResult> => {
      try {
        return await window.api.invoke<FeatureMoveResult>(
          IPC_CHANNELS.FEATURE_MOVE,
          projectId,
          params
        )
      } catch (err) {
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Error al mover elemento',
        }
      }
    },
    []
  )

  return {
    creating,
    updating,
    deleting,
    linking,
    unlinking,
    error,
    createFeature,
    updateFeature,
    deleteFeature,
    moveFeature,
    linkToMonday,
    unlinkFromMonday,
    analyzeAIProgress,
  }
}

/**
 * Hook para preview de matching
 */
export function useFeatureMatchPreview(projectId: string | null) {
  const [preview, setPreview] = useState<FeatureMatchPreview | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!projectId) {
      setPreview(null)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<FeatureMatchPreview | null>(
        IPC_CHANNELS.FEATURE_PREVIEW_MATCH,
        projectId
      )
      setPreview(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al obtener preview')
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { preview, loading, error, refresh }
}

/**
 * Hook para commits de una feature
 */
export function useFeatureCommits(projectId: string | null, featureId: string | null) {
  const [commits, setCommits] = useState<CommitRef[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!projectId || !featureId) {
      setCommits([])
      return
    }

    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<CommitRef[]>(
        IPC_CHANNELS.FEATURE_MATCH_COMMITS,
        projectId,
        featureId
      )
      setCommits(result ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar commits')
    } finally {
      setLoading(false)
    }
  }, [projectId, featureId])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { commits, loading, error, refresh }
}

/**
 * Genera keywords y patterns para un feature usando IA o heurísticas
 */
export async function generateKeywords(
  params: KeywordsGenerationParams
): Promise<KeywordsGenerationResult> {
  return window.api.invoke<KeywordsGenerationResult>(IPC_CHANNELS.FEATURE_GENERATE_KEYWORDS, params)
}
