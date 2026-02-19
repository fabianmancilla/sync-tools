// Monday.com integration types

// Re-export types from service for renderer usage
export interface MondayBoard {
  id: string
  name: string
  description?: string
  state: string
  workspace?: {
    id: string
    name: string
  }
}

export interface MondayColumn {
  id: string
  title: string
  type: string
  settings_str?: string
}

export interface MondayItem {
  id: string
  name: string
  state: string
  column_values: Array<{
    id: string
    title: string
    value: string | null
    text: string | null
  }>
  group?: {
    id: string
    title: string
  }
}

// Syncable field types
export type SyncableField =
  | 'status'
  | 'progress'
  | 'description'
  | 'startDate'
  | 'endDate'
  | 'dueDate'
  | 'classifier'
  | 'metadata'

// Field mapping configuration
export interface MondayFieldMapping {
  id: string
  localField: SyncableField
  classifierKey?: string
  metadataKey?: string
  mondayColumnId: string
  mondayColumnTitle: string
  mondayColumnType: string
  direction: 'local-to-monday' | 'monday-to-local' | 'bidirectional'
  enabled: boolean
  valueMapping?: Record<string, string>
}

// Local field definition for UI
export interface LocalFieldDefinition {
  id: SyncableField
  label: string
  description: string
  compatibleMondayTypes: string[]
}

// Predefined local fields
export const LOCAL_FIELDS: LocalFieldDefinition[] = [
  {
    id: 'status',
    label: 'Estado',
    description: 'Estado de la feature (active, completed, paused)',
    compatibleMondayTypes: ['status', 'dropdown', 'text'],
  },
  {
    id: 'progress',
    label: 'Progreso',
    description: 'Porcentaje de avance',
    compatibleMondayTypes: ['numbers', 'text'],
  },
  {
    id: 'description',
    label: 'Descripción',
    description: 'Descripción de la feature',
    compatibleMondayTypes: ['text', 'long-text'],
  },
  {
    id: 'startDate',
    label: 'Fecha inicio',
    description: 'Fecha de inicio de la feature',
    compatibleMondayTypes: ['date', 'timeline'],
  },
  {
    id: 'endDate',
    label: 'Fecha fin',
    description: 'Fecha estimada de finalización',
    compatibleMondayTypes: ['date', 'timeline'],
  },
  {
    id: 'dueDate',
    label: 'Fecha límite',
    description: 'Fecha límite de entrega',
    compatibleMondayTypes: ['date'],
  },
]

// Sync direction options
export const SYNC_DIRECTIONS = [
  { value: 'local-to-monday' as const, label: 'Local → Monday' },
  { value: 'monday-to-local' as const, label: 'Monday → Local' },
  { value: 'bidirectional' as const, label: 'Bidireccional' },
]
