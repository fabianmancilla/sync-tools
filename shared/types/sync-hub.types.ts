// Sync Hub types - Unified synchronization view

import type { PRProgressMetrics } from './github.types'

// Sync status for a feature across platforms
export type SyncStatus =
  | 'synced' // All platforms up to date
  | 'pending' // Local changes not synced
  | 'stale' // Remote changes not pulled
  | 'conflict' // Different values across platforms
  | 'unlinked' // Not linked to any platform
  | 'error' // Error in last sync operation

// Conflict information
export interface ConflictInfo {
  field: string
  localValue: string | number | null
  mondayValue?: string | number | null
  githubValue?: string | number | null
  detectedAt: string
}

// Sync status details
export interface SyncStatusDetails {
  status: SyncStatus
  lastSyncedAt?: string
  pendingChanges?: string[]
  conflictDetails?: ConflictInfo[]
  errorMessage?: string
}

// Local feature data for sync view
export interface SyncLocalData {
  exists: boolean
  status?: 'pending' | 'active' | 'completed' | 'paused'
  progress?: number
  description?: string
  keywords?: string[]
  classifiers?: Record<string, string>
  commitsCount?: number
  updatedAt?: string
}

// Monday item data for sync view
export interface SyncMondayData {
  linked: boolean
  itemId?: string
  itemName?: string
  boardId?: string
  status?: string
  columnValues?: Record<string, unknown>
  lastSynced?: string
}

// GitHub issue data for sync view
export interface SyncGitHubData {
  linked: boolean
  issueNumber?: number
  issueTitle?: string
  issueState?: 'open' | 'closed'
  issueUrl?: string
  labels?: string[]
  lastSynced?: string
}

// Unified view of a feature across all platforms
export interface UnifiedSyncItem {
  // Identifiers
  featureId: string
  featureName: string

  // Platform data
  local: SyncLocalData
  monday: SyncMondayData
  github: SyncGitHubData

  // PR progress (not linked, just informational)
  prProgress: PRProgressMetrics

  // Sync status
  syncStatus: SyncStatusDetails
  hasConflicts: boolean
}

// AI link suggestion
export interface LinkSuggestion {
  featureId: string
  featureName: string

  mondaySuggestion?: {
    itemId: string
    itemName: string
    confidence: number // 0-1
    reason: string
  }

  githubSuggestion?: {
    issueNumber: number
    issueTitle: string
    confidence: number // 0-1
    reason: string
  }
}

// Sync Hub statistics
export interface SyncHubStats {
  totalFeatures: number
  linkedToMonday: number
  linkedToGitHub: number
  fullyLinked: number // Linked to both platforms
  synced: number
  pending: number
  conflicts: number
  errors: number
}

// Loading state for each data source
export interface SyncHubLoadingState {
  local: boolean
  monday: boolean
  github: boolean
  suggestions: boolean
}

// Pipeline status (for quick access in Hub)
export type PipelineQuickStatus = 'idle' | 'running' | 'done' | 'error'

// Complete Sync Hub state
export interface SyncHubState {
  projectId: string
  items: UnifiedSyncItem[]
  suggestions: LinkSuggestion[]
  stats: SyncHubStats
  loading: SyncHubLoadingState
  pipelineStatus: PipelineQuickStatus
  lastRefreshed?: string
  error?: string
}

// Sync direction
export type SyncDirection = 'push' | 'pull'

// Sync target platform
export type SyncPlatform = 'monday' | 'github'

// Sync action request
export interface SyncActionRequest {
  projectId: string
  featureId: string
  platform: SyncPlatform
  direction: SyncDirection
}

// Sync action result
export interface SyncActionResult {
  success: boolean
  featureId: string
  platform: SyncPlatform
  action: 'link' | 'unlink' | 'sync' | 'create'
  error?: string
  details?: Record<string, unknown>
}

// Link action request
export interface LinkActionRequest {
  projectId: string
  featureId: string
  platform: SyncPlatform
  targetId: string | number // itemId for Monday, issueNumber for GitHub
}

// Create action request (create issue/item from feature)
export interface CreateActionRequest {
  projectId: string
  featureId: string
  platform: SyncPlatform
  // Optional overrides
  title?: string
  description?: string
  labels?: string[]
}

// Conflict resolution strategy
export type ConflictResolution = 'use-local' | 'use-monday' | 'use-github' | 'merge'

// Resolve conflict request
export interface ResolveConflictRequest {
  projectId: string
  featureId: string
  field: string
  resolution: ConflictResolution
  customValue?: string | number
}

// Sync event for history
export interface SyncEvent {
  id: string
  projectId: string
  platform: SyncPlatform
  featureId?: string
  featureName?: string
  action: 'link' | 'unlink' | 'sync' | 'create' | 'update' | 'resolve_conflict'
  status: 'success' | 'failed'
  details?: string // JSON
  errorMessage?: string
  createdAt: string
  executedAt?: string
}

// Sync Hub refresh options
export interface RefreshOptions {
  platforms?: SyncPlatform[]
  forceRefresh?: boolean
  includeCache?: boolean
}
