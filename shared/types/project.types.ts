// Project types for multiproject support

import type { HITLMode } from './hitl.types'
import type { LocalFeature } from './feature.types'
import type { MondayFieldMapping } from './monday.types'

export type ProjectStatus = 'active' | 'paused' | 'error' | 'unconfigured'

export interface FieldMapping {
  id: string
  featureId: string
  mondayItemId: string
  mondayColumnId?: string
  syncEnabled: boolean
}

export interface ProjectSyncConfig {
  autoSync: boolean
  syncIntervalMinutes?: number
  hitlMode: HITLMode
  branches: string[]
}

// Múltiples boards de Monday para sincronización
export interface SyncBoard {
  id: string
  name: string
  workspaceName?: string
  enabled: boolean
  itemCount?: number
}

// Estado de sincronización de un repo
export type SyncRepoStatus =
  | 'not_cloned' // No existe clone local
  | 'cloning' // Clone en progreso
  | 'synced' // Actualizado con remote
  | 'syncing' // Fetch en progreso
  | 'error' // Error en última operación

// Múltiples repos de GitHub para sincronización
export interface SyncRepo {
  owner: string
  repo: string
  fullName: string
  enabled: boolean
  isPrivate?: boolean
  defaultBranch?: string
  branch?: string // Rama seleccionada por el usuario para sincronizar

  // Auto-sync: clone local gestionado por la app
  localClonePath?: string // Ruta calculada del clone (~/.sync-tools/repos/{owner}/{repo})
  lastFetchAt?: string // ISO timestamp del último fetch exitoso
  lastFetchCommit?: string // SHA del último commit sincronizado
  syncStatus?: SyncRepoStatus // Estado actual de sync
  syncError?: string // Mensaje del último error
}

export interface Project {
  id: string
  name: string
  description?: string | null
  repoPath: string
  // Monday.com integration (per-project)
  mondayBoardId: string | null
  mondayBoardName?: string | null
  mondayFieldMappings: MondayFieldMapping[]
  mondayToken?: string | null
  // GitHub integration (per-project)
  githubOwner?: string | null
  githubRepo?: string | null
  githubToken?: string | null
  githubBranch?: string | null
  // Multi-source sync configuration
  syncBoards?: SyncBoard[]
  syncRepos?: SyncRepo[]
  // Project folder
  folderPath?: string | null
  // Data
  features: Record<string, LocalFeature>
  mappings: FieldMapping[]
  syncConfig: ProjectSyncConfig
  lastSync: string | null
  lastError: string | null
  status: ProjectStatus
  createdAt: string
  updatedAt: string
}

export interface ProjectCreateParams {
  name: string
  repoPath?: string
  mondayBoardId?: string
  mondayBoardName?: string
  mondayToken?: string
  githubOwner?: string
  githubRepo?: string
  githubToken?: string
  githubBranch?: string
}

export interface ProjectUpdateParams {
  id: string
  updates: Partial<Omit<Project, 'id' | 'createdAt'>>
}

export interface ProjectSummary {
  id: string
  name: string
  repoPath: string
  status: ProjectStatus
  lastSync: string | null
  featuresCount: number
  mappingsCount: number
}

export interface ProjectListResult {
  projects: ProjectSummary[]
  total: number
}

export interface ProjectStats {
  totalFeatures: number
  mappedFeatures: number
  lastSyncDate: string | null
  pendingActions: number
  syncHistory: ProjectSyncHistoryEntry[]
  // Propiedades adicionales para UI
  featuresCount: number
  mappingsCount: number
  commitsTracked: number
  recentActivity: Array<{ message: string; date: string }>
}

export interface ProjectSyncHistoryEntry {
  id: string
  executedAt: string
  mode: 'dry-run' | 'apply'
  success: boolean
  actionsCount: number
  error?: string
}
