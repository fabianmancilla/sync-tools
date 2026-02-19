import type { ChangelogDatePreset } from '../types/changelog.types'
import type { ActivityActionType } from '../types/activity.types'

export interface DatePresetConfig {
  key: ChangelogDatePreset
  label: string
  description: string
}

export const CHANGELOG_DATE_PRESETS: DatePresetConfig[] = [
  { key: 'last-week', label: 'Semana pasada', description: 'Últimos 7 días' },
  { key: 'last-month', label: 'Último mes', description: 'Últimos 30 días' },
  { key: 'custom', label: 'Personalizado', description: 'Seleccionar rango de fechas' },
]

export interface ChangelogSectionConfig {
  key: string
  title: string
  actionTypes: ActivityActionType[]
}

/** Secciones del changelog en orden de aparición */
export const CHANGELOG_SECTIONS: ChangelogSectionConfig[] = [
  { key: 'created', title: 'Nuevas features', actionTypes: ['feature_created'] },
  { key: 'completed', title: 'Features completadas', actionTypes: ['status_changed'] },
  {
    key: 'updated',
    title: 'Features modificadas',
    actionTypes: ['feature_updated', 'nature_changed'],
  },
  { key: 'deleted', title: 'Features eliminadas', actionTypes: ['feature_deleted', 'bulk_delete'] },
  { key: 'moved', title: 'Features reorganizadas', actionTypes: ['feature_moved'] },
]
