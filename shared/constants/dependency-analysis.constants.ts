import type { DependencyStrength, DependencyType } from '../types/dependency-analysis.types'

/** Cache TTL: 1 minuto */
export const DEPENDENCY_CACHE_TTL = 60_000

/** Ventana temporal para agrupar eventos en sesiones de co-cambio (5 min) */
export const CO_CHANGE_SESSION_WINDOW_MS = 300_000

/** Score mínimo para incluir una dependencia */
export const MIN_DEPENDENCY_SCORE = 0.3

/** Máximo total de dependencias en resultado */
export const MAX_DEPENDENCIES_TOTAL = 100

/** Máximo de dependencias por feature individual */
export const MAX_DEPENDENCIES_PER_FEATURE = 10

/** Pesos de cada tipo de señal en el score final */
export const DEPENDENCY_SCORE_WEIGHTS = {
  co_commit: 0.5,
  co_change: 0.3,
  semantic: 0.2,
} as const

/** Naturalezas complementarias (pares que sugieren dependencia) */
export const COMPLEMENTARY_NATURES: [string, string][] = [
  ['pantalla', 'accion'],
  ['pantalla', 'componente'],
  ['flujo', 'accion'],
  ['flujo', 'estado'],
  ['estado', 'regla'],
]

/** Umbrales de strength */
export function getDependencyStrength(score: number): DependencyStrength {
  if (score >= 0.7) return 'strong'
  if (score >= 0.4) return 'moderate'
  return 'weak'
}

/** Configuración visual por tipo de dependencia */
export const DEPENDENCY_TYPE_CONFIG: Record<
  DependencyType,
  {
    label: string
    description: string
    colorClass: string
    dotClass: string
  }
> = {
  co_commit: {
    label: 'Co-commit',
    description: 'Modificadas en los mismos commits',
    colorClass: 'text-blue-500',
    dotClass: 'bg-blue-500',
  },
  co_change: {
    label: 'Co-cambio',
    description: 'Modificadas en la misma sesión temporal',
    colorClass: 'text-violet-500',
    dotClass: 'bg-violet-500',
  },
  semantic: {
    label: 'Semántica',
    description: 'Relacionadas por keywords o naturalezas complementarias',
    colorClass: 'text-emerald-500',
    dotClass: 'bg-emerald-500',
  },
}

/** Configuración visual por nivel de fuerza */
export const DEPENDENCY_STRENGTH_CONFIG: Record<
  DependencyStrength,
  {
    label: string
    colorClass: string
    dotClass: string
  }
> = {
  strong: { label: 'Fuerte', colorClass: 'text-red-500', dotClass: 'bg-red-500' },
  moderate: { label: 'Moderada', colorClass: 'text-amber-500', dotClass: 'bg-amber-500' },
  weak: { label: 'Débil', colorClass: 'text-slate-400', dotClass: 'bg-slate-400' },
}
