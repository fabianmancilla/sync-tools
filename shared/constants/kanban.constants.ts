import type { FeatureStatus } from '../types/feature.types'

export interface KanbanColumnConfig {
  status: FeatureStatus
  label: string
  colorClass: string
  headerBg: string
}

export const KANBAN_COLUMNS: KanbanColumnConfig[] = [
  {
    status: 'pending',
    label: 'Pendiente',
    colorClass: 'border-status-warning',
    headerBg: 'bg-status-warning/10',
  },
  { status: 'active', label: 'Activa', colorClass: 'border-primary', headerBg: 'bg-primary/10' },
  {
    status: 'completed',
    label: 'Completada',
    colorClass: 'border-status-success',
    headerBg: 'bg-status-success/10',
  },
  {
    status: 'paused',
    label: 'Pausada',
    colorClass: 'border-muted-foreground',
    headerBg: 'bg-muted',
  },
]

export function getKanbanColumnConfig(status: FeatureStatus): KanbanColumnConfig {
  return KANBAN_COLUMNS.find((c) => c.status === status) ?? KANBAN_COLUMNS[0]
}
