// Infraestructura de Vistas — Mapa del Proyecto
// Docs: docs/fase-4-views-collaboration.md

export type ViewMode = 'hierarchical' | 'flat' | 'kanban' | 'dashboard'

export interface ViewModeConfig {
  key: ViewMode
  label: string
  /** Nombre del icono de lucide-react (resolver en renderer) */
  icon: string
  /** Tecla para atajo Cmd/Ctrl+N */
  shortcutKey: string
  /** Texto display del atajo para Command Palette */
  shortcutDisplay: string
  /** Orden en el SegmentedControl */
  order: number
}

export const VIEW_MODES: ViewModeConfig[] = [
  {
    key: 'hierarchical',
    label: 'Jerarquía',
    icon: 'Split',
    shortcutKey: '1',
    shortcutDisplay: '⌘1',
    order: 0,
  },
  {
    key: 'flat',
    label: 'Lista',
    icon: 'List',
    shortcutKey: '2',
    shortcutDisplay: '⌘2',
    order: 1,
  },
  {
    key: 'kanban',
    label: 'Kanban',
    icon: 'Columns3',
    shortcutKey: '3',
    shortcutDisplay: '⌘3',
    order: 2,
  },
  {
    key: 'dashboard',
    label: 'Dashboard',
    icon: 'BarChart3',
    shortcutKey: '4',
    shortcutDisplay: '⌘4',
    order: 3,
  },
]

export const DEFAULT_VIEW_MODE: ViewMode = 'hierarchical'

export function getViewModeConfig(mode: ViewMode): ViewModeConfig {
  return VIEW_MODES.find((v) => v.key === mode) ?? VIEW_MODES[0]
}

export function isValidViewMode(value: string): value is ViewMode {
  return VIEW_MODES.some((v) => v.key === value)
}
