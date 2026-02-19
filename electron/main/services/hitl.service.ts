import { databaseService } from './database.service'
import type { HITLAction, HITLSettings, HITLQueueSummary } from '../../../shared/types/hitl.types'
import { randomUUID } from 'crypto'

/** Raw row shape from the hitl_actions table */
interface HITLActionRow {
  id: string
  project_id: string
  feature_id: string
  feature_name: string
  type: HITLAction['type']
  target: string
  field: string | null
  value: string | null
  message: string | null
  confidence: number
  reason: string
  status: HITLAction['status']
  created_at: string
  reviewed_at: string | null
  reviewed_by: string | null
  rejection_reason: string | null
  related_commits: string | null
  previous_value: string | null
}

/** Raw row shape from the projects table (subset used here) */
interface ProjectRow {
  id: string
  hitl_settings: string | null
}

const defaultSettings: HITLSettings = {
  mode: 'low_confidence',
  confidenceThreshold: 0.7,
  autoExpireHours: 24,
}

class HITLService {
  /**
   * Get all actions for a project with summary
   */
  getQueue(projectId: string): { actions: HITLAction[]; summary: HITLQueueSummary } {
    const db = databaseService.getDb()

    // Get actions
    const stmt = db.prepare(`
      SELECT * FROM hitl_actions
      WHERE project_id = ?
      ORDER BY created_at DESC
    `)
    const rows = stmt.all(projectId) as HITLActionRow[]

    const actions: HITLAction[] = rows.map((row) => ({
      id: row.id,
      projectId: row.project_id,
      featureId: row.feature_id,
      featureName: row.feature_name,
      type: row.type,
      target: row.target,
      field: row.field,
      value: row.value ? JSON.parse(row.value) : undefined,
      message: row.message,
      confidence: row.confidence,
      reason: row.reason,
      status: row.status,
      createdAt: row.created_at,
      reviewedAt: row.reviewed_at,
      reviewedBy: row.reviewed_by,
      rejectionReason: row.rejection_reason,
      relatedCommits: row.related_commits ? JSON.parse(row.related_commits) : undefined,
      previousValue: row.previous_value ? JSON.parse(row.previous_value) : undefined,
    }))

    // Calculate summary
    const summary: HITLQueueSummary = {
      total: actions.length,
      pending: actions.filter((a) => a.status === 'pending').length,
      approved: actions.filter((a) => a.status === 'approved').length,
      rejected: actions.filter((a) => a.status === 'rejected').length,
      expired: actions.filter((a) => a.status === 'expired').length,
      executed: actions.filter((a) => a.status === 'executed').length,
    }

    return { actions, summary }
  }

  /**
   * Get HITL settings for a project
   */
  getSettings(projectId: string): HITLSettings {
    const db = databaseService.getDb()

    const stmt = db.prepare(`
      SELECT hitl_settings FROM projects WHERE id = ?
    `)
    const row = stmt.get(projectId) as { hitl_settings: string | null } | undefined

    if (row?.hitl_settings) {
      return JSON.parse(row.hitl_settings)
    }

    return defaultSettings
  }

  /**
   * Update HITL settings for a project
   */
  updateSettings(projectId: string, settings: Partial<HITLSettings>): HITLSettings {
    const db = databaseService.getDb()

    const current = this.getSettings(projectId)
    const updated = { ...current, ...settings }

    const stmt = db.prepare(`
      UPDATE projects SET hitl_settings = ? WHERE id = ?
    `)
    stmt.run(JSON.stringify(updated), projectId)

    return updated
  }

  /**
   * Add an action to the HITL queue
   */
  addAction(action: Omit<HITLAction, 'id' | 'status' | 'createdAt'>): HITLAction {
    const db = databaseService.getDb()

    const id = randomUUID()
    const createdAt = new Date().toISOString()

    const stmt = db.prepare(`
      INSERT INTO hitl_actions (
        id, project_id, feature_id, feature_name, type, target, field, value,
        message, confidence, reason, status, created_at, related_commits, previous_value
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)
    `)

    stmt.run(
      id,
      action.projectId,
      action.featureId,
      action.featureName,
      action.type,
      action.target,
      action.field || null,
      action.value !== undefined ? JSON.stringify(action.value) : null,
      action.message || null,
      action.confidence,
      action.reason,
      createdAt,
      action.relatedCommits ? JSON.stringify(action.relatedCommits) : null,
      action.previousValue !== undefined ? JSON.stringify(action.previousValue) : null
    )

    return {
      ...action,
      id,
      status: 'pending',
      createdAt,
    }
  }

  /**
   * Approve an action
   */
  approve(projectId: string, actionId: string): void {
    const db = databaseService.getDb()

    const stmt = db.prepare(`
      UPDATE hitl_actions
      SET status = 'approved', reviewed_at = ?
      WHERE id = ? AND project_id = ?
    `)
    stmt.run(new Date().toISOString(), actionId, projectId)
  }

  /**
   * Reject an action
   */
  reject(projectId: string, actionId: string, reason?: string): void {
    const db = databaseService.getDb()

    const stmt = db.prepare(`
      UPDATE hitl_actions
      SET status = 'rejected', reviewed_at = ?, rejection_reason = ?
      WHERE id = ? AND project_id = ?
    `)
    stmt.run(new Date().toISOString(), reason || null, actionId, projectId)
  }

  /**
   * Mark an action as executed (after successful Monday.com sync)
   */
  markAsExecuted(projectId: string, actionId: string): void {
    const db = databaseService.getDb()

    const stmt = db.prepare(`
      UPDATE hitl_actions
      SET status = 'executed', reviewed_at = ?
      WHERE id = ? AND project_id = ?
    `)
    stmt.run(new Date().toISOString(), actionId, projectId)
  }

  /**
   * Approve all pending actions for a project
   */
  approveAll(projectId: string): number {
    const db = databaseService.getDb()

    const stmt = db.prepare(`
      UPDATE hitl_actions
      SET status = 'approved', reviewed_at = ?
      WHERE project_id = ? AND status = 'pending'
    `)
    const result = stmt.run(new Date().toISOString(), projectId)
    return result.changes
  }

  /**
   * Reject all pending actions for a project
   */
  rejectAll(projectId: string): number {
    const db = databaseService.getDb()

    const stmt = db.prepare(`
      UPDATE hitl_actions
      SET status = 'rejected', reviewed_at = ?
      WHERE project_id = ? AND status = 'pending'
    `)
    const result = stmt.run(new Date().toISOString(), projectId)
    return result.changes
  }

  /**
   * Clear all actions for a project (including reviewed)
   */
  clear(projectId: string): number {
    const db = databaseService.getDb()

    const stmt = db.prepare(`
      DELETE FROM hitl_actions WHERE project_id = ?
    `)
    const result = stmt.run(projectId)
    return result.changes
  }

  /**
   * Get approved actions ready for execution
   */
  getApprovedActions(projectId: string): HITLAction[] {
    const { actions } = this.getQueue(projectId)
    return actions.filter((a) => a.status === 'approved')
  }

  /**
   * Check if an action should require HITL based on settings
   */
  shouldRequireReview(projectId: string, confidence: number): boolean {
    const settings = this.getSettings(projectId)

    switch (settings.mode) {
      case 'off':
        return false
      case 'always':
        return true
      case 'low_confidence':
        return confidence < settings.confidenceThreshold
      default:
        return false
    }
  }

  /**
   * Expire old pending actions
   */
  expireOldActions(): number {
    const db = databaseService.getDb()

    // Get all projects and their settings
    const projects = db.prepare(`SELECT id, hitl_settings FROM projects`).all() as ProjectRow[]

    let totalExpired = 0

    for (const project of projects) {
      const settings: HITLSettings = project.hitl_settings
        ? JSON.parse(project.hitl_settings)
        : defaultSettings

      const expirationTime = new Date(
        Date.now() - settings.autoExpireHours * 60 * 60 * 1000
      ).toISOString()

      const stmt = db.prepare(`
        UPDATE hitl_actions
        SET status = 'expired'
        WHERE project_id = ? AND status = 'pending' AND created_at < ?
      `)
      const result = stmt.run(project.id, expirationTime)
      totalExpired += result.changes
    }

    return totalExpired
  }
}

export const hitlService = new HITLService()
