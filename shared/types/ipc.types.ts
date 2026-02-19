// IPC communication types

import type { SyncReport } from './pipeline.types'
import type { RepoConfig, FeatureMapConfig, AppConfig } from './config.types'

// Pipeline IPC
export interface PipelineRunParams {
  repoId: string
  dryRun?: boolean
}

export interface PipelineRunResult {
  success: boolean
  report?: SyncReport
  error?: string
}

// Config IPC
export interface ConfigGetResult {
  repos: RepoConfig[]
  appConfig: AppConfig
}

// Repos IPC
export interface RepoAddParams {
  path: string
  name: string
  mondayBoardId: string
}

export interface RepoUpdateParams {
  id: string
  updates: Partial<RepoConfig>
}

// Feature Map IPC
export interface FeatureMapGetParams {
  repoId: string
}

export interface FeatureMapSaveParams {
  repoId: string
  featureMap: FeatureMapConfig
}

export interface FeatureMapPreviewParams {
  repoId: string
  featureMap: FeatureMapConfig
}

export interface FeatureMapPreviewResult {
  matchedCommits: Array<{
    commit: string
    message: string
    featureId: string
    featureName: string
  }>
  unmatchedCommits: Array<{
    commit: string
    message: string
  }>
}

// Git IPC
export interface GitFileNode {
  name: string
  path: string
  type: 'file' | 'directory'
  children?: GitFileNode[]
}

export interface GitStatusResult {
  branch: string
  ahead: number
  behind: number
  modified: string[]
  staged: string[]
  untracked: string[]
}

// HITL IPC
// Nota: HITLAction principal está definido en hitl.types.ts

export interface HITLApproveParams {
  actionIds: string[]
}

export interface HITLRejectParams {
  actionIds: string[]
  reason?: string
}

// History IPC
export interface HistoryEntry {
  id: string
  repo: string
  executed_at: string
  mode: 'dry-run' | 'apply'
  summary: {
    total_actions: number
    successful: number
    failed: number
  }
}

export interface HistoryListResult {
  entries: HistoryEntry[]
  total: number
}

// System IPC
export interface SelectFolderResult {
  canceled: boolean
  path?: string
}
