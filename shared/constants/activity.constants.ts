import type { ActivityActionType, ActivityActor } from '../types/activity.types'

export const ACTIVITY_ACTION_LABELS: Record<ActivityActionType, string> = {
  feature_created: 'Elemento creado',
  feature_updated: 'Elemento actualizado',
  feature_deleted: 'Elemento eliminado',
  feature_moved: 'Elemento movido',
  status_changed: 'Estado cambiado',
  nature_changed: 'Naturaleza cambiada',
  import_completed: 'Importacion completada',
  bulk_delete: 'Eliminacion masiva',
}

export interface ActivityActionConfig {
  icon: string
  colorClass: string
  dotClass: string
}

export const ACTIVITY_ACTION_CONFIG: Record<ActivityActionType, ActivityActionConfig> = {
  feature_created: { icon: 'Plus', colorClass: 'text-emerald-400', dotClass: 'bg-emerald-400' },
  feature_updated: { icon: 'Pencil', colorClass: 'text-primary', dotClass: 'bg-primary' },
  feature_deleted: { icon: 'Trash2', colorClass: 'text-red-400', dotClass: 'bg-red-400' },
  feature_moved: { icon: 'ArrowRightLeft', colorClass: 'text-amber-400', dotClass: 'bg-amber-400' },
  status_changed: { icon: 'CircleDot', colorClass: 'text-violet-400', dotClass: 'bg-violet-400' },
  nature_changed: { icon: 'Shapes', colorClass: 'text-purple-400', dotClass: 'bg-purple-400' },
  import_completed: { icon: 'FileUp', colorClass: 'text-teal-400', dotClass: 'bg-teal-400' },
  bulk_delete: { icon: 'Trash2', colorClass: 'text-red-400', dotClass: 'bg-red-400' },
}

export const ACTIVITY_ACTOR_CONFIG: Record<ActivityActor, { label: string; icon: string } | null> =
  {
    user: null,
    import: { label: 'Import', icon: 'Upload' },
    copilot: { label: 'Copilot', icon: 'Bot' },
    system: { label: 'Sistema', icon: 'Settings' },
  }

export const MAX_ACTIVITY_EVENTS_PER_PROJECT = 500

export const DEFAULT_ACTIVITY_QUERY_LIMIT = 50

export const MAX_ACTIVITY_QUERY_LIMIT = 200

export const ACTIVITY_FEED_PAGE_SIZE = 20
