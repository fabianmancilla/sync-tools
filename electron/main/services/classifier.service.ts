import { databaseService } from './database.service'
import { FeatureService } from './feature.service'
import type {
  ProjectClassifier,
  CreateClassifierParams,
  UpdateClassifierParams,
} from '../../../shared/types/classifier.types'

interface ClassifierRow {
  id: string
  project_id: string
  name: string
  display_name: string
  order_index: number
  values: string
  created_at: string
}

function generateClassifierId(): string {
  return `clf-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

function rowToClassifier(row: ClassifierRow): ProjectClassifier {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    displayName: row.display_name,
    orderIndex: row.order_index,
    values: JSON.parse(row.values || '[]'),
    createdAt: row.created_at,
  }
}

export class ClassifierService {
  /**
   * List all classifiers for a project
   */
  static list(projectId: string): ProjectClassifier[] {
    const db = databaseService.getDb()

    const rows = db
      .prepare('SELECT * FROM project_classifiers WHERE project_id = ? ORDER BY order_index')
      .all(projectId) as ClassifierRow[]

    return rows.map(rowToClassifier)
  }

  /**
   * Get a single classifier by ID
   */
  static get(projectId: string, classifierId: string): ProjectClassifier | null {
    const db = databaseService.getDb()

    const row = db
      .prepare('SELECT * FROM project_classifiers WHERE id = ? AND project_id = ?')
      .get(classifierId, projectId) as ClassifierRow | undefined

    if (!row) return null
    return rowToClassifier(row)
  }

  /**
   * Get a classifier by name
   */
  static getByName(projectId: string, name: string): ProjectClassifier | null {
    const db = databaseService.getDb()

    const row = db
      .prepare('SELECT * FROM project_classifiers WHERE project_id = ? AND name = ?')
      .get(projectId, name) as ClassifierRow | undefined

    if (!row) return null
    return rowToClassifier(row)
  }

  /**
   * Create a new classifier
   */
  static create(projectId: string, params: CreateClassifierParams): ProjectClassifier {
    const db = databaseService.getDb()

    const now = new Date().toISOString()
    const id = generateClassifierId()

    // Get max order_index for this project
    const maxOrder = db
      .prepare('SELECT MAX(order_index) as max_order FROM project_classifiers WHERE project_id = ?')
      .get(projectId) as { max_order: number | null } | undefined

    const orderIndex = params.orderIndex ?? (maxOrder?.max_order ?? -1) + 1

    db.prepare(
      `
      INSERT INTO project_classifiers (id, project_id, name, display_name, order_index, "values", created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      id,
      projectId,
      params.name,
      params.displayName,
      orderIndex,
      JSON.stringify(params.values || []),
      now
    )

    return this.get(projectId, id)!
  }

  /**
   * Update a classifier
   */
  static update(
    projectId: string,
    classifierId: string,
    params: UpdateClassifierParams
  ): ProjectClassifier | null {
    const db = databaseService.getDb()

    const existing = this.get(projectId, classifierId)
    if (!existing) return null

    const fields: string[] = []
    const values: unknown[] = []

    if (params.displayName !== undefined) {
      fields.push('display_name = ?')
      values.push(params.displayName)
    }
    if (params.orderIndex !== undefined) {
      fields.push('order_index = ?')
      values.push(params.orderIndex)
    }
    if (params.values !== undefined) {
      fields.push('"values" = ?')
      values.push(JSON.stringify(params.values))
    }

    if (fields.length === 0) return existing

    values.push(classifierId)

    db.prepare(`UPDATE project_classifiers SET ${fields.join(', ')} WHERE id = ?`).run(...values)

    return this.get(projectId, classifierId)
  }

  /**
   * Upsert a classifier by name (create if not exists, update values if exists)
   */
  static upsert(
    projectId: string,
    name: string,
    values: string[],
    displayName?: string
  ): ProjectClassifier {
    const existing = this.getByName(projectId, name)

    if (existing) {
      // Merge values
      const mergedValues = [...new Set([...existing.values, ...values])]
      return this.update(projectId, existing.id, { values: mergedValues })!
    }

    // Create new
    return this.create(projectId, {
      name,
      displayName: displayName || this.formatDisplayName(name),
      values,
    })
  }

  /**
   * Delete a classifier
   */
  static delete(projectId: string, classifierId: string): boolean {
    const db = databaseService.getDb()

    const result = db
      .prepare('DELETE FROM project_classifiers WHERE id = ? AND project_id = ?')
      .run(classifierId, projectId)

    return result.changes > 0
  }

  /**
   * Sync classifiers from existing features
   * Extracts unique classifier names and values from all features
   */
  static syncFromFeatures(projectId: string): void {
    const features = FeatureService.list(projectId)
    const classifierMap = new Map<string, Set<string>>()

    for (const feature of features) {
      if (!feature.classifiers) continue

      for (const [key, value] of Object.entries(feature.classifiers)) {
        if (!value) continue

        if (!classifierMap.has(key)) {
          classifierMap.set(key, new Set())
        }
        classifierMap.get(key)!.add(value)
      }
    }

    // Upsert each classifier
    for (const [name, values] of classifierMap) {
      this.upsert(projectId, name, Array.from(values))
    }
  }

  /**
   * Get all unique classifier values used across features
   */
  static getUsedValues(projectId: string, classifierName: string): string[] {
    const features = FeatureService.list(projectId)
    const values = new Set<string>()

    for (const feature of features) {
      const value = feature.classifiers?.[classifierName]
      if (value) {
        values.add(value)
      }
    }

    return Array.from(values).sort()
  }

  /**
   * Format a name to display name (snake_case to Title Case)
   */
  private static formatDisplayName(name: string): string {
    return name
      .replace(/_/g, ' ')
      .replace(/-/g, ' ')
      .split(' ')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')
  }
}
