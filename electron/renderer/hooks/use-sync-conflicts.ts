import { useCallback, useState } from 'react'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import type {
  SyncConflict,
  SyncConflictResolution,
  ResolveConflictParams,
} from '../../../shared/types/homologation.types'

interface ResolveResponse {
  success: boolean
  error?: string
}

/**
 * Hook para manejar conflictos de sincronización bidireccional
 */
export function useSyncConflicts(projectId: string | null) {
  const [conflicts, setConflicts] = useState<SyncConflict[]>([])
  const [loading, setLoading] = useState(false)
  const [resolving, setResolving] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Cargar conflictos pendientes
  const loadConflicts = useCallback(async () => {
    if (!projectId) return []

    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<SyncConflict[]>(
        IPC_CHANNELS.SYNC_GET_CONFLICTS,
        projectId
      )
      setConflicts(result ?? [])
      return result ?? []
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Error al cargar conflictos'
      setError(errorMsg)
      return []
    } finally {
      setLoading(false)
    }
  }, [projectId])

  // Resolver un conflicto
  const resolveConflict = useCallback(
    async (
      conflictId: string,
      resolution: SyncConflictResolution,
      manualValue?: string | number
    ) => {
      setResolving(conflictId)
      setError(null)

      try {
        const params: ResolveConflictParams = {
          conflictId,
          resolution,
          manualValue,
        }

        const response = await window.api.invoke<ResolveResponse>(
          IPC_CHANNELS.SYNC_HUB_RESOLVE_CONFLICT,
          params
        )

        if (response.success) {
          // Remover conflicto de la lista local
          setConflicts((prev) => prev.filter((c) => c.id !== conflictId))
          return true
        } else {
          setError(response.error || 'Error al resolver conflicto')
          return false
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Error desconocido'
        setError(errorMsg)
        return false
      } finally {
        setResolving(null)
      }
    },
    []
  )

  // Resolver múltiples conflictos con la misma estrategia
  const resolveAllWith = useCallback(
    async (resolution: SyncConflictResolution) => {
      if (conflicts.length === 0) return { success: 0, failed: 0 }

      let success = 0
      let failed = 0

      for (const conflict of conflicts) {
        const result = await resolveConflict(conflict.id, resolution)
        if (result) {
          success++
        } else {
          failed++
        }
      }

      return { success, failed }
    },
    [conflicts, resolveConflict]
  )

  // Detectar conflictos de todas las features del proyecto
  const detectAllConflicts = useCallback(async () => {
    if (!projectId) return []

    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<SyncConflict[]>(
        IPC_CHANNELS.SYNC_DETECT_ALL_CONFLICTS,
        projectId
      )
      setConflicts(result ?? [])
      return result ?? []
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Error al detectar conflictos'
      setError(errorMsg)
      return []
    } finally {
      setLoading(false)
    }
  }, [projectId])

  // Limpiar error
  const clearError = useCallback(() => {
    setError(null)
  }, [])

  return {
    conflicts,
    conflictCount: conflicts.length,
    loading,
    resolving,
    error,
    loadConflicts,
    detectAllConflicts,
    resolveConflict,
    resolveAllWith,
    clearError,
    hasConflicts: conflicts.length > 0,
  }
}
