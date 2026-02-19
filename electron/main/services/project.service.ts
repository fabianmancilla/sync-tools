import { existsSync } from 'fs'
import { basename } from 'path'
import { databaseService } from './database.service'
import type {
  Project,
  ProjectCreateParams,
  ProjectSummary,
  ProjectListResult,
  ProjectStats,
  ProjectSyncHistoryEntry,
  ProjectSyncConfig,
  SyncRepo,
} from '../../../shared/types/project.types'
import type { LocalFeature } from '../../../shared/types/feature.types'
import type { MondayFieldMapping } from '../../../shared/types/monday.types'

interface ProjectRow {
  id: string
  name: string
  repo_path: string | null
  monday_board_id: string | null
  monday_board_name: string | null
  monday_field_mappings: string | null
  monday_token: string | null
  github_owner: string | null
  github_repo: string | null
  github_token: string | null
  github_branch: string | null
  sync_repos: string | null
  description: string | null
  folder_path: string | null
  auto_sync: number
  sync_interval_minutes: number | null
  hitl_mode: string
  branches: string
  last_sync: string | null
  last_error: string | null
  status: string
  created_at: string
  updated_at: string
}

interface FeatureRow {
  id: string
  project_id: string
  name: string
  description: string
  keywords: string
  patterns: string
  monday_item_id: string | null
  monday_item_name: string | null
  progress: number
  status: string
  classifiers: string | null
  metadata: string | null
  created_at: string
  updated_at: string
}

interface MappingRow {
  id: string
  project_id: string
  feature_id: string
  monday_item_id: string
  monday_column_id: string | null
  sync_enabled: number
  created_at: string
}

interface SyncHistoryRow {
  id: string
  project_id: string
  executed_at: string
  mode: string
  success: number
  actions_count: number
  error: string | null
  details: string | null
}

function generateId(): string {
  return `proj-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

function rowToProject(
  row: ProjectRow,
  features: Record<string, LocalFeature>,
  mappings: Project['mappings']
): Project {
  const mondayFieldMappings: MondayFieldMapping[] = row.monday_field_mappings
    ? JSON.parse(row.monday_field_mappings)
    : []

  const syncRepos: SyncRepo[] = row.sync_repos ? JSON.parse(row.sync_repos) : []

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    repoPath: row.repo_path || '',
    mondayBoardId: row.monday_board_id,
    mondayBoardName: row.monday_board_name,
    mondayFieldMappings,
    mondayToken: row.monday_token,
    githubOwner: row.github_owner,
    githubRepo: row.github_repo,
    githubToken: row.github_token,
    githubBranch: row.github_branch,
    syncRepos,
    folderPath: row.folder_path,
    features,
    mappings,
    syncConfig: {
      autoSync: row.auto_sync === 1,
      syncIntervalMinutes: row.sync_interval_minutes ?? undefined,
      hitlMode: row.hitl_mode as ProjectSyncConfig['hitlMode'],
      branches: JSON.parse(row.branches),
    },
    lastSync: row.last_sync,
    lastError: row.last_error,
    status: row.status as Project['status'],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export class ProjectService {
  /**
   * List all projects as summaries
   */
  static list(): ProjectListResult {
    const db = databaseService.getDb()

    const rows = db
      .prepare(
        `
      SELECT p.*,
             COUNT(DISTINCT f.id) as features_count,
             COUNT(DISTINCT m.id) as mappings_count
      FROM projects p
      LEFT JOIN features f ON f.project_id = p.id
      LEFT JOIN mappings m ON m.project_id = p.id
      GROUP BY p.id
      ORDER BY p.name
    `
      )
      .all() as (ProjectRow & { features_count: number; mappings_count: number })[]

    const summaries: ProjectSummary[] = rows.map((row) => ({
      id: row.id,
      name: row.name,
      repoPath: row.repo_path || '',
      status: row.status as Project['status'],
      lastSync: row.last_sync,
      featuresCount: row.features_count,
      mappingsCount: row.mappings_count,
    }))

    return {
      projects: summaries,
      total: summaries.length,
    }
  }

  /**
   * Get a project by ID with all related data
   */
  static get(id: string): Project | null {
    const db = databaseService.getDb()

    const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as ProjectRow | undefined
    if (!row) return null

    // Get features
    const featureRows = db
      .prepare('SELECT * FROM features WHERE project_id = ?')
      .all(id) as FeatureRow[]
    const features: Record<string, LocalFeature> = {}

    for (const f of featureRows) {
      // Get commits for this feature
      const commitRows = db
        .prepare(
          `
        SELECT hash, short_hash, message, date, author, matched_keywords
        FROM feature_commits WHERE feature_id = ?
      `
        )
        .all(f.id) as Array<{
        hash: string
        short_hash: string
        message: string
        date: string
        author: string
        matched_keywords: string
      }>

      features[f.id] = {
        id: f.id,
        name: f.name,
        description: f.description,
        keywords: JSON.parse(f.keywords),
        patterns: JSON.parse(f.patterns),
        mondayItemId: f.monday_item_id ?? undefined,
        mondayItemName: f.monday_item_name ?? undefined,
        progress: f.progress,
        status: f.status as LocalFeature['status'],
        commits: commitRows.map((c) => ({
          hash: c.hash,
          shortHash: c.short_hash,
          message: c.message,
          date: c.date,
          author: c.author,
          matchedKeywords: JSON.parse(c.matched_keywords),
        })),
        classifiers: f.classifiers ? JSON.parse(f.classifiers) : {},
        metadata: f.metadata ? JSON.parse(f.metadata) : {},
        createdAt: f.created_at,
        updatedAt: f.updated_at,
      }
    }

    // Get mappings
    const mappingRows = db
      .prepare('SELECT * FROM mappings WHERE project_id = ?')
      .all(id) as MappingRow[]
    const mappings = mappingRows.map((m) => ({
      id: m.id,
      featureId: m.feature_id,
      mondayItemId: m.monday_item_id,
      mondayColumnId: m.monday_column_id ?? undefined,
      syncEnabled: m.sync_enabled === 1,
    }))

    return rowToProject(row, features, mappings)
  }

  /**
   * Create a new project (repoPath is now optional)
   */
  static create(params: ProjectCreateParams): Project {
    const db = databaseService.getDb()

    // Validate repo path exists if provided
    if (params.repoPath && !existsSync(params.repoPath)) {
      throw new Error(`Repository path does not exist: ${params.repoPath}`)
    }

    // Check if repo is already added (only if repoPath is provided)
    if (params.repoPath) {
      const existing = db
        .prepare('SELECT id, name FROM projects WHERE repo_path = ?')
        .get(params.repoPath) as { id: string; name: string } | undefined
      if (existing) {
        throw new Error(`Repository already added as project: ${existing.name}`)
      }
    }

    const now = new Date().toISOString()
    const id = generateId()
    const name = params.name || (params.repoPath ? basename(params.repoPath) : 'Nuevo Proyecto')

    db.prepare(
      `
      INSERT INTO projects (id, name, repo_path, monday_board_id, monday_board_name, monday_field_mappings, monday_token, github_owner, github_repo, github_token, auto_sync, hitl_mode, branches, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, '[]', ?, ?, ?, ?, 0, 'low-confidence', '["main", "master"]', ?, ?, ?)
    `
    ).run(
      id,
      name,
      params.repoPath || null,
      params.mondayBoardId || null,
      params.mondayBoardName || null,
      params.mondayToken || null,
      params.githubOwner || null,
      params.githubRepo || null,
      params.githubToken || null,
      params.mondayBoardId ? 'active' : 'unconfigured',
      now,
      now
    )

    return this.get(id)!
  }

  /**
   * Update a project
   */
  static update(id: string, updates: Partial<Omit<Project, 'id' | 'createdAt'>>): Project | null {
    const db = databaseService.getDb()
    const now = new Date().toISOString()

    const project = this.get(id)
    if (!project) return null

    // Build update query dynamically
    const fields: string[] = ['updated_at = ?']
    const values: unknown[] = [now]

    if (updates.name !== undefined) {
      fields.push('name = ?')
      values.push(updates.name)
    }
    if (updates.repoPath !== undefined) {
      fields.push('repo_path = ?')
      values.push(updates.repoPath || null)
    }
    if (updates.description !== undefined) {
      fields.push('description = ?')
      values.push(updates.description)
    }
    if (updates.mondayBoardId !== undefined) {
      fields.push('monday_board_id = ?')
      values.push(updates.mondayBoardId)
    }
    if (updates.mondayBoardName !== undefined) {
      fields.push('monday_board_name = ?')
      values.push(updates.mondayBoardName)
    }
    if (updates.mondayFieldMappings !== undefined) {
      fields.push('monday_field_mappings = ?')
      values.push(JSON.stringify(updates.mondayFieldMappings))
    }
    if (updates.mondayToken !== undefined) {
      fields.push('monday_token = ?')
      values.push(updates.mondayToken)
    }
    if (updates.githubOwner !== undefined) {
      fields.push('github_owner = ?')
      values.push(updates.githubOwner)
    }
    if (updates.githubRepo !== undefined) {
      fields.push('github_repo = ?')
      values.push(updates.githubRepo)
    }
    if (updates.githubToken !== undefined) {
      fields.push('github_token = ?')
      values.push(updates.githubToken)
    }
    if (updates.githubBranch !== undefined) {
      fields.push('github_branch = ?')
      values.push(updates.githubBranch)
    }
    if (updates.syncRepos !== undefined) {
      fields.push('sync_repos = ?')
      values.push(JSON.stringify(updates.syncRepos))

      // Sincronizar campos legacy con el primer repo habilitado
      const primaryRepo = updates.syncRepos.find((r) => r.enabled)
      if (primaryRepo) {
        fields.push('github_owner = ?', 'github_repo = ?', 'github_branch = ?')
        values.push(primaryRepo.owner, primaryRepo.repo, primaryRepo.branch || null)
      }
    }
    if (updates.folderPath !== undefined) {
      fields.push('folder_path = ?')
      values.push(updates.folderPath)
    }
    if (updates.lastSync !== undefined) {
      fields.push('last_sync = ?')
      values.push(updates.lastSync)
    }
    if (updates.lastError !== undefined) {
      fields.push('last_error = ?')
      values.push(updates.lastError)
    }
    if (updates.status !== undefined) {
      fields.push('status = ?')
      values.push(updates.status)
    }
    if (updates.syncConfig !== undefined) {
      if (updates.syncConfig.autoSync !== undefined) {
        fields.push('auto_sync = ?')
        values.push(updates.syncConfig.autoSync ? 1 : 0)
      }
      if (updates.syncConfig.syncIntervalMinutes !== undefined) {
        fields.push('sync_interval_minutes = ?')
        values.push(updates.syncConfig.syncIntervalMinutes)
      }
      if (updates.syncConfig.hitlMode !== undefined) {
        fields.push('hitl_mode = ?')
        values.push(updates.syncConfig.hitlMode)
      }
      if (updates.syncConfig.branches !== undefined) {
        fields.push('branches = ?')
        values.push(JSON.stringify(updates.syncConfig.branches))
      }
    }

    // Add id for WHERE clause
    values.push(id)

    db.prepare(`UPDATE projects SET ${fields.join(', ')} WHERE id = ?`).run(...values)

    // Update status based on configuration if not explicitly set
    const updated = this.get(id)!
    if (
      updated.mondayBoardId &&
      updated.status === 'unconfigured' &&
      updates.status === undefined
    ) {
      db.prepare('UPDATE projects SET status = ? WHERE id = ?').run('active', id)
    }

    return this.get(id)
  }

  /**
   * Delete a project and all related data (cascades via FK)
   */
  static delete(id: string): boolean {
    return databaseService.transaction(() => {
      const db = databaseService.getDb()
      const result = db.prepare('DELETE FROM projects WHERE id = ?').run(id)
      return result.changes > 0
    })
  }

  /**
   * Toggle project status between active and paused
   */
  static toggleStatus(id: string): Project | null {
    const project = this.get(id)
    if (!project) return null

    const newStatus = project.status === 'active' ? 'paused' : 'active'
    return this.update(id, { status: newStatus })
  }

  /**
   * Set project error state
   */
  static setError(id: string, error: string): Project | null {
    return this.update(id, {
      status: 'error',
      lastError: error,
    })
  }

  /**
   * Clear project error and set to active
   */
  static clearError(id: string): Project | null {
    const project = this.get(id)
    if (!project) return null

    return this.update(id, {
      status: project.mondayBoardId ? 'active' : 'unconfigured',
      lastError: null,
    })
  }

  /**
   * Update last sync timestamp
   */
  static recordSync(id: string, success: boolean, error?: string): Project | null {
    const updates: Partial<Project> = {
      lastSync: new Date().toISOString(),
    }

    if (!success && error) {
      updates.status = 'error'
      updates.lastError = error
    } else if (success) {
      updates.status = 'active'
      updates.lastError = null
    }

    return this.update(id, updates)
  }

  /**
   * Get project statistics
   */
  static getStats(id: string): ProjectStats | null {
    const db = databaseService.getDb()

    const project = this.get(id)
    if (!project) return null

    const totalFeatures = Object.keys(project.features).length
    const mappedFeatures = project.mappings.filter((m) => m.syncEnabled).length

    // Get sync history
    const historyRows = db
      .prepare(
        `
      SELECT * FROM sync_history
      WHERE project_id = ?
      ORDER BY executed_at DESC
      LIMIT 10
    `
      )
      .all(id) as SyncHistoryRow[]

    const syncHistory: ProjectSyncHistoryEntry[] = historyRows.map((h) => ({
      id: h.id,
      executedAt: h.executed_at,
      mode: h.mode as 'dry-run' | 'apply',
      success: h.success === 1,
      actionsCount: h.actions_count,
      error: h.error ?? undefined,
    }))

    return {
      totalFeatures,
      mappedFeatures,
      lastSyncDate: project.lastSync,
      pendingActions: 0, // TODO: get from HITL queue
      syncHistory,
      // Propiedades adicionales para UI
      featuresCount: totalFeatures,
      mappingsCount: mappedFeatures,
      commitsTracked: 0, // TODO: get from detector
      recentActivity: syncHistory.slice(0, 5).map((h) => ({
        message: `${h.success ? 'Sincronización exitosa' : 'Error en sincronización'} (${h.actionsCount} acciones)`,
        date: h.executedAt,
      })),
    }
  }

  /**
   * Add sync history entry
   */
  static addSyncHistory(projectId: string, entry: Omit<ProjectSyncHistoryEntry, 'id'>): void {
    const db = databaseService.getDb()
    const id = `sync-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`

    db.prepare(
      `
      INSERT INTO sync_history (id, project_id, executed_at, mode, success, actions_count, error)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      id,
      projectId,
      entry.executedAt,
      entry.mode,
      entry.success ? 1 : 0,
      entry.actionsCount,
      entry.error || null
    )
  }

  /**
   * Check if a repo path is already used by a project
   */
  static isRepoPathUsed(repoPath: string, excludeId?: string): boolean {
    if (!repoPath) return false

    const db = databaseService.getDb()
    const query = excludeId
      ? 'SELECT id FROM projects WHERE repo_path = ? AND id != ?'
      : 'SELECT id FROM projects WHERE repo_path = ?'
    const params = excludeId ? [repoPath, excludeId] : [repoPath]

    const row = db.prepare(query).get(...params)
    return !!row
  }

  /**
   * Import feature map from external source
   */
  static importFeatureMap(_id: string, _features: Project['features']): Project | null {
    // TODO: Implement feature map import
    return this.get(_id)
  }

  /**
   * Export project configuration
   */
  static exportConfig(id: string): { project: Project | null; exportedAt: string } {
    return {
      project: this.get(id),
      exportedAt: new Date().toISOString(),
    }
  }
}
