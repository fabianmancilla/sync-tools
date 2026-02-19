import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { GitHubService } from '../services/github.service'
import { GitHubMappingService } from '../services/github-mapping.service'
import type {
  GitHubListOptions,
  GitHubCreateIssueParams,
  GitHubUpdateIssueParams,
} from '../../../shared/types/github.types'
import { safeHandle } from './ipc-wrapper'

export function registerGitHubHandlers(ipcMain: IpcMain) {
  safeHandle(ipcMain, IPC_CHANNELS.GITHUB_TEST, async (_event, token?: string) => {
    const service = new GitHubService(token)
    return service.testConnection()
  })

  // Get repo info and check access
  safeHandle(
    ipcMain,
    IPC_CHANNELS.GITHUB_REPO_INFO,
    async (_event, token: string | undefined, owner: string, repo: string) => {
      const service = new GitHubService(token)
      return service.checkRepoAccess(owner, repo)
    }
  )

  // ============================================
  // Issues
  // ============================================

  // Get issues
  safeHandle(
    ipcMain,
    IPC_CHANNELS.GITHUB_ISSUES,
    async (
      _event,
      token: string | undefined,
      owner: string,
      repo: string,
      options?: GitHubListOptions
    ) => {
      const service = new GitHubService(token)
      return service.getIssues(owner, repo, options)
    }
  )

  // Get single issue
  safeHandle(
    ipcMain,
    IPC_CHANNELS.GITHUB_ISSUE,
    async (_event, token: string | undefined, owner: string, repo: string, issueNumber: number) => {
      const service = new GitHubService(token)
      return service.getIssue(owner, repo, issueNumber)
    }
  )

  // Create issue
  safeHandle(
    ipcMain,
    IPC_CHANNELS.GITHUB_CREATE_ISSUE,
    async (
      _event,
      token: string | undefined,
      owner: string,
      repo: string,
      params: GitHubCreateIssueParams
    ) => {
      const service = new GitHubService(token)
      return service.createIssue(owner, repo, params)
    }
  )

  // Update issue
  safeHandle(
    ipcMain,
    IPC_CHANNELS.GITHUB_UPDATE_ISSUE,
    async (
      _event,
      token: string | undefined,
      owner: string,
      repo: string,
      issueNumber: number,
      params: GitHubUpdateIssueParams
    ) => {
      const service = new GitHubService(token)
      return service.updateIssue(owner, repo, issueNumber, params)
    }
  )

  // Search issues
  safeHandle(
    ipcMain,
    IPC_CHANNELS.GITHUB_SEARCH_ISSUES,
    async (
      _event,
      token: string | undefined,
      owner: string,
      repo: string,
      query: string,
      options?: { state?: 'open' | 'closed'; per_page?: number }
    ) => {
      const service = new GitHubService(token)
      return service.searchIssues(owner, repo, query, options)
    }
  )

  // ============================================
  // Pull Requests
  // ============================================

  // Get PRs
  safeHandle(
    ipcMain,
    IPC_CHANNELS.GITHUB_PULL_REQUESTS,
    async (
      _event,
      token: string | undefined,
      owner: string,
      repo: string,
      options?: GitHubListOptions
    ) => {
      const service = new GitHubService(token)
      return service.getPullRequests(owner, repo, options)
    }
  )

  // Get single PR
  safeHandle(
    ipcMain,
    IPC_CHANNELS.GITHUB_PULL_REQUEST,
    async (_event, token: string | undefined, owner: string, repo: string, prNumber: number) => {
      const service = new GitHubService(token)
      return service.getPullRequest(owner, repo, prNumber)
    }
  )

  // ============================================
  // Labels
  // ============================================

  safeHandle(
    ipcMain,
    IPC_CHANNELS.GITHUB_LABELS,
    async (_event, token: string | undefined, owner: string, repo: string) => {
      const service = new GitHubService(token)
      return service.getLabels(owner, repo)
    }
  )

  // ============================================
  // Branches
  // ============================================

  safeHandle(
    ipcMain,
    IPC_CHANNELS.GITHUB_BRANCHES,
    async (_event, token: string | undefined, owner: string, repo: string) => {
      const service = new GitHubService(token)
      return service.getBranches(owner, repo)
    }
  )

  // ============================================
  // GitHub Mappings
  // ============================================

  // Get mapping for a feature
  safeHandle(
    ipcMain,
    IPC_CHANNELS.GITHUB_MAPPING_GET,
    async (_event, projectId: string, featureId: string) => {
      return GitHubMappingService.get(projectId, featureId)
    }
  )

  // List all mappings for a project
  safeHandle(ipcMain, IPC_CHANNELS.GITHUB_MAPPING_LIST, async (_event, projectId: string) => {
    return GitHubMappingService.list(projectId)
  })

  // Save mapping
  safeHandle(
    ipcMain,
    IPC_CHANNELS.GITHUB_MAPPING_SAVE,
    async (
      _event,
      projectId: string,
      featureId: string,
      issueNumber: number | null,
      syncEnabled?: boolean
    ) => {
      return GitHubMappingService.save(projectId, featureId, issueNumber, syncEnabled)
    }
  )

  // Delete mapping
  safeHandle(
    ipcMain,
    IPC_CHANNELS.GITHUB_MAPPING_DELETE,
    async (_event, projectId: string, featureId: string) => {
      return GitHubMappingService.delete(projectId, featureId)
    }
  )
}
