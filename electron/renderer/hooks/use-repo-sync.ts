import { useCallback, useState, useMemo } from 'react'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import type { SyncRepoStatus } from '../../../shared/types/project.types'
import { useSyncConflicts } from './use-sync-conflicts'

export interface CloneResult {
  success: boolean
  localPath: string
  error?: string
}

export interface FetchResult {
  success: boolean
  newCommits: boolean
  latestCommit?: string
  error?: string
}

export interface RepoSyncInfo {
  exists: boolean
  currentBranch?: string
  latestCommit?: string
  latestCommitDate?: string
  status: SyncRepoStatus
  basePath?: string
}

/**
 * Hook para clonar un repositorio
 */
export function useRepoClone() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const clone = useCallback(
    async (
      owner: string,
      repo: string,
      options?: { branch?: string; token?: string }
    ): Promise<CloneResult> => {
      setLoading(true)
      setError(null)

      try {
        const result = await window.api.invoke<CloneResult>(
          IPC_CHANNELS.REPO_SYNC_CLONE,
          owner,
          repo,
          options
        )

        if (!result.success) {
          setError(result.error || 'Error al clonar repositorio')
        }

        return result
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Error al clonar repositorio'
        setError(errorMsg)
        return { success: false, localPath: '', error: errorMsg }
      } finally {
        setLoading(false)
      }
    },
    []
  )

  return { clone, loading, error }
}

/**
 * Hook para hacer fetch de un repositorio
 */
export function useRepoFetch() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetch = useCallback(
    async (owner: string, repo: string, branch?: string): Promise<FetchResult> => {
      setLoading(true)
      setError(null)

      try {
        const result = await window.api.invoke<FetchResult>(
          IPC_CHANNELS.REPO_SYNC_FETCH,
          owner,
          repo,
          branch
        )

        if (!result.success) {
          setError(result.error || 'Error al sincronizar repositorio')
        }

        return result
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Error al sincronizar repositorio'
        setError(errorMsg)
        return { success: false, newCommits: false, error: errorMsg }
      } finally {
        setLoading(false)
      }
    },
    []
  )

  return { fetch, loading, error }
}

/**
 * Hook para obtener el estado de un repositorio
 */
export function useRepoStatus() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const getStatus = useCallback(async (owner: string, repo: string): Promise<RepoSyncInfo> => {
    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<RepoSyncInfo>(
        IPC_CHANNELS.REPO_SYNC_GET_INFO,
        owner,
        repo
      )
      return result
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Error al obtener estado'
      setError(errorMsg)
      return { exists: false, status: 'error' }
    } finally {
      setLoading(false)
    }
  }, [])

  return { getStatus, loading, error }
}

/**
 * Hook combinado para operaciones de sincronización de repos
 */
export function useRepoSync() {
  const [syncingRepos, setSyncingRepos] = useState<Set<string>>(new Set())

  const clone = useCallback(
    async (
      owner: string,
      repo: string,
      options?: { branch?: string; token?: string }
    ): Promise<CloneResult> => {
      const key = `${owner}/${repo}`
      setSyncingRepos((prev) => new Set(prev).add(key))

      try {
        return await window.api.invoke<CloneResult>(
          IPC_CHANNELS.REPO_SYNC_CLONE,
          owner,
          repo,
          options
        )
      } finally {
        setSyncingRepos((prev) => {
          const next = new Set(prev)
          next.delete(key)
          return next
        })
      }
    },
    []
  )

  const fetch = useCallback(
    async (owner: string, repo: string, branch?: string): Promise<FetchResult> => {
      const key = `${owner}/${repo}`
      setSyncingRepos((prev) => new Set(prev).add(key))

      try {
        return await window.api.invoke<FetchResult>(
          IPC_CHANNELS.REPO_SYNC_FETCH,
          owner,
          repo,
          branch
        )
      } finally {
        setSyncingRepos((prev) => {
          const next = new Set(prev)
          next.delete(key)
          return next
        })
      }
    },
    []
  )

  const getStatus = useCallback(async (owner: string, repo: string): Promise<RepoSyncInfo> => {
    return window.api.invoke<RepoSyncInfo>(IPC_CHANNELS.REPO_SYNC_GET_INFO, owner, repo)
  }, [])

  const getLocalPath = useCallback(async (owner: string, repo: string): Promise<string> => {
    return window.api.invoke<string>(IPC_CHANNELS.REPO_SYNC_GET_PATH, owner, repo)
  }, [])

  const remove = useCallback(async (owner: string, repo: string): Promise<boolean> => {
    return window.api.invoke<boolean>(IPC_CHANNELS.REPO_SYNC_REMOVE, owner, repo)
  }, [])

  const listClones = useCallback(async (): Promise<
    Array<{ owner: string; repo: string; path: string }>
  > => {
    return window.api.invoke<Array<{ owner: string; repo: string; path: string }>>(
      IPC_CHANNELS.REPO_SYNC_LIST_CLONES
    )
  }, [])

  const cleanup = useCallback(
    async (
      activeRepos: Array<{ owner: string; repo: string }>
    ): Promise<Array<{ owner: string; repo: string; path: string }>> => {
      return window.api.invoke<Array<{ owner: string; repo: string; path: string }>>(
        IPC_CHANNELS.REPO_SYNC_CLEANUP,
        activeRepos
      )
    },
    []
  )

  const getCloneSize = useCallback(async (owner: string, repo: string): Promise<number> => {
    return window.api.invoke<number>(IPC_CHANNELS.REPO_SYNC_GET_SIZE, owner, repo)
  }, [])

  const getTotalSize = useCallback(async (): Promise<{
    totalBytes: number
    clones: Array<{ owner: string; repo: string; bytes: number }>
  }> => {
    return window.api.invoke<{
      totalBytes: number
      clones: Array<{ owner: string; repo: string; bytes: number }>
    }>(IPC_CHANNELS.REPO_SYNC_GET_TOTAL_SIZE)
  }, [])

  const isSyncing = useCallback(
    (owner: string, repo: string): boolean => {
      return syncingRepos.has(`${owner}/${repo}`)
    },
    [syncingRepos]
  )

  /**
   * Sincroniza un repo: clone si no existe, fetch si existe
   */
  const sync = useCallback(
    async (
      owner: string,
      repo: string,
      options?: { branch?: string; token?: string }
    ): Promise<{ success: boolean; error?: string; isNew: boolean }> => {
      const status = await getStatus(owner, repo)

      if (!status.exists) {
        // Clonar
        const result = await clone(owner, repo, options)
        return {
          success: result.success,
          error: result.error,
          isNew: true,
        }
      } else {
        // Fetch
        const result = await fetch(owner, repo, options?.branch)
        return {
          success: result.success,
          error: result.error,
          isNew: false,
        }
      }
    },
    [clone, fetch, getStatus]
  )

  return {
    clone,
    fetch,
    sync,
    getStatus,
    getLocalPath,
    remove,
    listClones,
    cleanup,
    getCloneSize,
    getTotalSize,
    isSyncing,
    syncingRepos,
  }
}

/**
 * Hook combinado que integra repo-sync con detección de conflictos
 */
export interface RepoSyncWithConflictsOptions {
  projectId: string | null
  onConflictsDetected?: (count: number) => void
}

export function useRepoSyncWithConflicts({
  projectId,
  onConflictsDetected,
}: RepoSyncWithConflictsOptions) {
  const repoSync = useRepoSync()
  const {
    conflicts,
    conflictCount,
    detectAllConflicts,
    loadConflicts,
    resolveConflict,
    resolveAllWith,
    loading: conflictsLoading,
    error: conflictsError,
  } = useSyncConflicts(projectId)

  const syncWithConflictCheck = useCallback(
    async (
      owner: string,
      repo: string,
      options?: { branch?: string; token?: string }
    ): Promise<{ success: boolean; error?: string; isNew: boolean }> => {
      const result = await repoSync.sync(owner, repo, options)

      // Si el sync fue exitoso y no es un clone nuevo, detectar conflictos
      if (result.success && !result.isNew && projectId) {
        const detected = await detectAllConflicts()
        onConflictsDetected?.(detected.length)
      }

      return result
    },
    [repoSync, projectId, detectAllConflicts, onConflictsDetected]
  )

  const fetchWithConflictCheck = useCallback(
    async (owner: string, repo: string, branch?: string): Promise<FetchResult> => {
      const result = await repoSync.fetch(owner, repo, branch)

      // Si hubo nuevos commits, detectar conflictos
      if (result.success && result.newCommits && projectId) {
        const detected = await detectAllConflicts()
        onConflictsDetected?.(detected.length)
      }

      return result
    },
    [repoSync, projectId, detectAllConflicts, onConflictsDetected]
  )

  const canSync = useMemo(() => {
    return conflictCount === 0
  }, [conflictCount])

  return {
    ...repoSync,
    sync: syncWithConflictCheck,
    fetch: fetchWithConflictCheck,
    conflicts,
    conflictCount,
    conflictsLoading,
    conflictsError,
    canSync,
    loadConflicts,
    detectAllConflicts,
    resolveConflict,
    resolveAllWith,
  }
}
