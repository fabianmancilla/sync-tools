import type { IpcMain } from 'electron'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join } from 'path'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { safeHandle } from './ipc-wrapper'
import type { RepoConfig } from '../../../shared/types/config.types'

const REPOS_CONFIG_PATH = join(process.cwd(), 'config', 'repos.json')

function loadRepos(): RepoConfig[] {
  try {
    if (!existsSync(REPOS_CONFIG_PATH)) {
      return []
    }
    const data = readFileSync(REPOS_CONFIG_PATH, 'utf-8')
    const parsed = JSON.parse(data)
    return parsed.repositories || []
  } catch {
    return []
  }
}

function saveRepos(repos: RepoConfig[]): void {
  const data = { repositories: repos }
  writeFileSync(REPOS_CONFIG_PATH, JSON.stringify(data, null, 2))
}

export function registerReposHandlers(ipcMain: IpcMain) {
  // List all repositories
  safeHandle(ipcMain, IPC_CHANNELS.REPOS_LIST, async (): Promise<RepoConfig[]> => {
    return loadRepos()
  })

  // Get a specific repository
  safeHandle(ipcMain, IPC_CHANNELS.REPOS_GET, async (_event, id: string): Promise<RepoConfig | null> => {
    const repos = loadRepos()
    return repos.find((r) => r.id === id) || null
  })

  // Add a new repository
  safeHandle(
    ipcMain,
    IPC_CHANNELS.REPOS_ADD,
    async (_event, repo: Omit<RepoConfig, 'id'>): Promise<RepoConfig> => {
      const repos = loadRepos()
      const newRepo: RepoConfig = {
        ...repo,
        id: `repo-${Date.now()}`,
      }
      repos.push(newRepo)
      saveRepos(repos)
      return newRepo
    }
  )

  // Update a repository
  safeHandle(
    ipcMain,
    IPC_CHANNELS.REPOS_UPDATE,
    async (_event, id: string, updates: Partial<RepoConfig>): Promise<RepoConfig | null> => {
      const repos = loadRepos()
      const index = repos.findIndex((r) => r.id === id)
      if (index === -1) return null

      repos[index] = { ...repos[index], ...updates }
      saveRepos(repos)
      return repos[index]
    }
  )

  // Delete a repository
  safeHandle(ipcMain, IPC_CHANNELS.REPOS_DELETE, async (_event, id: string): Promise<boolean> => {
    const repos = loadRepos()
    const filtered = repos.filter((r) => r.id !== id)
    if (filtered.length === repos.length) return false

    saveRepos(filtered)
    return true
  })

  // Toggle repository enabled state
  safeHandle(
    ipcMain,
    IPC_CHANNELS.REPOS_TOGGLE,
    async (_event, id: string): Promise<RepoConfig | null> => {
      const repos = loadRepos()
      const repo = repos.find((r) => r.id === id)
      if (!repo) return null

      repo.enabled = !repo.enabled
      saveRepos(repos)
      return repo
    }
  )
}
