import { useCallback, useState, useEffect } from 'react'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'

interface GitHubUser {
  login: string
  name: string | null
  avatar_url: string
}

interface GitHubRateLimit {
  limit: number
  remaining: number
  reset: number
}

interface GitHubTestResult {
  success: boolean
  error?: string
  user?: GitHubUser
  rateLimit?: GitHubRateLimit
}

interface GitHubRepoInfo {
  id: number
  name: string
  full_name: string
  description: string | null
  private: boolean
  html_url: string
  default_branch: string
  owner: {
    login: string
    avatar_url: string
  }
}

interface GitHubRepoAccessResult {
  accessible: boolean
  error?: string
  repoInfo?: GitHubRepoInfo
}

interface GitRemoteInfo {
  owner: string | null
  repo: string | null
  url: string | null
}

/**
 * Hook para probar la conexión con GitHub
 */
export function useGitHubTest() {
  const [result, setResult] = useState<GitHubTestResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const test = useCallback(async (token?: string) => {
    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<GitHubTestResult>(IPC_CHANNELS.GITHUB_TEST, token)
      setResult(result)
      if (!result.success) {
        setError(result.error || 'Error de conexión')
      }
      return result
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Error al probar conexión'
      setError(errorMsg)
      setResult({ success: false, error: errorMsg })
      return { success: false, error: errorMsg }
    } finally {
      setLoading(false)
    }
  }, [])

  return { result, loading, error, test }
}

/**
 * Hook para detectar el remote origin de un repo local
 */
export function useGitRemoteInfo(projectIdOrPath: string | null) {
  const [remoteInfo, setRemoteInfo] = useState<GitRemoteInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const detect = useCallback(async () => {
    if (!projectIdOrPath) {
      setRemoteInfo(null)
      return null
    }

    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<GitRemoteInfo>(
        IPC_CHANNELS.GIT_REMOTE_INFO,
        projectIdOrPath
      )
      setRemoteInfo(result)
      return result
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Error al detectar remote'
      setError(errorMsg)
      return null
    } finally {
      setLoading(false)
    }
  }, [projectIdOrPath])

  return { remoteInfo, loading, error, detect }
}

/**
 * Hook para verificar acceso a un repo de GitHub
 */
export function useGitHubRepoAccess() {
  const [result, setResult] = useState<GitHubRepoAccessResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const checkAccess = useCallback(
    async (token: string | undefined, owner: string, repo: string) => {
      setLoading(true)
      setError(null)

      try {
        const result = await window.api.invoke<GitHubRepoAccessResult>(
          IPC_CHANNELS.GITHUB_REPO_INFO,
          token,
          owner,
          repo
        )
        setResult(result)
        if (!result.accessible) {
          setError(result.error || 'No se puede acceder al repositorio')
        }
        return result
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Error al verificar repositorio'
        setError(errorMsg)
        setResult({ accessible: false, error: errorMsg })
        return { accessible: false, error: errorMsg }
      } finally {
        setLoading(false)
      }
    },
    []
  )

  return { result, loading, error, checkAccess }
}

/**
 * Hook combinado para operaciones GitHub
 */
export function useGitHub() {
  const testConnection = useCallback(async (token?: string) => {
    return window.api.invoke<GitHubTestResult>(IPC_CHANNELS.GITHUB_TEST, token)
  }, [])

  const getRemoteInfo = useCallback(async (projectIdOrPath: string) => {
    return window.api.invoke<GitRemoteInfo>(IPC_CHANNELS.GIT_REMOTE_INFO, projectIdOrPath)
  }, [])

  const checkRepoAccess = useCallback(
    async (token: string | undefined, owner: string, repo: string) => {
      return window.api.invoke<GitHubRepoAccessResult>(
        IPC_CHANNELS.GITHUB_REPO_INFO,
        token,
        owner,
        repo
      )
    },
    []
  )

  return { testConnection, getRemoteInfo, checkRepoAccess }
}

// Tipos para branches
interface GitHubBranch {
  name: string
  commit: {
    sha: string
    url: string
  }
  protected: boolean
}

interface GitBranch {
  name: string
  current: boolean
  lastCommit: string
  lastCommitDate: string
}

export interface BranchInfo {
  name: string
  source: 'github' | 'local'
  isDefault?: boolean
  isCurrent?: boolean
}

/**
 * Hook para obtener ramas combinadas de GitHub y local
 */
export function useGitHubBranches(
  projectId: string | null,
  owner: string | null,
  repo: string | null,
  token?: string
) {
  const [branches, setBranches] = useState<BranchInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetch = useCallback(async () => {
    if (!owner || !repo) {
      setBranches([])
      return
    }

    setLoading(true)
    setError(null)

    try {
      const allBranches: BranchInfo[] = []
      const seen = new Set<string>()
      let defaultBranch: string | null = null

      // 1. Obtener ramas de GitHub
      if (token) {
        try {
          const githubBranches = await window.api.invoke<GitHubBranch[]>(
            IPC_CHANNELS.GITHUB_BRANCHES,
            token,
            owner,
            repo
          )

          // Obtener info del repo para saber el default branch
          const repoAccess = await window.api.invoke<GitHubRepoAccessResult>(
            IPC_CHANNELS.GITHUB_REPO_INFO,
            token,
            owner,
            repo
          )
          defaultBranch = repoAccess.repoInfo?.default_branch || null

          for (const branch of githubBranches) {
            seen.add(branch.name)
            allBranches.push({
              name: branch.name,
              source: 'github',
              isDefault: branch.name === defaultBranch,
            })
          }
        } catch (err) {
          console.warn('Error fetching GitHub branches:', err)
        }
      }

      // 2. Obtener ramas locales (si hay projectId)
      if (projectId) {
        try {
          const localBranches = await window.api.invoke<GitBranch[]>(
            IPC_CHANNELS.GIT_BRANCHES,
            projectId
          )

          for (const branch of localBranches) {
            // Filtrar ramas remotas (origin/xxx, remotes/xxx)
            if (branch.name.includes('/')) continue

            if (!seen.has(branch.name)) {
              allBranches.push({
                name: branch.name,
                source: 'local',
                isCurrent: branch.current,
                isDefault: branch.name === defaultBranch,
              })
            } else {
              // Actualizar con info local
              const existing = allBranches.find((b) => b.name === branch.name)
              if (existing) {
                existing.isCurrent = branch.current
              }
            }
          }
        } catch (err) {
          console.warn('Error fetching local branches:', err)
        }
      }

      // Ordenar: default primero, luego current, luego alfabético
      allBranches.sort((a, b) => {
        if (a.isDefault && !b.isDefault) return -1
        if (!a.isDefault && b.isDefault) return 1
        if (a.isCurrent && !b.isCurrent) return -1
        if (!a.isCurrent && b.isCurrent) return 1
        return a.name.localeCompare(b.name)
      })

      setBranches(allBranches)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al obtener ramas')
    } finally {
      setLoading(false)
    }
  }, [projectId, owner, repo, token])

  useEffect(() => {
    fetch()
  }, [fetch])

  return { branches, loading, error, refresh: fetch }
}
