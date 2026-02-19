import { randomUUID } from 'crypto'
import { databaseService } from './database.service'
import type {
  ActivityEvent,
  ActivityLogParams,
  ActivityQueryParams,
  ActivityQueryResult,
} from '../../../shared/types/activity.types'
import {
  MAX_ACTIVITY_EVENTS_PER_PROJECT,
  MAX_ACTIVITY_QUERY_LIMIT,
  DEFAULT_ACTIVITY_QUERY_LIMIT,
} from '../../../shared/constants/activity.constants'

interface ActivityRow {
  id: string
  project_id: string
  action_type: string
  actor: string
  feature_id: string | null
  feature_name: string | null
  changes_json: string | null
  created_at: string
}

function rowToEvent(row: ActivityRow): ActivityEvent {
  return {
    id: row.id,
    projectId: row.project_id,
    actionType: row.action_type as ActivityEvent['actionType'],
    actor: row.actor as ActivityEvent['actor'],
    featureId: row.feature_id,
    featureName: row.feature_name,
    changesJson: row.changes_json ? JSON.parse(row.changes_json) : null,
    createdAt: row.created_at,
  }
}

export class ActivityService {
  private static db() {
    return databaseService.getDb()
  }

  /**
   * Registra un evento de actividad. Fire-and-forget: nunca lanza excepcion.
   */
  static log(params: ActivityLogParams): void {
    try {
      const db = this.db()
      if (!db) return

      const id = randomUUID()
      const now = new Date().toISOString()

      db.prepare(
        `
        INSERT INTO project_activity
          (id, project_id, action_type, actor, feature_id, feature_name, changes_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `
      ).run(
        id,
        params.projectId,
        params.actionType,
        params.actor ?? 'user',
        params.featureId ?? null,
        params.featureName ?? null,
        params.changes ? JSON.stringify(params.changes) : null,
        now
      )

      this.trimOldEvents(params.projectId)
    } catch (error) {
      console.error('[ActivityService] Error logging event:', error)
    }
  }

  /**
   * Obtiene eventos de actividad de un proyecto con paginacion.
   */
  static getByProject(params: ActivityQueryParams): ActivityQueryResult {
    const db = this.db()
    if (!db) return { events: [], total: 0 }

    const limit = Math.min(params.limit ?? DEFAULT_ACTIVITY_QUERY_LIMIT, MAX_ACTIVITY_QUERY_LIMIT)
    const offset = params.offset ?? 0

    const conditions = ['project_id = ?']
    const queryParams: unknown[] = [params.projectId]

    if (params.actionTypes && params.actionTypes.length > 0) {
      const placeholders = params.actionTypes.map(() => '?').join(', ')
      conditions.push(`action_type IN (${placeholders})`)
      queryParams.push(...params.actionTypes)
    }

    if (params.featureId) {
      conditions.push('feature_id = ?')
      queryParams.push(params.featureId)
    }

    const where = conditions.join(' AND ')

    const rows = db
      .prepare(
        `
      SELECT * FROM project_activity
      WHERE ${where}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `
      )
      .all(...queryParams, limit, offset) as ActivityRow[]

    const countRow = db
      .prepare(`SELECT COUNT(*) as total FROM project_activity WHERE ${where}`)
      .get(...queryParams) as { total: number }

    return {
      events: rows.map(rowToEvent),
      total: countRow.total,
    }
  }

  /**
   * Obtiene eventos de actividad relacionados con una feature especifica.
   */
  static getByFeature(projectId: string, featureId: string): ActivityEvent[] {
    const db = this.db()
    if (!db) return []

    const rows = db
      .prepare(
        `
      SELECT * FROM project_activity
      WHERE project_id = ? AND feature_id = ?
      ORDER BY created_at DESC
      LIMIT ?
    `
      )
      .all(projectId, featureId, MAX_ACTIVITY_QUERY_LIMIT) as ActivityRow[]

    return rows.map(rowToEvent)
  }

  /**
   * Obtiene todos los eventos en un rango de fechas (sin paginacion, para changelog).
   */
  static getByDateRange(projectId: string, startDate: string, endDate: string): ActivityEvent[] {
    const db = this.db()
    if (!db) return []

    const rows = db
      .prepare(
        `
      SELECT * FROM project_activity
      WHERE project_id = ? AND created_at >= ? AND created_at <= ?
      ORDER BY created_at DESC
      LIMIT ?
    `
      )
      .all(projectId, startDate, endDate, MAX_ACTIVITY_EVENTS_PER_PROJECT) as ActivityRow[]

    return rows.map(rowToEvent)
  }

  /**
   * Elimina eventos antiguos si se excede el maximo por proyecto.
   */
  private static trimOldEvents(projectId: string): void {
    const db = this.db()
    if (!db) return

    const countRow = db
      .prepare('SELECT COUNT(*) as total FROM project_activity WHERE project_id = ?')
      .get(projectId) as { total: number }

    if (countRow.total > MAX_ACTIVITY_EVENTS_PER_PROJECT) {
      const excess = countRow.total - MAX_ACTIVITY_EVENTS_PER_PROJECT
      db.prepare(
        `
        DELETE FROM project_activity WHERE id IN (
          SELECT id FROM project_activity
          WHERE project_id = ?
          ORDER BY created_at ASC
          LIMIT ?
        )
      `
      ).run(projectId, excess)
    }
  }
}
