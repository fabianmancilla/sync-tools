/**
 * MondayBidirectionalSyncService
 * Servicio para sincronización bidireccional entre features locales e items de Monday
 */

import { MondayService, type MondayItem } from '../monday.service'
import { FeatureService } from '../feature.service'
import { ProjectService } from '../project.service'
import { databaseService } from '../database.service'
import type { LocalFeature } from '../../../../shared/types/feature.types'
import type { MondayFieldMapping, SyncableField } from '../../../../shared/types/monday.types'
import type {
  SyncConflict,
  SyncConflictResolution,
  BidirectionalSyncResult,
  ResolveConflictParams,
} from '../../../../shared/types/homologation.types'

interface FieldValue {
  localValue: string | number | null
  mondayValue: string | number | null
}

interface ConflictRow {
  id: string
  project_id: string
  feature_id: string
  monday_item_id: string
  field: string
  local_value: string | null
  monday_value: string | null
  detected_at: string
  resolved_at: string | null
  resolution: string | null
}

function generateConflictId(): string {
  return `conflict-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

export class MondayBidirectionalSyncService {
  /**
   * Push local feature data to Monday item
   */
  static async pushToMonday(
    projectId: string,
    featureId: string
  ): Promise<BidirectionalSyncResult> {
    const project = ProjectService.get(projectId)
    if (!project) {
      return {
        featureId,
        mondayItemId: '',
        direction: 'push',
        fieldsUpdated: [],
        conflicts: [],
        success: false,
        error: 'Proyecto no encontrado',
        timestamp: new Date().toISOString(),
      }
    }

    const feature = FeatureService.get(projectId, featureId)
    if (!feature) {
      return {
        featureId,
        mondayItemId: '',
        direction: 'push',
        fieldsUpdated: [],
        conflicts: [],
        success: false,
        error: 'Feature no encontrada',
        timestamp: new Date().toISOString(),
      }
    }

    if (!feature.mondayItemId) {
      return {
        featureId,
        mondayItemId: '',
        direction: 'push',
        fieldsUpdated: [],
        conflicts: [],
        success: false,
        error: 'Feature no está vinculada a un item de Monday',
        timestamp: new Date().toISOString(),
      }
    }

    const mondayService = new MondayService(project.mondayToken || undefined)
    if (!mondayService.hasToken()) {
      return {
        featureId,
        mondayItemId: feature.mondayItemId,
        direction: 'push',
        fieldsUpdated: [],
        conflicts: [],
        success: false,
        error: 'Token de Monday no configurado',
        timestamp: new Date().toISOString(),
      }
    }

    // Get current Monday item to detect conflicts
    const mondayItem = await mondayService.getItem(feature.mondayItemId)
    if (!mondayItem) {
      return {
        featureId,
        mondayItemId: feature.mondayItemId,
        direction: 'push',
        fieldsUpdated: [],
        conflicts: [],
        success: false,
        error: 'Item de Monday no encontrado',
        timestamp: new Date().toISOString(),
      }
    }

    // Get mappings configured for push (local-to-monday or bidirectional)
    const pushMappings = project.mondayFieldMappings.filter(
      (m) => m.enabled && (m.direction === 'local-to-monday' || m.direction === 'bidirectional')
    )

    const fieldsUpdated: string[] = []
    const conflicts: SyncConflict[] = []
    const errors: string[] = []

    for (const mapping of pushMappings) {
      try {
        const { localValue, mondayValue } = this.getFieldValues(feature, mondayItem, mapping)

        // Check for conflict in bidirectional mappings
        if (mapping.direction === 'bidirectional') {
          const hasConflict = this.detectFieldConflict(localValue, mondayValue, mapping)
          if (hasConflict) {
            const conflict = this.createConflict(
              projectId,
              featureId,
              feature.name,
              feature.mondayItemId!,
              mondayItem.name,
              mapping.localField,
              localValue,
              mondayValue
            )
            conflicts.push(conflict)
            continue // Skip this field, needs resolution
          }
        }

        // Transform and push value to Monday
        const mondayValueToSet = this.transformLocalToMonday(localValue, mapping)
        if (mondayValueToSet !== null) {
          await mondayService.updateItem(
            feature.mondayItemId!,
            mapping.mondayColumnId,
            mondayValueToSet
          )
          fieldsUpdated.push(mapping.localField)
        }
      } catch (error) {
        errors.push(
          `Error en campo ${mapping.localField}: ${error instanceof Error ? error.message : 'Error desconocido'}`
        )
      }
    }

    return {
      featureId,
      mondayItemId: feature.mondayItemId,
      direction: 'push',
      fieldsUpdated,
      conflicts,
      success: errors.length === 0,
      error: errors.length > 0 ? errors.join('; ') : undefined,
      timestamp: new Date().toISOString(),
    }
  }

  /**
   * Pull Monday item data to local feature
   */
  static async pullFromMonday(
    projectId: string,
    featureId: string
  ): Promise<BidirectionalSyncResult> {
    const project = ProjectService.get(projectId)
    if (!project) {
      return {
        featureId,
        mondayItemId: '',
        direction: 'pull',
        fieldsUpdated: [],
        conflicts: [],
        success: false,
        error: 'Proyecto no encontrado',
        timestamp: new Date().toISOString(),
      }
    }

    const feature = FeatureService.get(projectId, featureId)
    if (!feature) {
      return {
        featureId,
        mondayItemId: '',
        direction: 'pull',
        fieldsUpdated: [],
        conflicts: [],
        success: false,
        error: 'Feature no encontrada',
        timestamp: new Date().toISOString(),
      }
    }

    if (!feature.mondayItemId) {
      return {
        featureId,
        mondayItemId: '',
        direction: 'pull',
        fieldsUpdated: [],
        conflicts: [],
        success: false,
        error: 'Feature no está vinculada a un item de Monday',
        timestamp: new Date().toISOString(),
      }
    }

    const mondayService = new MondayService(project.mondayToken || undefined)
    if (!mondayService.hasToken()) {
      return {
        featureId,
        mondayItemId: feature.mondayItemId,
        direction: 'pull',
        fieldsUpdated: [],
        conflicts: [],
        success: false,
        error: 'Token de Monday no configurado',
        timestamp: new Date().toISOString(),
      }
    }

    // Get current Monday item
    const mondayItem = await mondayService.getItem(feature.mondayItemId)
    if (!mondayItem) {
      return {
        featureId,
        mondayItemId: feature.mondayItemId,
        direction: 'pull',
        fieldsUpdated: [],
        conflicts: [],
        success: false,
        error: 'Item de Monday no encontrado',
        timestamp: new Date().toISOString(),
      }
    }

    // Get mappings configured for pull (monday-to-local or bidirectional)
    const pullMappings = project.mondayFieldMappings.filter(
      (m) => m.enabled && (m.direction === 'monday-to-local' || m.direction === 'bidirectional')
    )

    const fieldsUpdated: string[] = []
    const conflicts: SyncConflict[] = []
    const updates: Record<string, unknown> = {}

    for (const mapping of pullMappings) {
      const { localValue, mondayValue } = this.getFieldValues(feature, mondayItem, mapping)

      // Check for conflict in bidirectional mappings
      if (mapping.direction === 'bidirectional') {
        const hasConflict = this.detectFieldConflict(localValue, mondayValue, mapping)
        if (hasConflict) {
          const conflict = this.createConflict(
            projectId,
            featureId,
            feature.name,
            feature.mondayItemId!,
            mondayItem.name,
            mapping.localField,
            localValue,
            mondayValue
          )
          conflicts.push(conflict)
          continue // Skip this field, needs resolution
        }
      }

      // Transform and prepare local update
      const localValueToSet = this.transformMondayToLocal(mondayValue, mapping)
      if (localValueToSet !== null) {
        this.applyValueToUpdates(updates, mapping.localField, localValueToSet, mapping)
        fieldsUpdated.push(mapping.localField)
      }
    }

    // Apply updates to feature
    if (Object.keys(updates).length > 0) {
      FeatureService.update(projectId, featureId, updates)
    }

    return {
      featureId,
      mondayItemId: feature.mondayItemId,
      direction: 'pull',
      fieldsUpdated,
      conflicts,
      success: true,
      timestamp: new Date().toISOString(),
    }
  }

  /**
   * Detect conflicts for a feature
   */
  static async detectConflicts(projectId: string, featureId: string): Promise<SyncConflict[]> {
    const project = ProjectService.get(projectId)
    if (!project) return []

    const feature = FeatureService.get(projectId, featureId)
    if (!feature?.mondayItemId) return []

    const mondayService = new MondayService(project.mondayToken || undefined)
    if (!mondayService.hasToken()) return []

    const mondayItem = await mondayService.getItem(feature.mondayItemId)
    if (!mondayItem) return []

    // Get bidirectional mappings only
    const bidirectionalMappings = project.mondayFieldMappings.filter(
      (m) => m.enabled && m.direction === 'bidirectional'
    )

    const conflicts: SyncConflict[] = []

    for (const mapping of bidirectionalMappings) {
      const { localValue, mondayValue } = this.getFieldValues(feature, mondayItem, mapping)

      if (this.detectFieldConflict(localValue, mondayValue, mapping)) {
        const conflict = this.createConflict(
          projectId,
          featureId,
          feature.name,
          feature.mondayItemId,
          mondayItem.name,
          mapping.localField,
          localValue,
          mondayValue
        )
        conflicts.push(conflict)
      }
    }

    return conflicts
  }

  /**
   * Get all pending conflicts for a project
   */
  static getConflicts(projectId: string): SyncConflict[] {
    const db = databaseService.getDb()

    const rows = db
      .prepare(
        `
      SELECT * FROM sync_conflicts
      WHERE project_id = ? AND resolved_at IS NULL
      ORDER BY detected_at DESC
    `
      )
      .all(projectId) as ConflictRow[]

    return rows.map((row) => this.rowToConflict(row))
  }

  /**
   * Resolve a conflict
   */
  static async resolveConflict(params: ResolveConflictParams): Promise<boolean> {
    const db = databaseService.getDb()

    const row = db.prepare('SELECT * FROM sync_conflicts WHERE id = ?').get(params.conflictId) as
      | ConflictRow
      | undefined
    if (!row) return false

    const conflict = this.rowToConflict(row)

    let resolvedValue: string | number | null = null

    switch (params.resolution) {
      case 'use_local':
        resolvedValue = conflict.localValue
        // Push local value to Monday
        await this.applyResolution(conflict, 'push', resolvedValue)
        break

      case 'use_monday':
        resolvedValue = conflict.mondayValue
        // Apply Monday value to local
        await this.applyResolution(conflict, 'pull', resolvedValue)
        break

      case 'manual':
        resolvedValue = params.manualValue ?? null
        // Apply manual value to both
        await this.applyResolution(conflict, 'both', resolvedValue)
        break

      case 'merge':
        // For merge, we skip - user needs to handle manually
        resolvedValue = null
        break
    }

    // Mark conflict as resolved
    db.prepare(
      `
      UPDATE sync_conflicts
      SET resolved_at = ?, resolution = ?
      WHERE id = ?
    `
    ).run(new Date().toISOString(), params.resolution, params.conflictId)

    return true
  }

  /**
   * Apply resolution to systems
   */
  private static async applyResolution(
    conflict: SyncConflict,
    direction: 'push' | 'pull' | 'both',
    value: string | number | null
  ): Promise<void> {
    const project = ProjectService.get(conflict.projectId)
    if (!project) return

    const feature = FeatureService.get(conflict.projectId, conflict.featureId)
    if (!feature) return

    const mapping = project.mondayFieldMappings.find((m) => m.localField === conflict.field)
    if (!mapping) return

    if (direction === 'push' || direction === 'both') {
      const mondayService = new MondayService(project.mondayToken || undefined)
      const mondayValueToSet = this.transformLocalToMonday(value, mapping)
      if (mondayValueToSet !== null && feature.mondayItemId) {
        await mondayService.updateItem(
          feature.mondayItemId,
          mapping.mondayColumnId,
          mondayValueToSet
        )
      }
    }

    if (direction === 'pull' || direction === 'both') {
      const updates: Record<string, unknown> = {}
      const localValueToSet =
        direction === 'both' ? value : this.transformMondayToLocal(value, mapping)
      this.applyValueToUpdates(updates, conflict.field as SyncableField, localValueToSet, mapping)
      if (Object.keys(updates).length > 0) {
        FeatureService.update(conflict.projectId, conflict.featureId, updates)
      }
    }
  }

  /**
   * Get field values from both local feature and Monday item
   */
  private static getFieldValues(
    feature: LocalFeature,
    mondayItem: MondayItem,
    mapping: MondayFieldMapping
  ): FieldValue {
    const localValue = this.getLocalFieldValue(feature, mapping)
    const mondayValue = this.getMondayFieldValue(mondayItem, mapping)

    return { localValue, mondayValue }
  }

  /**
   * Get value from local feature based on mapping
   */
  private static getLocalFieldValue(
    feature: LocalFeature,
    mapping: MondayFieldMapping
  ): string | number | null {
    switch (mapping.localField) {
      case 'status':
        return feature.status
      case 'progress':
        return feature.progress
      case 'description':
        return feature.description || null
      case 'classifier':
        if (mapping.classifierKey && feature.classifiers) {
          return feature.classifiers[mapping.classifierKey] || null
        }
        return null
      case 'metadata':
        if (mapping.metadataKey && feature.metadata) {
          const val = feature.metadata[mapping.metadataKey]
          return typeof val === 'string' || typeof val === 'number' ? val : null
        }
        return null
      default:
        return null
    }
  }

  /**
   * Get value from Monday item based on mapping
   */
  private static getMondayFieldValue(
    item: MondayItem,
    mapping: MondayFieldMapping
  ): string | number | null {
    const column = item.column_values.find((c) => c.id === mapping.mondayColumnId)
    if (!column) return null

    // Return text representation for comparison
    return column.text || null
  }

  /**
   * Detect if there's a conflict between local and Monday values
   */
  private static detectFieldConflict(
    localValue: string | number | null,
    mondayValue: string | number | null,
    mapping: MondayFieldMapping
  ): boolean {
    // If either is null, no conflict (one is just empty)
    if (localValue === null || mondayValue === null) return false

    // Normalize values for comparison
    const normalizedLocal = this.normalizeValue(localValue, mapping)
    const normalizedMonday = this.normalizeValue(mondayValue, mapping)

    // If we have value mapping, apply it before comparison
    if (mapping.valueMapping) {
      const mappedLocal = mapping.valueMapping[String(normalizedLocal)]
      if (mappedLocal) {
        return mappedLocal !== normalizedMonday
      }
    }

    return normalizedLocal !== normalizedMonday
  }

  /**
   * Normalize value for comparison
   */
  private static normalizeValue(
    value: string | number | null,
    _mapping: MondayFieldMapping
  ): string {
    if (value === null) return ''
    return String(value).toLowerCase().trim()
  }

  /**
   * Transform local value to Monday format
   */
  private static transformLocalToMonday(
    value: string | number | null,
    mapping: MondayFieldMapping
  ): string | null {
    if (value === null) return null

    // Apply value mapping if exists
    if (mapping.valueMapping) {
      const mapped = mapping.valueMapping[String(value)]
      if (mapped) return mapped
    }

    // Format based on Monday column type
    switch (mapping.mondayColumnType) {
      case 'status':
        return JSON.stringify({ label: String(value) })
      case 'numbers':
        return String(value)
      case 'text':
      case 'long-text':
        return String(value)
      case 'date':
        // Assume ISO format
        return JSON.stringify({ date: String(value) })
      default:
        return String(value)
    }
  }

  /**
   * Transform Monday value to local format
   */
  private static transformMondayToLocal(
    value: string | number | null,
    mapping: MondayFieldMapping
  ): string | number | null {
    if (value === null) return null

    // Apply reverse value mapping if exists
    if (mapping.valueMapping) {
      const reverseMap = Object.entries(mapping.valueMapping).find(([_, v]) => v === String(value))
      if (reverseMap) return reverseMap[0]
    }

    // For progress field, try to parse as number
    if (mapping.localField === 'progress') {
      const num = parseInt(String(value), 10)
      return isNaN(num) ? 0 : num
    }

    return value
  }

  /**
   * Apply value to updates object based on field type
   */
  private static applyValueToUpdates(
    updates: Record<string, unknown>,
    field: SyncableField,
    value: string | number | null,
    mapping: MondayFieldMapping
  ): void {
    switch (field) {
      case 'status':
        if (value === 'active' || value === 'completed' || value === 'paused') {
          updates.status = value
        }
        break
      case 'progress':
        updates.progress = typeof value === 'number' ? value : parseInt(String(value), 10) || 0
        break
      case 'description':
        updates.description = String(value || '')
        break
      case 'classifier':
        if (mapping.classifierKey) {
          updates.classifiers = {
            ...((updates.classifiers as Record<string, string>) || {}),
            [mapping.classifierKey]: String(value || ''),
          }
        }
        break
      case 'metadata':
        if (mapping.metadataKey) {
          updates.metadata = {
            ...((updates.metadata as Record<string, unknown>) || {}),
            [mapping.metadataKey]: value,
          }
        }
        break
    }
  }

  /**
   * Create and save a conflict
   */
  private static createConflict(
    projectId: string,
    featureId: string,
    featureName: string,
    mondayItemId: string,
    mondayItemName: string,
    field: string,
    localValue: string | number | null,
    mondayValue: string | number | null
  ): SyncConflict {
    const db = databaseService.getDb()
    const id = generateConflictId()
    const now = new Date().toISOString()

    // Save to database
    db.prepare(
      `
      INSERT OR REPLACE INTO sync_conflicts
      (id, project_id, feature_id, monday_item_id, field, local_value, monday_value, detected_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      id,
      projectId,
      featureId,
      mondayItemId,
      field,
      localValue !== null ? String(localValue) : null,
      mondayValue !== null ? String(mondayValue) : null,
      now
    )

    return {
      id,
      projectId,
      featureId,
      featureName,
      mondayItemId,
      mondayItemName,
      field,
      localValue,
      mondayValue,
      detectedAt: now,
    }
  }

  /**
   * Convert database row to SyncConflict
   */
  private static rowToConflict(row: ConflictRow): SyncConflict {
    // We need feature and item names - fetch them
    const feature = FeatureService.get(row.project_id, row.feature_id)

    return {
      id: row.id,
      projectId: row.project_id,
      featureId: row.feature_id,
      featureName: feature?.name || 'Unknown',
      mondayItemId: row.monday_item_id,
      mondayItemName: feature?.mondayItemName || 'Unknown',
      field: row.field,
      localValue: row.local_value,
      mondayValue: row.monday_value,
      detectedAt: row.detected_at,
      resolvedAt: row.resolved_at ?? undefined,
      resolution: row.resolution as SyncConflictResolution | undefined,
    }
  }
}
