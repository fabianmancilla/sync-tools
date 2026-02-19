import { SettingsService } from './settings.service'
import type {
  GitHubIssue,
  GitHubPullRequest,
  GitHubLabel,
  GitHubBranch,
  GitHubListOptions,
  GitHubCreateIssueParams,
  GitHubUpdateIssueParams,
  GitHubRepoInfo,
  GitHubTestResult,
} from '../../../shared/types/github.types'

// Re-export types for backward compatibility
export type { GitHubRepoInfo, GitHubTestResult }

export class GitHubService {
  private token: string

  constructor(token?: string) {
    // Usar token proporcionado o fallback a token global
    this.token = token || SettingsService.getIntegrations().githubToken || ''
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    if (!this.token) {
      throw new Error('GitHub token not configured')
    }

    const response = await fetch(`https://api.github.com${endpoint}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: 'application/vnd.github.v3+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...options.headers,
      },
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({}))
      throw new Error(
        error.message || `GitHub API error: ${response.status} ${response.statusText}`
      )
    }

    return response.json()
  }

  /**
   * Test GitHub connection and return user info
   */
  async testConnection(): Promise<GitHubTestResult> {
    if (!this.token) {
      return {
        success: false,
        error: 'Token de GitHub no configurado',
      }
    }

    try {
      const response = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: 'application/vnd.github.v3+json',
        },
      })

      if (!response.ok) {
        const error = await response.json().catch(() => ({}))
        return {
          success: false,
          error: error.message || `Error ${response.status}: ${response.statusText}`,
        }
      }

      const user = await response.json()

      // Get rate limit info
      const rateLimitResponse = await fetch('https://api.github.com/rate_limit', {
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: 'application/vnd.github.v3+json',
        },
      })
      const rateLimit = await rateLimitResponse.json()

      return {
        success: true,
        user: {
          login: user.login,
          name: user.name,
          avatar_url: user.avatar_url,
        },
        rateLimit: {
          limit: rateLimit.rate?.limit ?? 0,
          remaining: rateLimit.rate?.remaining ?? 0,
          reset: rateLimit.rate?.reset ?? 0,
        },
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error desconocido',
      }
    }
  }

  /**
   * Get repository info
   */
  async getRepoInfo(owner: string, repo: string): Promise<GitHubRepoInfo> {
    return this.request<GitHubRepoInfo>(`/repos/${owner}/${repo}`)
  }

  /**
   * Check if repo is accessible
   */
  async checkRepoAccess(
    owner: string,
    repo: string
  ): Promise<{
    accessible: boolean
    error?: string
    repoInfo?: GitHubRepoInfo
  }> {
    try {
      const repoInfo = await this.getRepoInfo(owner, repo)
      return {
        accessible: true,
        repoInfo,
      }
    } catch (error) {
      return {
        accessible: false,
        error: error instanceof Error ? error.message : 'Error desconocido',
      }
    }
  }

  // ============================================
  // Issues API
  // ============================================

  /**
   * Get issues from a repository
   */
  async getIssues(
    owner: string,
    repo: string,
    options: GitHubListOptions = {}
  ): Promise<GitHubIssue[]> {
    const params = new URLSearchParams()
    if (options.state) params.set('state', options.state)
    if (options.labels) params.set('labels', options.labels)
    if (options.sort) params.set('sort', options.sort)
    if (options.direction) params.set('direction', options.direction)
    if (options.per_page) params.set('per_page', options.per_page.toString())
    if (options.page) params.set('page', options.page.toString())

    const query = params.toString()
    const endpoint = `/repos/${owner}/${repo}/issues${query ? `?${query}` : ''}`

    // GitHub API returns both issues and PRs, filter out PRs
    const items = await this.request<GitHubIssue[]>(endpoint)
    return items.filter((item) => !('pull_request' in item))
  }

  /**
   * Get a single issue
   */
  async getIssue(owner: string, repo: string, issueNumber: number): Promise<GitHubIssue> {
    return this.request<GitHubIssue>(`/repos/${owner}/${repo}/issues/${issueNumber}`)
  }

  /**
   * Create a new issue
   */
  async createIssue(
    owner: string,
    repo: string,
    params: GitHubCreateIssueParams
  ): Promise<GitHubIssue> {
    return this.request<GitHubIssue>(`/repos/${owner}/${repo}/issues`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
  }

  /**
   * Update an existing issue
   */
  async updateIssue(
    owner: string,
    repo: string,
    issueNumber: number,
    params: GitHubUpdateIssueParams
  ): Promise<GitHubIssue> {
    return this.request<GitHubIssue>(`/repos/${owner}/${repo}/issues/${issueNumber}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
  }

  /**
   * Search issues in a repository
   */
  async searchIssues(
    owner: string,
    repo: string,
    query: string,
    options: { state?: 'open' | 'closed'; per_page?: number } = {}
  ): Promise<GitHubIssue[]> {
    const searchQuery = `repo:${owner}/${repo} is:issue ${query}${options.state ? ` state:${options.state}` : ''}`
    const params = new URLSearchParams({
      q: searchQuery,
      per_page: (options.per_page || 30).toString(),
    })

    const response = await this.request<{ items: GitHubIssue[] }>(
      `/search/issues?${params.toString()}`
    )
    return response.items
  }

  // ============================================
  // Pull Requests API (read-only for progress tracking)
  // ============================================

  /**
   * Get pull requests from a repository
   */
  async getPullRequests(
    owner: string,
    repo: string,
    options: GitHubListOptions = {}
  ): Promise<GitHubPullRequest[]> {
    const params = new URLSearchParams()
    if (options.state) params.set('state', options.state)
    if (options.sort) params.set('sort', options.sort)
    if (options.direction) params.set('direction', options.direction)
    if (options.per_page) params.set('per_page', options.per_page.toString())
    if (options.page) params.set('page', options.page.toString())

    const query = params.toString()
    const endpoint = `/repos/${owner}/${repo}/pulls${query ? `?${query}` : ''}`

    return this.request<GitHubPullRequest[]>(endpoint)
  }

  /**
   * Get a single pull request
   */
  async getPullRequest(owner: string, repo: string, prNumber: number): Promise<GitHubPullRequest> {
    return this.request<GitHubPullRequest>(`/repos/${owner}/${repo}/pulls/${prNumber}`)
  }

  // ============================================
  // Labels API
  // ============================================

  /**
   * Get labels from a repository
   */
  async getLabels(owner: string, repo: string): Promise<GitHubLabel[]> {
    return this.request<GitHubLabel[]>(`/repos/${owner}/${repo}/labels`)
  }

  // ============================================
  // Branches API
  // ============================================

  /**
   * Get branches from a repository
   */
  async getBranches(
    owner: string,
    repo: string,
    options: { per_page?: number; page?: number } = {}
  ): Promise<GitHubBranch[]> {
    const params = new URLSearchParams()
    params.set('per_page', (options.per_page || 100).toString())
    if (options.page) params.set('page', options.page.toString())

    const query = params.toString()
    const endpoint = `/repos/${owner}/${repo}/branches${query ? `?${query}` : ''}`

    return this.request<GitHubBranch[]>(endpoint)
  }
}
