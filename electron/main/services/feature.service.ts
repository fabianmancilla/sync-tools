import { databaseService } from './database.service'
import { createGitServiceForProject } from './git.service'
import { CodeAnalysisService } from './ai/code-analysis.service'
import type {
  LocalFeature,
  LocalFeatureCreateParams,
  LocalFeatureUpdateParams,
  CommitRef,
  FeatureMatchPreview,
  FeatureMatchResult,
} from '../../../shared/types/feature.types'
import type { AIProgressEstimate } from '../../../shared/types/ai-analysis.types'
import type { FeatureMoveParams, FeatureMoveResult } from '../../../shared/types/dnd.types'
import { isReservedName } from '../../../shared/constants/hierarchy.constants'
import { ActivityService } from './activity.service'
import type { ActivityActor } from '../../../shared/types/activity.types'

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
  classifiers: string
  metadata: string
  // Node nature (from migration v12)
  nature: string | null
  // AI fields (from migration v8)
  ai_progress_estimate: number | null
  ai_last_analyzed: string | null
  parent_feature_id: string | null
  decomposition_status: string | null
  sort_order: number
  created_at: string
  updated_at: string
}

interface CommitRow {
  hash: string
  short_hash: string
  message: string
  date: string
  author: string
  matched_keywords: string
}

function generateFeatureId(): string {
  return `feat-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

function rowToFeature(row: FeatureRow, commits: CommitRef[]): LocalFeature {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    keywords: JSON.parse(row.keywords),
    patterns: JSON.parse(row.patterns),
    mondayItemId: row.monday_item_id ?? undefined,
    mondayItemName: row.monday_item_name ?? undefined,
    progress: row.progress,
    status: row.status as LocalFeature['status'],
    commits,
    classifiers: JSON.parse(row.classifiers || '{}'),
    metadata: JSON.parse(row.metadata || '{}'),
    // Node nature
    nature: (row.nature as LocalFeature['nature']) ?? undefined,
    // AI fields
    aiProgressEstimate: row.ai_progress_estimate ?? undefined,
    aiLastAnalyzed: row.ai_last_analyzed ?? undefined,
    sortOrder: row.sort_order ?? 0,
    parentFeatureId: row.parent_feature_id ?? undefined,
    decompositionStatus:
      (row.decomposition_status as LocalFeature['decompositionStatus']) ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function getFeatureCommits(featureId: string): CommitRef[] {
  const db = databaseService.getDb()
  const rows = db
    .prepare(
      `
    SELECT hash, short_hash, message, date, author, matched_keywords
    FROM feature_commits WHERE feature_id = ?
    ORDER BY date DESC
  `
    )
    .all(featureId) as CommitRow[]

  return rows.map((c) => ({
    hash: c.hash,
    shortHash: c.short_hash,
    message: c.message,
    date: c.date,
    author: c.author,
    matchedKeywords: JSON.parse(c.matched_keywords),
  }))
}

export class FeatureService {
  /**
   * List all features for a project
   */
  static list(projectId: string): LocalFeature[] {
    const db = databaseService.getDb()

    const rows = db
      .prepare('SELECT * FROM features WHERE project_id = ? ORDER BY sort_order, name')
      .all(projectId) as FeatureRow[]

    return rows.map((row) => rowToFeature(row, getFeatureCommits(row.id)))
  }

  /**
   * Get a single feature by ID
   */
  static get(projectId: string, featureId: string): LocalFeature | null {
    const db = databaseService.getDb()

    const row = db
      .prepare('SELECT * FROM features WHERE id = ? AND project_id = ?')
      .get(featureId, projectId) as FeatureRow | undefined
    if (!row) return null

    return rowToFeature(row, getFeatureCommits(row.id))
  }

  /**
   * Create a new feature
   */
  static create(
    projectId: string,
    params: LocalFeatureCreateParams,
    options?: { skipCommitCalculation?: boolean; skipActivityLog?: boolean; actor?: ActivityActor }
  ): LocalFeature {
    return databaseService.transaction(() => {
      const db = databaseService.getDb()

      // Verify project exists
      const projectExists = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId)
      if (!projectExists) {
        throw new Error(`Project not found: ${projectId}`)
      }

      const now = new Date().toISOString()
      const id = generateFeatureId()

      // Calculate next sort_order for the sibling group
      const parentId = params.parentFeatureId || null
      const maxRow = db
        .prepare(
          'SELECT COALESCE(MAX(sort_order), -1) as max_order FROM features WHERE project_id = ? AND parent_feature_id IS ?'
        )
        .get(projectId, parentId) as { max_order: number }
      const sortOrder = maxRow.max_order + 1

      db.prepare(
        `
        INSERT INTO features (id, project_id, name, description, keywords, patterns, classifiers, metadata, progress, status, nature, parent_feature_id, sort_order, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending', ?, ?, ?, ?, ?)
      `
      ).run(
        id,
        projectId,
        params.name,
        params.description || '',
        JSON.stringify(params.keywords),
        JSON.stringify(params.patterns || []),
        JSON.stringify(params.classifiers || {}),
        JSON.stringify(params.metadata || {}),
        params.nature || null,
        parentId,
        sortOrder,
        now,
        now
      )

      // Calculate initial commits (skip during bulk import)
      if (!options?.skipCommitCalculation) {
        this.recalculateCommits(projectId, id)
      }

      const created = this.get(projectId, id)!

      if (!options?.skipActivityLog) {
        ActivityService.log({
          projectId,
          actionType: 'feature_created',
          actor: options?.actor,
          featureId: created.id,
          featureName: created.name,
          changes: {
            parentFeatureId: params.parentFeatureId ?? null,
            nature: params.nature ?? null,
          },
        })
      }

      return created
    })
  }

  /**
   * Update a feature
   */
  static update(
    projectId: string,
    featureId: string,
    updates: LocalFeatureUpdateParams,
    options?: { skipCommitCalculation?: boolean; skipActivityLog?: boolean; actor?: ActivityActor }
  ): LocalFeature | null {
    return databaseService.transaction(() => {
      const db = databaseService.getDb()
      const now = new Date().toISOString()

      const existing = this.get(projectId, featureId)
      if (!existing) return null

      // Build update query dynamically
      const fields: string[] = ['updated_at = ?']
      const values: unknown[] = [now]

      if (updates.name !== undefined) {
        fields.push('name = ?')
        values.push(updates.name)
      }
      if (updates.description !== undefined) {
        fields.push('description = ?')
        values.push(updates.description)
      }
      if (updates.keywords !== undefined) {
        fields.push('keywords = ?')
        values.push(JSON.stringify(updates.keywords))
      }
      if (updates.patterns !== undefined) {
        fields.push('patterns = ?')
        values.push(JSON.stringify(updates.patterns))
      }
      if (updates.mondayItemId !== undefined) {
        fields.push('monday_item_id = ?')
        values.push(updates.mondayItemId || null)
      }
      if (updates.mondayItemName !== undefined) {
        fields.push('monday_item_name = ?')
        values.push(updates.mondayItemName || null)
      }
      if (updates.progress !== undefined) {
        fields.push('progress = ?')
        values.push(updates.progress)
      }
      if (updates.status !== undefined) {
        fields.push('status = ?')
        values.push(updates.status)
      }
      if (updates.classifiers !== undefined) {
        fields.push('classifiers = ?')
        values.push(JSON.stringify(updates.classifiers))
      }
      if (updates.metadata !== undefined) {
        fields.push('metadata = ?')
        values.push(JSON.stringify(updates.metadata))
      }
      if (updates.nature !== undefined) {
        fields.push('nature = ?')
        values.push(updates.nature)
      }

      values.push(featureId)

      db.prepare(`UPDATE features SET ${fields.join(', ')} WHERE id = ?`).run(...values)

      // Log activity: compute diff of changed fields
      if (!options?.skipActivityLog) {
        const changes: Record<string, { from: unknown; to: unknown }> = {}
        if (updates.name !== undefined && updates.name !== existing.name) {
          changes.name = { from: existing.name, to: updates.name }
        }
        if (updates.status !== undefined && updates.status !== existing.status) {
          changes.status = { from: existing.status, to: updates.status }
        }
        if (updates.nature !== undefined && updates.nature !== existing.nature) {
          changes.nature = { from: existing.nature ?? null, to: updates.nature }
        }
        if (updates.description !== undefined && updates.description !== existing.description) {
          changes.description = { from: existing.description, to: updates.description }
        }

        const changedKeys = Object.keys(changes)
        if (changedKeys.length > 0) {
          let actionType: 'feature_updated' | 'status_changed' | 'nature_changed' =
            'feature_updated'
          if (changedKeys.length === 1 && changedKeys[0] === 'status')
            actionType = 'status_changed'
          else if (changedKeys.length === 1 && changedKeys[0] === 'nature')
            actionType = 'nature_changed'

          ActivityService.log({
            projectId,
            actionType,
            actor: options?.actor,
            featureId,
            featureName: existing.name,
            changes,
          })
        }
      }

      // Recalculate commits if keywords or patterns changed (skip during bulk import)
      if (
        !options?.skipCommitCalculation &&
        (updates.keywords !== undefined || updates.patterns !== undefined)
      ) {
        this.recalculateCommits(projectId, featureId)
      }

      return this.get(projectId, featureId)
    })
  }

  /**
   * Delete a feature
   */
  static delete(projectId: string, featureId: string, actor?: ActivityActor): boolean {
    return databaseService.transaction(() => {
      const db = databaseService.getDb()

      // Get name before deletion for the activity log
      const row = db
        .prepare('SELECT name FROM features WHERE id = ? AND project_id = ?')
        .get(featureId, projectId) as { name: string } | undefined

      const result = db
        .prepare('DELETE FROM features WHERE id = ? AND project_id = ?')
        .run(featureId, projectId)

      if (result.changes > 0 && row) {
        ActivityService.log({
          projectId,
          actionType: 'feature_deleted',
          actor,
          featureId,
          featureName: row.name,
        })
      }

      return result.changes > 0
    })
  }

  static deleteMany(projectId: string, featureIds: string[], actor?: ActivityActor): number {
    if (featureIds.length === 0) return 0
    return databaseService.transaction(() => {
      const db = databaseService.getDb()
      const placeholders = featureIds.map(() => '?').join(',')

      // Get names before deletion for the activity log
      const names = db
        .prepare(`SELECT id, name FROM features WHERE id IN (${placeholders}) AND project_id = ?`)
        .all(...featureIds, projectId) as { id: string; name: string }[]

      const stmt = db.prepare(
        `DELETE FROM features WHERE id IN (${placeholders}) AND project_id = ?`
      )
      const result = stmt.run(...featureIds, projectId)

      if (result.changes > 0) {
        ActivityService.log({
          projectId,
          actionType: 'bulk_delete',
          actor,
          changes: {
            count: result.changes,
            features: names.map((n) => ({ id: n.id, name: n.name })),
          },
        })
      }

      return result.changes
    })
  }

  /**
   * Move a feature to a new position and/or parent
   */
  static move(projectId: string, params: FeatureMoveParams): FeatureMoveResult {
    const db = databaseService.getDb()
    const { featureId, newParentId, newPosition } = params

    // Get current feature
    const currentRow = db
      .prepare(
        'SELECT id, name, parent_feature_id, sort_order FROM features WHERE id = ? AND project_id = ?'
      )
      .get(featureId, projectId) as
      | { id: string; name: string; parent_feature_id: string | null; sort_order: number }
      | undefined

    if (!currentRow) {
      return { success: false, error: 'Elemento no encontrado' }
    }

    const previousState = {
      parentId: currentRow.parent_feature_id,
      sortOrder: currentRow.sort_order,
    }

    // Validate: reserved nodes cannot be moved
    const currentDepth = this.calculateNodeDepth(db, projectId, featureId)
    if (isReservedName(currentRow.name, currentDepth)) {
      return { success: false, error: 'Los nodos reservados no se pueden mover' }
    }

    // Validate: cannot move into self
    if (newParentId === featureId) {
      return { success: false, error: 'No se puede mover un nodo dentro de sí mismo' }
    }

    // Validate: cannot move into own descendants
    if (newParentId && this.isDescendantOf(db, projectId, featureId, newParentId)) {
      return { success: false, error: 'No se puede mover un nodo dentro de sus descendientes' }
    }

    const oldParentId = currentRow.parent_feature_id

    try {
      const result = databaseService.transaction(() => {
        const now = new Date().toISOString()

        // If same parent, just reorder
        if (oldParentId === newParentId) {
          const oldPos = currentRow.sort_order
          if (oldPos === newPosition) {
            return { success: true as const, previousState, moved: false }
          }

          if (oldPos < newPosition) {
            // Moving down: shift items between old+1..new down by 1
            db.prepare(
              `
              UPDATE features SET sort_order = sort_order - 1
              WHERE project_id = ? AND parent_feature_id IS ? AND sort_order > ? AND sort_order <= ?
            `
            ).run(projectId, newParentId, oldPos, newPosition)
          } else {
            // Moving up: shift items between new..old-1 up by 1
            db.prepare(
              `
              UPDATE features SET sort_order = sort_order + 1
              WHERE project_id = ? AND parent_feature_id IS ? AND sort_order >= ? AND sort_order < ?
            `
            ).run(projectId, newParentId, newPosition, oldPos)
          }

          db.prepare('UPDATE features SET sort_order = ?, updated_at = ? WHERE id = ?').run(
            newPosition,
            now,
            featureId
          )
        } else {
          // Different parent: remove from old, insert into new

          // Close gap in old parent
          db.prepare(
            `
            UPDATE features SET sort_order = sort_order - 1
            WHERE project_id = ? AND parent_feature_id IS ? AND sort_order > ?
          `
          ).run(projectId, oldParentId, currentRow.sort_order)

          // Make space in new parent
          db.prepare(
            `
            UPDATE features SET sort_order = sort_order + 1
            WHERE project_id = ? AND parent_feature_id IS ? AND sort_order >= ?
          `
          ).run(projectId, newParentId, newPosition)

          // Move the node
          db.prepare(
            'UPDATE features SET parent_feature_id = ?, sort_order = ?, updated_at = ? WHERE id = ?'
          ).run(newParentId, newPosition, now, featureId)
        }

        return { success: true as const, previousState, moved: true }
      })

      if (result.moved) {
        ActivityService.log({
          projectId,
          actionType: 'feature_moved',
          featureId,
          featureName: currentRow.name,
          changes: {
            from: { parentId: oldParentId, sortOrder: currentRow.sort_order },
            to: { parentId: newParentId, sortOrder: newPosition },
          },
        })
      }

      return { success: result.success, previousState: result.previousState }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al mover elemento',
      }
    }
  }

  private static calculateNodeDepth(
    db: ReturnType<typeof databaseService.getDb>,
    projectId: string,
    featureId: string
  ): number {
    let depth = 0
    let currentId: string | null = featureId
    while (currentId) {
      const row = db
        .prepare('SELECT parent_feature_id FROM features WHERE id = ? AND project_id = ?')
        .get(currentId, projectId) as { parent_feature_id: string | null } | undefined
      if (!row?.parent_feature_id) break
      currentId = row.parent_feature_id
      depth++
    }
    return depth
  }

  private static isDescendantOf(
    db: ReturnType<typeof databaseService.getDb>,
    projectId: string,
    ancestorId: string,
    targetId: string
  ): boolean {
    let currentId: string | null = targetId
    const visited = new Set<string>()
    while (currentId) {
      if (visited.has(currentId)) break
      visited.add(currentId)
      if (currentId === ancestorId) return true
      const row = db
        .prepare('SELECT parent_feature_id FROM features WHERE id = ? AND project_id = ?')
        .get(currentId, projectId) as { parent_feature_id: string | null } | undefined
      currentId = row?.parent_feature_id ?? null
    }
    return false
  }

  /**
   * Match commits for a specific feature
   */
  static matchCommits(projectId: string, featureId: string): CommitRef[] {
    const feature = this.get(projectId, featureId)
    if (!feature) {
      throw new Error(`Feature not found: ${featureId}`)
    }

    try {
      const gitService = createGitServiceForProject(projectId)
      if (!gitService) {
        // Project has no repo, return empty
        return []
      }
      const commits = gitService.getLog(200)

      return this.filterCommitsByFeature(commits, feature)
    } catch (error) {
      console.error('Error matching commits:', error)
      return []
    }
  }

  /**
   * Preview match for all features in a project
   */
  static previewMatch(projectId: string): FeatureMatchPreview {
    const features = this.list(projectId)

    try {
      const gitService = createGitServiceForProject(projectId)
      if (!gitService) {
        // Project has no repo
        return {
          matched: features.map((f) => ({
            featureId: f.id,
            featureName: f.name,
            commits: [],
            totalCommits: 0,
          })),
          unmatched: [],
          totalCommits: 0,
        }
      }

      const commits = gitService.getLog(200)
      const matched: FeatureMatchResult[] = []
      const matchedCommitHashes = new Set<string>()

      for (const feature of features) {
        const featureCommits = this.filterCommitsByFeature(commits, feature)

        matched.push({
          featureId: feature.id,
          featureName: feature.name,
          commits: featureCommits,
          totalCommits: featureCommits.length,
        })

        featureCommits.forEach((c) => matchedCommitHashes.add(c.hash))
      }

      const unmatched: CommitRef[] = commits
        .filter((c) => !matchedCommitHashes.has(c.commit))
        .map((c) => ({
          hash: c.commit,
          shortHash: c.commit.substring(0, 7),
          message: c.message,
          date: c.date,
          author: c.author,
          matchedKeywords: [],
        }))

      return {
        matched,
        unmatched,
        totalCommits: commits.length,
      }
    } catch (error) {
      console.error('Error previewing match:', error)
      return {
        matched: features.map((f) => ({
          featureId: f.id,
          featureName: f.name,
          commits: [],
          totalCommits: 0,
        })),
        unmatched: [],
        totalCommits: 0,
      }
    }
  }

  /**
   * Link feature to Monday item
   */
  static linkToMonday(
    projectId: string,
    featureId: string,
    mondayItemId: string,
    mondayItemName?: string
  ): LocalFeature | null {
    return this.update(projectId, featureId, {
      mondayItemId,
      mondayItemName,
    })
  }

  /**
   * Unlink feature from Monday item
   */
  static unlinkFromMonday(projectId: string, featureId: string): LocalFeature | null {
    const db = databaseService.getDb()

    db.prepare(
      `
      UPDATE features
      SET monday_item_id = NULL, monday_item_name = NULL, updated_at = ?
      WHERE id = ? AND project_id = ?
    `
    ).run(new Date().toISOString(), featureId, projectId)

    return this.get(projectId, featureId)
  }

  /**
   * Recalculate commits for a feature and update progress
   */
  static recalculateCommits(projectId: string, featureId: string): void {
    const db = databaseService.getDb()

    const feature = this.get(projectId, featureId)
    if (!feature) return

    const matchedCommits = this.matchCommits(projectId, featureId)

    // Delete existing commits
    db.prepare('DELETE FROM feature_commits WHERE feature_id = ?').run(featureId)

    // Insert new commits
    const insertStmt = db.prepare(`
      INSERT INTO feature_commits (feature_id, hash, short_hash, message, date, author, matched_keywords)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)

    for (const commit of matchedCommits) {
      insertStmt.run(
        featureId,
        commit.hash,
        commit.shortHash,
        commit.message,
        commit.date,
        commit.author,
        JSON.stringify(commit.matchedKeywords)
      )
    }

    // Calculate progress based on commits
    const progress = Math.min(100, Math.round(matchedCommits.length * 5))

    db.prepare('UPDATE features SET progress = ?, updated_at = ? WHERE id = ?').run(
      progress,
      new Date().toISOString(),
      featureId
    )
  }

  /**
   * Recalculate commits for multiple features with a single git log call.
   * Used after bulk imports to avoid N separate git log executions.
   */
  static recalculateCommitsBatch(projectId: string, featureIds: string[]): void {
    if (featureIds.length === 0) return

    let commits: Array<{ commit: string; date: string; message: string; author: string }> = []
    try {
      const gitService = createGitServiceForProject(projectId)
      if (!gitService) return
      commits = gitService.getLog(200)
    } catch {
      return
    }

    if (commits.length === 0) return

    const db = databaseService.getDb()
    const deleteStmt = db.prepare('DELETE FROM feature_commits WHERE feature_id = ?')
    const insertStmt = db.prepare(`
      INSERT INTO feature_commits (feature_id, hash, short_hash, message, date, author, matched_keywords)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    const updateProgressStmt = db.prepare(
      'UPDATE features SET progress = ?, updated_at = ? WHERE id = ?'
    )
    const now = new Date().toISOString()

    for (const featureId of featureIds) {
      const feature = this.get(projectId, featureId)
      if (!feature) continue

      const matchedCommits = this.filterCommitsByFeature(commits, feature)

      deleteStmt.run(featureId)

      for (const commit of matchedCommits) {
        insertStmt.run(
          featureId,
          commit.hash,
          commit.shortHash,
          commit.message,
          commit.date,
          commit.author,
          JSON.stringify(commit.matchedKeywords)
        )
      }

      const progress = Math.min(100, Math.round(matchedCommits.length * 5))
      updateProgressStmt.run(progress, now, featureId)
    }
  }

  /**
   * Recalculate progress for a feature (manual trigger)
   */
  static recalculateProgress(projectId: string, featureId: string): LocalFeature | null {
    this.recalculateCommits(projectId, featureId)
    return this.get(projectId, featureId)
  }

  /**
   * Filter commits by feature keywords and patterns
   */
  private static filterCommitsByFeature(
    commits: Array<{ commit: string; date: string; message: string; author: string }>,
    feature: LocalFeature
  ): CommitRef[] {
    const result: CommitRef[] = []

    for (const commit of commits) {
      const matchedKeywords: string[] = []
      const messageLower = commit.message.toLowerCase()

      // Check keywords
      for (const keyword of feature.keywords) {
        if (messageLower.includes(keyword.toLowerCase())) {
          matchedKeywords.push(keyword)
        }
      }

      // Check patterns
      if (feature.patterns) {
        for (const pattern of feature.patterns) {
          try {
            const regex = new RegExp(pattern, 'i')
            if (regex.test(commit.message)) {
              matchedKeywords.push(`/${pattern}/`)
            }
          } catch {
            // Invalid regex, skip
          }
        }
      }

      if (matchedKeywords.length > 0) {
        result.push({
          hash: commit.commit,
          shortHash: commit.commit.substring(0, 7),
          message: commit.message,
          date: commit.date,
          author: commit.author,
          matchedKeywords,
        })
      }
    }

    return result
  }

  /**
   * Calculate progress using AI analysis
   */
  static async calculateProgressWithAI(
    projectId: string,
    featureId: string,
    forceReanalyze = false
  ): Promise<AIProgressEstimate | null> {
    const codeAnalysisService = CodeAnalysisService.getInstance()

    const estimate = await codeAnalysisService.estimateProgress({
      projectId,
      featureId,
      forceReanalyze,
    })

    if (estimate) {
      // Update the feature with AI progress
      const db = databaseService.getDb()
      db.prepare(
        `
        UPDATE features
        SET ai_progress_estimate = ?, ai_last_analyzed = ?, updated_at = ?
        WHERE id = ? AND project_id = ?
      `
      ).run(
        estimate.estimatedProgress,
        estimate.lastAnalyzedAt,
        new Date().toISOString(),
        featureId,
        projectId
      )
    }

    return estimate
  }

  /**
   * Calculate AI progress for all features in a project
   */
  static async calculateAllProgressWithAI(
    projectId: string,
    forceReanalyze = false
  ): Promise<{ featureId: string; estimate: AIProgressEstimate | null }[]> {
    const features = this.list(projectId)
    const results: { featureId: string; estimate: AIProgressEstimate | null }[] = []

    for (const feature of features) {
      const estimate = await this.calculateProgressWithAI(projectId, feature.id, forceReanalyze)
      results.push({ featureId: feature.id, estimate })
    }

    return results
  }

  /**
   * Get features with AI progress data
   */
  static listWithAIProgress(projectId: string): (LocalFeature & {
    aiDelta?: number // Diferencia entre AI y manual
  })[] {
    const features = this.list(projectId)

    return features.map((f) => ({
      ...f,
      aiDelta: f.aiProgressEstimate !== undefined ? f.aiProgressEstimate - f.progress : undefined,
    }))
  }
}
