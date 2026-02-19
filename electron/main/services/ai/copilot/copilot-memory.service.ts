import { randomUUID } from 'crypto'
import { databaseService } from '../../database.service'

export interface CopilotMemoryEntry {
  id: string
  projectId: string
  key: string
  content: string
  createdAt: string
  updatedAt: string
}

const MAX_ENTRIES_PER_PROJECT = 20

export class CopilotMemoryService {
  private static db() {
    return databaseService.getDb()
  }

  static get(projectId: string, key: string): CopilotMemoryEntry | null {
    const db = this.db()
    if (!db) return null
    const row = db
      .prepare('SELECT * FROM copilot_memory WHERE project_id = ? AND key = ?')
      .get(projectId, key) as CopilotMemoryEntry | undefined
    return row ?? null
  }

  static getAll(projectId: string): CopilotMemoryEntry[] {
    const db = this.db()
    if (!db) return []
    return db
      .prepare('SELECT * FROM copilot_memory WHERE project_id = ? ORDER BY updated_at DESC')
      .all(projectId) as CopilotMemoryEntry[]
  }

  static set(projectId: string, key: string, content: string): CopilotMemoryEntry {
    const db = this.db()
    if (!db) throw new Error('DB not available')

    const now = new Date().toISOString()
    const existing = this.get(projectId, key)

    if (existing) {
      db.prepare('UPDATE copilot_memory SET content = ?, updated_at = ? WHERE id = ?').run(
        content,
        now,
        existing.id
      )
      return { ...existing, content, updatedAt: now }
    }

    // Enforce max entries — delete oldest if at limit
    const count = db
      .prepare('SELECT COUNT(*) as cnt FROM copilot_memory WHERE project_id = ?')
      .get(projectId) as { cnt: number }
    if (count.cnt >= MAX_ENTRIES_PER_PROJECT) {
      db.prepare(
        'DELETE FROM copilot_memory WHERE id = (SELECT id FROM copilot_memory WHERE project_id = ? ORDER BY updated_at ASC LIMIT 1)'
      ).run(projectId)
    }

    const entry: CopilotMemoryEntry = {
      id: randomUUID(),
      projectId,
      key,
      content,
      createdAt: now,
      updatedAt: now,
    }
    db.prepare(
      'INSERT INTO copilot_memory (id, project_id, key, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(entry.id, entry.projectId, entry.key, entry.content, entry.createdAt, entry.updatedAt)

    return entry
  }

  static delete(projectId: string, key: string): boolean {
    const db = this.db()
    if (!db) return false
    const result = db
      .prepare('DELETE FROM copilot_memory WHERE project_id = ? AND key = ?')
      .run(projectId, key)
    return result.changes > 0
  }

  static list(projectId: string): Array<{ key: string; content: string; updatedAt: string }> {
    return this.getAll(projectId).map((e) => ({
      key: e.key,
      content: e.content,
      updatedAt: e.updatedAt,
    }))
  }
}
