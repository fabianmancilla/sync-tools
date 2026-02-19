import { databaseService } from './database.service'
import type { GitHubMapping, GitHubCachedItem } from '../../../shared/types/github.types'
import type { SyncEvent } from '../../../shared/types/sync-hub.types'

interface GitHubMappingRow {
  id: string
  project_id: string
  feature_id: string
  github_issue_number: number | null
  sync_enabled: number
  last_synced_at: string | null
  created_at: string
  updated_at: string
}

interface GitHubCacheRow {
  id: string
  project_id: string
  item_type: string
  number: number
  title: string
  state: string
  labels: string
  body: string | null
  html_url: string
  cached_at: string
}

interface SyncEventRow {
  id: string
  project_id: string
  platform: string
  feature_id: string | null
  feature_name: string | null
  action: string
  status: string
  details: string | null
  error_message: string | null
  created_at: string
  executed_at: string | null
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

function rowToMapping(row: GitHubMappingRow): GitHubMapping {
  return {
    id: row.id,
    projectId: row.project_id,
    featureId: row.feature_id,
    githubIssueNumber: row.github_issue_number,
    syncEnabled: row.sync_enabled === 1,
    lastSyncedAt: row.last_synced_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function rowToCachedItem(row: GitHubCacheRow): GitHubCachedItem {
  return {
    id: row.id,
    projectId: row.project_id,
    itemType: row.item_type as 'issue' | 'pr',
    number: row.number,
    title: row.title,
    state: row.state,
    labels: JSON.parse(row.labels || '[]'),
    body: row.body,
    htmlUrl: row.html_url,
    cachedAt: row.cached_at,
  }
}

function rowToSyncEvent(row: SyncEventRow): SyncEvent {
  return {
    id: row.id,
    projectId: row.project_id,
    platform: row.platform as 'monday' | 'github',
    featureId: row.feature_id ?? undefined,
    featureName: row.feature_name ?? undefined,
    action: row.action as SyncEvent['action'],
    status: row.status as 'success' | 'failed',
    details: row.details ?? undefined,
    errorMessage: row.error_message ?? undefined,
    createdAt: row.created_at,
    executedAt: row.executed_at ?? undefined,
  }
}

export class GitHubMappingService {
  // ============================================
  // Mappings CRUD
  // ============================================

  /**
   * Get mapping for a feature
   */
  static get(projectId: string, featureId: string): GitHubMapping | null {
    const db = databaseService.getDb()
    const row = db
      .prepare(
        `
      SELECT * FROM github_mappings
      WHERE project_id = ? AND feature_id = ?
    `
      )
      .get(projectId, featureId) as GitHubMappingRow | undefined

    return row ? rowToMapping(row) : null
  }

  /**
   * List all mappings for a project
   */
  static list(projectId: string): GitHubMapping[] {
    const db = databaseService.getDb()
    const rows = db
      .prepare(
        `
      SELECT * FROM github_mappings
      WHERE project_id = ?
      ORDER BY created_at DESC
    `
      )
      .all(projectId) as GitHubMappingRow[]

    return rows.map(rowToMapping)
  }

  /**
   * Create or update a mapping
   */
  static save(
    projectId: string,
    featureId: string,
    issueNumber: number | null,
    syncEnabled: boolean = true
  ): GitHubMapping {
    const db = databaseService.getDb()
    const now = new Date().toISOString()

    const existing = this.get(projectId, featureId)

    if (existing) {
      db.prepare(
        `
        UPDATE github_mappings
        SET github_issue_number = ?, sync_enabled = ?, updated_at = ?
        WHERE id = ?
      `
      ).run(issueNumber, syncEnabled ? 1 : 0, now, existing.id)

      return {
        ...existing,
        githubIssueNumber: issueNumber,
        syncEnabled,
        updatedAt: now,
      }
    }

    const id = generateId('ghmap')
    db.prepare(
      `
      INSERT INTO github_mappings
      (id, project_id, feature_id, github_issue_number, sync_enabled, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `
    ).run(id, projectId, featureId, issueNumber, syncEnabled ? 1 : 0, now, now)

    return {
      id,
      projectId,
      featureId,
      githubIssueNumber: issueNumber,
      syncEnabled,
      lastSyncedAt: null,
      createdAt: now,
      updatedAt: now,
    }
  }

  /**
   * Update last synced timestamp
   */
  static updateLastSynced(projectId: string, featureId: string): void {
    const db = databaseService.getDb()
    const now = new Date().toISOString()

    db.prepare(
      `
      UPDATE github_mappings
      SET last_synced_at = ?, updated_at = ?
      WHERE project_id = ? AND feature_id = ?
    `
    ).run(now, now, projectId, featureId)
  }

  /**
   * Delete a mapping
   */
  static delete(projectId: string, featureId: string): boolean {
    const db = databaseService.getDb()
    const result = db
      .prepare(
        `
      DELETE FROM github_mappings
      WHERE project_id = ? AND feature_id = ?
    `
      )
      .run(projectId, featureId)

    return result.changes > 0
  }

  /**
   * Get mapping by issue number
   */
  static getByIssueNumber(projectId: string, issueNumber: number): GitHubMapping | null {
    const db = databaseService.getDb()
    const row = db
      .prepare(
        `
      SELECT * FROM github_mappings
      WHERE project_id = ? AND github_issue_number = ?
    `
      )
      .get(projectId, issueNumber) as GitHubMappingRow | undefined

    return row ? rowToMapping(row) : null
  }

  // ============================================
  // GitHub Cache
  // ============================================

  /**
   * Cache GitHub items (issues/PRs)
   */
  static cacheItems(
    projectId: string,
    items: Array<{
      type: 'issue' | 'pr'
      number: number
      title: string
      state: string
      labels: string[]
      body: string | null
      htmlUrl: string
    }>
  ): void {
    const db = databaseService.getDb()
    const now = new Date().toISOString()

    const stmt = db.prepare(`
      INSERT OR REPLACE INTO github_cache
      (id, project_id, item_type, number, title, state, labels, body, html_url, cached_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)

    const insertMany = db.transaction((itemsToInsert: typeof items) => {
      for (const item of itemsToInsert) {
        const id = `${projectId}-${item.type}-${item.number}`
        stmt.run(
          id,
          projectId,
          item.type,
          item.number,
          item.title,
          item.state,
          JSON.stringify(item.labels),
          item.body,
          item.htmlUrl,
          now
        )
      }
    })

    insertMany(items)
  }

  /**
   * Get cached items
   */
  static getCachedItems(projectId: string, type?: 'issue' | 'pr'): GitHubCachedItem[] {
    const db = databaseService.getDb()

    let sql = 'SELECT * FROM github_cache WHERE project_id = ?'
    const params: (string | undefined)[] = [projectId]

    if (type) {
      sql += ' AND item_type = ?'
      params.push(type)
    }

    sql += ' ORDER BY number DESC'

    const rows = db.prepare(sql).all(...params) as GitHubCacheRow[]
    return rows.map(rowToCachedItem)
  }

  /**
   * Get cached item by number
   */
  static getCachedItem(
    projectId: string,
    type: 'issue' | 'pr',
    number: number
  ): GitHubCachedItem | null {
    const db = databaseService.getDb()
    const row = db
      .prepare(
        `
      SELECT * FROM github_cache
      WHERE project_id = ? AND item_type = ? AND number = ?
    `
      )
      .get(projectId, type, number) as GitHubCacheRow | undefined

    return row ? rowToCachedItem(row) : null
  }

  /**
   * Clear cache for a project
   */
  static clearCache(projectId: string, type?: 'issue' | 'pr'): void {
    const db = databaseService.getDb()

    if (type) {
      db.prepare('DELETE FROM github_cache WHERE project_id = ? AND item_type = ?').run(
        projectId,
        type
      )
    } else {
      db.prepare('DELETE FROM github_cache WHERE project_id = ?').run(projectId)
    }
  }

  // ============================================
  // Sync Events
  // ============================================

  /**
   * Log a sync event
   */
  static logEvent(
    projectId: string,
    platform: 'monday' | 'github',
    action: SyncEvent['action'],
    options: {
      featureId?: string
      featureName?: string
      status?: 'success' | 'failed'
      details?: Record<string, unknown>
      errorMessage?: string
    } = {}
  ): SyncEvent {
    const db = databaseService.getDb()
    const now = new Date().toISOString()
    const id = generateId('evt')

    db.prepare(
      `
      INSERT INTO sync_events
      (id, project_id, platform, feature_id, feature_name, action, status, details, error_message, created_at, executed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      id,
      projectId,
      platform,
      options.featureId ?? null,
      options.featureName ?? null,
      action,
      options.status ?? 'success',
      options.details ? JSON.stringify(options.details) : null,
      options.errorMessage ?? null,
      now,
      now
    )

    return {
      id,
      projectId,
      platform,
      featureId: options.featureId,
      featureName: options.featureName,
      action,
      status: options.status ?? 'success',
      details: options.details ? JSON.stringify(options.details) : undefined,
      errorMessage: options.errorMessage,
      createdAt: now,
      executedAt: now,
    }
  }

  /**
   * Get sync events for a project
   */
  static getEvents(
    projectId: string,
    options: { limit?: number; platform?: 'monday' | 'github' } = {}
  ): SyncEvent[] {
    const db = databaseService.getDb()

    let sql = 'SELECT * FROM sync_events WHERE project_id = ?'
    const params: (string | number)[] = [projectId]

    if (options.platform) {
      sql += ' AND platform = ?'
      params.push(options.platform)
    }

    sql += ' ORDER BY created_at DESC'

    if (options.limit) {
      sql += ' LIMIT ?'
      params.push(options.limit)
    }

    const rows = db.prepare(sql).all(...params) as SyncEventRow[]
    return rows.map(rowToSyncEvent)
  }

  /**
   * Clear old events (keep last N days)
   */
  static clearOldEvents(projectId: string, daysToKeep: number = 30): number {
    const db = databaseService.getDb()
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - daysToKeep)

    const result = db
      .prepare(
        `
      DELETE FROM sync_events
      WHERE project_id = ? AND created_at < ?
    `
      )
      .run(projectId, cutoff.toISOString())

    return result.changes
  }
}
