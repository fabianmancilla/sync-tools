import { useCallback, useState } from 'react'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import type {
  DecompositionResult,
  CreateSubtasksResult,
  GetRelationshipsResult,
  SuggestedSubtask,
  RelationshipOperationResult,
} from '../../../shared/types/ai-analysis.types'

interface DecomposeResponse {
  success: boolean
  result?: DecompositionResult | null
  error?: string
}

interface CreateSubtasksResponse {
  success: boolean
  result?: CreateSubtasksResult
  error?: string
}

interface RelationshipsResponse {
  success: boolean
  result?: GetRelationshipsResult
  error?: string
}

interface RelationshipOpResponse {
  success: boolean
  result?: RelationshipOperationResult
  error?: string
}

/**
 * Hook para funcionalidad de descomposición de features
 */
export function useFeatureDecomposition(projectId: string | null) {
  const [decomposition, setDecomposition] = useState<DecompositionResult | null>(null)
  const [relationships, setRelationships] = useState<GetRelationshipsResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [decomposing, setDecomposing] = useState(false)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Descomponer una feature en subtareas
  const decompose = useCallback(
    async (
      featureId: string,
      options?: {
        createInMonday?: boolean
        targetGroupId?: string
      }
    ) => {
      if (!projectId) return null

      setDecomposing(true)
      setError(null)

      try {
        const response = await window.api.invoke<DecomposeResponse>(
          IPC_CHANNELS.FEATURE_DECOMPOSE,
          {
            projectId,
            featureId,
            createInMonday: options?.createInMonday ?? false,
            targetGroupId: options?.targetGroupId,
          }
        )

        if (response.success && response.result) {
          setDecomposition(response.result)
          return response.result
        } else if (response.success && !response.result) {
          setError('No se pudo analizar la feature')
          return null
        } else {
          setError(response.error || 'Error al descomponer')
          return null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Error desconocido'
        setError(errorMsg)
        return null
      } finally {
        setDecomposing(false)
      }
    },
    [projectId]
  )

  // Crear subtareas a partir de sugerencias
  const createSubtasks = useCallback(
    async (
      parentFeatureId: string,
      subtasks: SuggestedSubtask[],
      options?: {
        createInMonday?: boolean
        targetGroupId?: string
      }
    ) => {
      if (!projectId) return null

      setCreating(true)
      setError(null)

      try {
        const response = await window.api.invoke<CreateSubtasksResponse>(
          IPC_CHANNELS.FEATURE_CREATE_SUBTASKS,
          {
            projectId,
            parentFeatureId,
            subtasks,
            createInMonday: options?.createInMonday ?? false,
            targetGroupId: options?.targetGroupId,
          }
        )

        if (response.success && response.result) {
          // Actualizar descomposición como aplicada
          if (decomposition) {
            setDecomposition({
              ...decomposition,
              appliedAt: new Date().toISOString(),
            })
          }
          return response.result
        } else {
          setError(response.error || 'Error al crear subtareas')
          return null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Error desconocido'
        setError(errorMsg)
        return null
      } finally {
        setCreating(false)
      }
    },
    [projectId, decomposition]
  )

  // Cargar relaciones de una feature
  const loadRelationships = useCallback(
    async (featureId: string) => {
      if (!projectId) return null

      setLoading(true)
      setError(null)

      try {
        const response = await window.api.invoke<RelationshipsResponse>(
          IPC_CHANNELS.FEATURE_GET_RELATIONSHIPS,
          projectId,
          featureId
        )

        if (response.success && response.result) {
          setRelationships(response.result)
          return response.result
        } else {
          setError(response.error || 'Error al cargar relaciones')
          return null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Error desconocido'
        setError(errorMsg)
        return null
      } finally {
        setLoading(false)
      }
    },
    [projectId]
  )

  // Vincular feature como child de otra
  const linkParent = useCallback(
    async (
      childFeatureId: string,
      parentFeatureId: string,
      relationshipType: 'subtask' | 'dependency' | 'related' = 'subtask'
    ) => {
      if (!projectId) return null

      try {
        const response = await window.api.invoke<RelationshipOpResponse>(
          IPC_CHANNELS.FEATURE_LINK_PARENT,
          {
            projectId,
            childFeatureId,
            parentFeatureId,
            relationshipType,
          }
        )

        if (response.success && response.result?.success) {
          // Recargar relaciones si estamos viendo alguna
          if (relationships) {
            await loadRelationships(relationships.featureId)
          }
          return response.result
        } else {
          setError(response.result?.error || response.error || 'Error al vincular')
          return response.result || null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Error desconocido'
        setError(errorMsg)
        return null
      }
    },
    [projectId, relationships, loadRelationships]
  )

  // Desvincular feature de su parent
  const unlinkParent = useCallback(
    async (childFeatureId: string) => {
      if (!projectId) return null

      try {
        const response = await window.api.invoke<RelationshipOpResponse>(
          IPC_CHANNELS.FEATURE_UNLINK_PARENT,
          projectId,
          childFeatureId
        )

        if (response.success && response.result?.success) {
          // Recargar relaciones si estamos viendo alguna
          if (relationships) {
            await loadRelationships(relationships.featureId)
          }
          return response.result
        } else {
          setError(response.result?.error || response.error || 'Error al desvincular')
          return response.result || null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Error desconocido'
        setError(errorMsg)
        return null
      }
    },
    [projectId, relationships, loadRelationships]
  )

  // Editar subtarea en la lista de sugerencias
  const editSubtask = useCallback(
    (index: number, updates: Partial<SuggestedSubtask>) => {
      if (!decomposition) return

      const updatedSubtasks = [...decomposition.subtasks]
      updatedSubtasks[index] = { ...updatedSubtasks[index], ...updates }

      setDecomposition({
        ...decomposition,
        subtasks: updatedSubtasks,
      })
    },
    [decomposition]
  )

  // Remover subtarea de la lista
  const removeSubtask = useCallback(
    (index: number) => {
      if (!decomposition) return

      setDecomposition({
        ...decomposition,
        subtasks: decomposition.subtasks.filter((_, i) => i !== index),
      })
    },
    [decomposition]
  )

  // Agregar subtarea a la lista
  const addSubtask = useCallback(
    (subtask: SuggestedSubtask) => {
      if (!decomposition) return

      setDecomposition({
        ...decomposition,
        subtasks: [...decomposition.subtasks, subtask],
      })
    },
    [decomposition]
  )

  // Limpiar estado
  const reset = useCallback(() => {
    setDecomposition(null)
    setRelationships(null)
    setError(null)
  }, [])

  // Limpiar error
  const clearError = useCallback(() => {
    setError(null)
  }, [])

  return {
    decomposition,
    relationships,
    loading,
    decomposing,
    creating,
    error,
    decompose,
    createSubtasks,
    loadRelationships,
    linkParent,
    unlinkParent,
    editSubtask,
    removeSubtask,
    addSubtask,
    reset,
    clearError,
  }
}
