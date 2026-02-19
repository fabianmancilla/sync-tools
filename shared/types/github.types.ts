// GitHub integration types

export interface GitHubUser {
  login: string
  avatar_url: string
  html_url: string
}

export interface GitHubLabel {
  id: number
  name: string
  color: string
  description?: string
}

export interface GitHubMilestone {
  id: number
  number: number
  title: string
  description: string | null
  state: 'open' | 'closed'
  due_on: string | null
}

export interface GitHubIssue {
  id: number
  number: number
  title: string
  body: string | null
  state: 'open' | 'closed'
  state_reason?: 'completed' | 'reopened' | 'not_planned' | null
  labels: GitHubLabel[]
  assignees: GitHubUser[]
  milestone: GitHubMilestone | null
  user: GitHubUser
  html_url: string
  created_at: string
  updated_at: string
  closed_at: string | null
}

export interface GitHubPullRequest {
  id: number
  number: number
  title: string
  body: string | null
  state: 'open' | 'closed'
  labels: GitHubLabel[]
  assignees: GitHubUser[]
  user: GitHubUser
  html_url: string
  head: {
    ref: string
    sha: string
  }
  base: {
    ref: string
  }
  merged: boolean
  merged_at: string | null
  draft: boolean
  created_at: string
  updated_at: string
  closed_at: string | null
}

export interface GitHubRepoInfo {
  id: number
  name: string
  full_name: string
  description: string | null
  private: boolean
  html_url: string
  default_branch: string
  owner: GitHubUser
}

export interface GitHubTestResult {
  success: boolean
  error?: string
  user?: {
    login: string
    name: string | null
    avatar_url: string
  }
  rateLimit?: {
    limit: number
    remaining: number
    reset: number
  }
}

// Options for listing issues/PRs
export interface GitHubListOptions {
  state?: 'open' | 'closed' | 'all'
  labels?: string
  sort?: 'created' | 'updated' | 'comments'
  direction?: 'asc' | 'desc'
  per_page?: number
  page?: number
}

// Params for creating an issue
export interface GitHubCreateIssueParams {
  title: string
  body?: string
  labels?: string[]
  assignees?: string[]
  milestone?: number
}

// Params for updating an issue
export interface GitHubUpdateIssueParams {
  title?: string
  body?: string
  state?: 'open' | 'closed'
  state_reason?: 'completed' | 'reopened' | 'not_planned'
  labels?: string[]
  assignees?: string[]
  milestone?: number | null
}

// GitHub mapping (feature → issue)
export interface GitHubMapping {
  id: string
  projectId: string
  featureId: string
  githubIssueNumber: number | null
  syncEnabled: boolean
  lastSyncedAt: string | null
  createdAt: string
  updatedAt: string
}

// Cached GitHub item for offline view
export interface GitHubCachedItem {
  id: string
  projectId: string
  itemType: 'issue' | 'pr'
  number: number
  title: string
  state: string
  labels: string[] // JSON stringified in DB
  body: string | null
  htmlUrl: string
  cachedAt: string
}

// GitHub branch from API
export interface GitHubBranch {
  name: string
  commit: {
    sha: string
    url: string
  }
  protected: boolean
}

// PR progress metrics for a feature
export interface PRProgressMetrics {
  openPRs: number
  mergedPRs: number
  totalPRs: number
  relatedPRs: Array<{
    number: number
    title: string
    state: 'open' | 'closed'
    merged: boolean
    htmlUrl: string
  }>
}
