import { randomUUID } from 'crypto'
import { databaseService } from './database.service'
import type {
  FeatureComment,
  FeatureCommentCreateParams,
  FeatureCommentUpdateParams,
  CommentCountMap,
} from '../../../shared/types/comment.types'

interface CommentRow {
  id: string
  feature_id: string
  project_id: string
  parent_comment_id: string | null
  text: string
  source: string
  created_at: string
  updated_at: string
}

function rowToComment(row: CommentRow): FeatureComment {
  return {
    id: row.id,
    featureId: row.feature_id,
    projectId: row.project_id,
    parentCommentId: row.parent_comment_id,
    text: row.text,
    source: row.source as 'user' | 'copilot',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export class CommentService {
  private static db() {
    return databaseService.getDb()
  }

  static list(projectId: string, featureId: string): FeatureComment[] {
    const db = this.db()
    if (!db) return []
    const rows = db
      .prepare(
        'SELECT * FROM feature_comments WHERE project_id = ? AND feature_id = ? ORDER BY created_at ASC'
      )
      .all(projectId, featureId) as CommentRow[]
    return rows.map(rowToComment)
  }

  static create(params: FeatureCommentCreateParams): FeatureComment {
    const db = this.db()
    if (!db) throw new Error('DB not available')

    // Validate 1-level nesting
    if (params.parentCommentId) {
      const parent = db
        .prepare('SELECT parent_comment_id FROM feature_comments WHERE id = ?')
        .get(params.parentCommentId) as { parent_comment_id: string | null } | undefined
      if (!parent) throw new Error('Comentario padre no encontrado')
      if (parent.parent_comment_id !== null) {
        throw new Error('Solo se permite 1 nivel de respuestas')
      }
    }

    const now = new Date().toISOString()
    const comment: FeatureComment = {
      id: randomUUID(),
      featureId: params.featureId,
      projectId: params.projectId,
      parentCommentId: params.parentCommentId ?? null,
      text: params.text,
      source: params.source ?? 'user',
      createdAt: now,
      updatedAt: now,
    }

    db.prepare(
      `INSERT INTO feature_comments (id, feature_id, project_id, parent_comment_id, text, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      comment.id,
      comment.featureId,
      comment.projectId,
      comment.parentCommentId,
      comment.text,
      comment.source,
      comment.createdAt,
      comment.updatedAt
    )

    return comment
  }

  static update(commentId: string, params: FeatureCommentUpdateParams): FeatureComment | null {
    const db = this.db()
    if (!db) return null

    const now = new Date().toISOString()
    const result = db
      .prepare('UPDATE feature_comments SET text = ?, updated_at = ? WHERE id = ?')
      .run(params.text, now, commentId)
    if (result.changes === 0) return null

    const row = db.prepare('SELECT * FROM feature_comments WHERE id = ?').get(commentId) as
      | CommentRow
      | undefined
    return row ? rowToComment(row) : null
  }

  static delete(commentId: string): boolean {
    const db = this.db()
    if (!db) return false
    const result = db.prepare('DELETE FROM feature_comments WHERE id = ?').run(commentId)
    return result.changes > 0
  }

  static getCountsByProject(projectId: string): CommentCountMap {
    const db = this.db()
    if (!db) return {}
    const rows = db
      .prepare(
        'SELECT feature_id, COUNT(*) as count FROM feature_comments WHERE project_id = ? GROUP BY feature_id'
      )
      .all(projectId) as { feature_id: string; count: number }[]

    const counts: CommentCountMap = {}
    for (const row of rows) {
      counts[row.feature_id] = row.count
    }
    return counts
  }
}
