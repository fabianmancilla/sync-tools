import { randomUUID } from 'crypto'
import { databaseService } from './database.service'

export interface FeatureNote {
  id: string
  featureId: string
  projectId: string
  content: string
  source: 'user' | 'copilot'
  createdAt: string
  updatedAt: string
}

interface FeatureNoteRow {
  id: string
  feature_id: string
  project_id: string
  content: string
  source: string
  created_at: string
  updated_at: string
}

function rowToNote(row: FeatureNoteRow): FeatureNote {
  return {
    id: row.id,
    featureId: row.feature_id,
    projectId: row.project_id,
    content: row.content,
    source: row.source as 'user' | 'copilot',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export class FeatureNotesService {
  private static db() {
    return databaseService.getDb()
  }

  static list(projectId: string, featureId: string): FeatureNote[] {
    const db = this.db()
    if (!db) return []
    const rows = db
      .prepare(
        'SELECT * FROM feature_notes WHERE project_id = ? AND feature_id = ? ORDER BY created_at DESC'
      )
      .all(projectId, featureId) as FeatureNoteRow[]
    return rows.map(rowToNote)
  }

  static create(
    projectId: string,
    featureId: string,
    content: string,
    source: 'user' | 'copilot' = 'user'
  ): FeatureNote {
    const db = this.db()
    if (!db) throw new Error('DB not available')

    const now = new Date().toISOString()
    const note: FeatureNote = {
      id: randomUUID(),
      featureId,
      projectId,
      content,
      source,
      createdAt: now,
      updatedAt: now,
    }
    db.prepare(
      'INSERT INTO feature_notes (id, feature_id, project_id, content, source, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      note.id,
      note.featureId,
      note.projectId,
      note.content,
      note.source,
      note.createdAt,
      note.updatedAt
    )

    return note
  }

  static update(noteId: string, content: string): FeatureNote | null {
    const db = this.db()
    if (!db) return null

    const now = new Date().toISOString()
    const result = db
      .prepare('UPDATE feature_notes SET content = ?, updated_at = ? WHERE id = ?')
      .run(content, now, noteId)
    if (result.changes === 0) return null

    const row = db.prepare('SELECT * FROM feature_notes WHERE id = ?').get(noteId) as
      | FeatureNoteRow
      | undefined
    return row ? rowToNote(row) : null
  }

  static delete(noteId: string): boolean {
    const db = this.db()
    if (!db) return false
    const result = db.prepare('DELETE FROM feature_notes WHERE id = ?').run(noteId)
    return result.changes > 0
  }
}
