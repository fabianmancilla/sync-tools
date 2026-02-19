// Framework de Referencia Jerárquica — 4 Niveles
// Docs: docs/project-hierarchy-framework.md

export type HierarchyLevel = 'modulo' | 'vista' | 'bloque' | 'elemento'

export interface HierarchyLevelConfig {
  key: HierarchyLevel
  displayName: string
  displayNamePlural: string
  /** Label para los hijos de este nivel (ej: un módulo tiene "vistas") */
  childLabel: string
  depth: number
}

export const HIERARCHY_LEVELS: Record<HierarchyLevel, HierarchyLevelConfig> = {
  modulo: {
    key: 'modulo',
    displayName: 'Módulo',
    displayNamePlural: 'Módulos',
    childLabel: 'vistas',
    depth: 0,
  },
  vista: {
    key: 'vista',
    displayName: 'Vista',
    displayNamePlural: 'Vistas',
    childLabel: 'bloques',
    depth: 1,
  },
  bloque: {
    key: 'bloque',
    displayName: 'Bloque',
    displayNamePlural: 'Bloques',
    childLabel: 'elementos',
    depth: 2,
  },
  elemento: {
    key: 'elemento',
    displayName: 'Elemento',
    displayNamePlural: 'Elementos',
    childLabel: 'sub-elementos',
    depth: 3,
  },
}

/** Palabras reservadas con nivel fijo en la jerarquía */
export const RESERVED_NAMES = {
  /** Nivel 2 (Módulo): elementos transversales a todos los módulos */
  GLOBAL: 'Global',
  /** Nivel 3 (Vista): elementos transversales a todas las vistas de un módulo */
  SHARED: 'Shared',
} as const

/**
 * Obtiene la config del nivel jerárquico según depth.
 * depth 0 = Módulo, 1 = Vista, 2 = Bloque, 3+ = Elemento
 */
export function getHierarchyLevel(depth: number): HierarchyLevelConfig {
  if (depth === 0) return HIERARCHY_LEVELS.modulo
  if (depth === 1) return HIERARCHY_LEVELS.vista
  if (depth === 2) return HIERARCHY_LEVELS.bloque
  return HIERARCHY_LEVELS.elemento
}

/**
 * Label para los "children" de un nodo según su depth.
 * Ej: un módulo (depth 0) tiene "vistas" como children.
 */
export function getChildrenLabel(depth: number): string {
  return getHierarchyLevel(depth).childLabel
}

/**
 * Detecta si un nombre es una palabra reservada válida para su nivel.
 * Global solo es válido en depth 0 (Módulo), Shared solo en depth 1 (Vista).
 */
export function isReservedName(name: string, depth: number): boolean {
  const lower = name.toLowerCase().trim()
  if (depth === 0 && lower === RESERVED_NAMES.GLOBAL.toLowerCase()) return true
  if (depth === 1 && lower === RESERVED_NAMES.SHARED.toLowerCase()) return true
  return false
}
