import type { GapType, GapSeverity } from '../types/gap-analysis.types'

export interface GapTypeConfig {
  key: GapType
  label: string
  description: string
  icon: string
  defaultSeverity: GapSeverity
}

export const GAP_TYPE_CONFIG: Record<GapType, GapTypeConfig> = {
  empty_module: {
    key: 'empty_module',
    label: 'Módulo vacío',
    description: 'Módulo sin contenido o con un solo hijo',
    icon: 'FolderOpen',
    defaultSeverity: 'high',
  },
  view_without_screens: {
    key: 'view_without_screens',
    label: 'Vista sin pantallas',
    description: 'Vista que no contiene elementos de tipo Pantalla',
    icon: 'Monitor',
    defaultSeverity: 'medium',
  },
  orphan_action: {
    key: 'orphan_action',
    label: 'Acción huérfana',
    description: 'Acción ubicada directamente bajo un módulo sin vista intermedia',
    icon: 'Zap',
    defaultSeverity: 'low',
  },
  incomplete_flow: {
    key: 'incomplete_flow',
    label: 'Flujo incompleto',
    description: 'Flujo con menos de 2 pasos definidos',
    icon: 'GitBranch',
    defaultSeverity: 'medium',
  },
  hierarchy_imbalance: {
    key: 'hierarchy_imbalance',
    label: 'Desbalance jerárquico',
    description: 'Módulos con cantidad de hijos muy desigual',
    icon: 'Scale',
    defaultSeverity: 'low',
  },
  missing_pattern: {
    key: 'missing_pattern',
    label: 'Patrón faltante',
    description: 'Elemento común esperado que no existe en la estructura',
    icon: 'Search',
    defaultSeverity: 'medium',
  },
}

export const GAP_SEVERITY_ORDER: Record<GapSeverity, number> = {
  high: 0,
  medium: 1,
  low: 2,
}

export const GAP_SEVERITY_CONFIG: Record<
  GapSeverity,
  { label: string; colorClass: string; dotClass: string }
> = {
  high: { label: 'Alta', colorClass: 'text-red-500', dotClass: 'bg-red-500' },
  medium: { label: 'Media', colorClass: 'text-amber-500', dotClass: 'bg-amber-500' },
  low: { label: 'Baja', colorClass: 'text-blue-500', dotClass: 'bg-blue-500' },
}

/** Pares de patrones complementarios: si existe A, debería existir B */
export const COMPLEMENTARY_PATTERNS: Array<{
  a: string[]
  b: string[]
  message: string
  suggestion: string
}> = [
  {
    a: ['login', 'iniciar sesion', 'sign in', 'signin'],
    b: ['logout', 'cerrar sesion', 'sign out', 'signout'],
    message: 'Existe login pero no logout',
    suggestion: 'Agregar un elemento para cerrar sesión junto al flujo de autenticación',
  },
  {
    a: ['crear', 'create', 'nuevo', 'new', 'agregar', 'add'],
    b: ['eliminar', 'delete', 'borrar', 'remove'],
    message: 'Existe creación pero no eliminación',
    suggestion: 'Agregar un elemento para eliminar/borrar el recurso correspondiente',
  },
  {
    a: ['formulario', 'form'],
    b: ['validacion', 'validation', 'validar', 'validate'],
    message: 'Existe formulario pero no validación',
    suggestion: 'Agregar reglas de validación para el formulario',
  },
  {
    a: ['registro', 'register', 'signup', 'sign up'],
    b: ['confirmacion', 'confirmation', 'verificar', 'verify', 'verificacion'],
    message: 'Existe registro pero no confirmación/verificación',
    suggestion: 'Agregar un flujo de confirmación (email, SMS) para el registro',
  },
  {
    a: ['editar', 'edit', 'modificar', 'update'],
    b: ['historial', 'history', 'registro de cambios', 'audit', 'auditoria'],
    message: 'Existe edición pero no historial de cambios',
    suggestion: 'Considerar agregar seguimiento de cambios o historial',
  },
  {
    a: ['buscar', 'search', 'filtrar', 'filter'],
    b: ['resultado', 'results', 'resultados'],
    message: 'Existe búsqueda pero no se define la vista de resultados',
    suggestion: 'Agregar un elemento para la visualización de resultados de búsqueda',
  },
]

export const IMBALANCE_LARGE_THRESHOLD = 20
export const IMBALANCE_SMALL_THRESHOLD = 2
export const IMBALANCE_MIN_MODULES = 2
export const MAX_ISSUES_PER_TYPE = 10
export const GAP_ANALYSIS_CACHE_TTL = 30_000
