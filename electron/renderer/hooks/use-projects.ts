import { useCallback, useEffect, useState } from 'react'
import type {
  Project,
  ProjectCreateParams,
  ProjectListResult,
  ProjectSummary,
  ProjectStats,
} from '../../../shared/types/project.types'

const IPC = {
  PROJECT_LIST: 'project:list',
  PROJECT_GET: 'project:get',
  PROJECT_CREATE: 'project:create',
  PROJECT_UPDATE: 'project:update',
  PROJECT_DELETE: 'project:delete',
  PROJECT_TOGGLE_STATUS: 'project:toggleStatus',
  PROJECT_GET_STATS: 'project:getStats',
}

/**
 * Hook for listing all projects
 */
export function useProjectList() {
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<ProjectListResult>(IPC.PROJECT_LIST)
      setProjects(result?.projects ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load projects')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { projects, loading, error, refresh }
}

/**
 * Hook for getting a single project
 */
export function useProject(projectId: string | null) {
  const [project, setProject] = useState<Project | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!projectId) {
      setProject(null)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<Project | null>(IPC.PROJECT_GET, projectId)
      setProject(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load project')
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { project, loading, error, refresh }
}

/**
 * Hook for project CRUD operations
 */
export function useProjectOperations() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const createProject = useCallback(
    async (params: ProjectCreateParams): Promise<Project | null> => {
      setLoading(true)
      setError(null)

      try {
        const result = await window.api.invoke<Project>(IPC.PROJECT_CREATE, params)
        return result ?? null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to create project'
        setError(message)
        return null
      } finally {
        setLoading(false)
      }
    },
    []
  )

  const updateProject = useCallback(
    async (id: string, updates: Partial<Project>): Promise<Project | null> => {
      setLoading(true)
      setError(null)

      try {
        const result = await window.api.invoke<Project | null>(IPC.PROJECT_UPDATE, id, updates)
        return result ?? null
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to update project'
        setError(message)
        return null
      } finally {
        setLoading(false)
      }
    },
    []
  )

  const deleteProject = useCallback(async (id: string): Promise<boolean> => {
    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<boolean>(IPC.PROJECT_DELETE, id)
      return result ?? false
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete project'
      setError(message)
      return false
    } finally {
      setLoading(false)
    }
  }, [])

  const toggleStatus = useCallback(async (id: string): Promise<Project | null> => {
    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<Project | null>(IPC.PROJECT_TOGGLE_STATUS, id)
      return result ?? null
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to toggle project status'
      setError(message)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  return {
    loading,
    error,
    createProject,
    updateProject,
    deleteProject,
    toggleStatus,
  }
}

/**
 * Hook for project statistics
 */
export function useProjectStats(projectId: string | null) {
  const [stats, setStats] = useState<ProjectStats | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!projectId) {
      setStats(null)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<ProjectStats | null>(IPC.PROJECT_GET_STATS, projectId)
      setStats(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load stats')
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { stats, loading, error, refresh }
}
