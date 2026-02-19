// Framework de Naturalezas de Nodo — Mapa del Proyecto
// Docs: docs/node-nature-framework.md

export type NodeNature = 'pantalla' | 'componente' | 'accion' | 'flujo' | 'estado' | 'regla'

export interface NodeNatureConfig {
  key: NodeNature
  displayName: string
  displayNamePlural: string
  /** Nombre del icono de lucide-react */
  icon: string
  /** Clases Tailwind para color del badge/icono */
  colorClass: string
  /** Descripción corta para tooltips */
  description: string
}

export const NODE_NATURES: Record<NodeNature, NodeNatureConfig> = {
  pantalla: {
    key: 'pantalla',
    displayName: 'Pantalla',
    displayNamePlural: 'Pantallas',
    icon: 'Monitor',
    colorClass: 'text-blue-400 bg-blue-400/10',
    description: 'Interfaz visual con la que el usuario interactúa directamente',
  },
  componente: {
    key: 'componente',
    displayName: 'Componente',
    displayNamePlural: 'Componentes',
    icon: 'Box',
    colorClass: 'text-emerald-400 bg-emerald-400/10',
    description: 'Elemento visual reutilizable dentro de una pantalla',
  },
  accion: {
    key: 'accion',
    displayName: 'Acción',
    displayNamePlural: 'Acciones',
    icon: 'Zap',
    colorClass: 'text-amber-400 bg-amber-400/10',
    description: 'Operación que el usuario puede ejecutar',
  },
  flujo: {
    key: 'flujo',
    displayName: 'Flujo',
    displayNamePlural: 'Flujos',
    icon: 'GitBranch',
    colorClass: 'text-purple-400 bg-purple-400/10',
    description: 'Secuencia de pasos para lograr un objetivo',
  },
  estado: {
    key: 'estado',
    displayName: 'Estado',
    displayNamePlural: 'Estados',
    icon: 'CircleDot',
    colorClass: 'text-rose-400 bg-rose-400/10',
    description: 'Condición en la que una entidad puede encontrarse',
  },
  regla: {
    key: 'regla',
    displayName: 'Regla',
    displayNamePlural: 'Reglas',
    icon: 'Scale',
    colorClass: 'text-slate-400 bg-slate-400/10',
    description: 'Lógica de negocio, restricción o política',
  },
}

/**
 * Obtiene config de naturaleza. NULL/undefined se trata como 'componente' (default).
 */
export function getNatureConfig(nature: NodeNature | null | undefined): NodeNatureConfig {
  if (!nature) return NODE_NATURES.componente
  return NODE_NATURES[nature] ?? NODE_NATURES.componente
}

/**
 * Todas las naturalezas como array ordenado (para selects, filtros, etc.)
 */
export function getAllNatures(): NodeNatureConfig[] {
  return Object.values(NODE_NATURES)
}

/**
 * Valida si un string es una naturaleza válida.
 */
export function isValidNature(value: string): value is NodeNature {
  return value in NODE_NATURES
}

// --- Divulgación Progresiva de Naturalezas ---

export interface NatureDiscoveryLevel {
  level: number
  /** Cantidad mínima de features para desbloquear este nivel */
  threshold: number
  /** Naturalezas disponibles en este nivel */
  natures: NodeNature[]
}

export const NATURE_DISCOVERY_LEVELS: NatureDiscoveryLevel[] = [
  { level: 0, threshold: 0, natures: ['componente'] },
  { level: 1, threshold: 5, natures: ['componente', 'pantalla', 'accion'] },
  {
    level: 2,
    threshold: 15,
    natures: ['componente', 'pantalla', 'accion', 'flujo', 'estado', 'regla'],
  },
]

export const MAX_DISCOVERY_LEVEL = NATURE_DISCOVERY_LEVELS.length - 1

/**
 * Calcula el nivel de descubrimiento basado en la cantidad de features.
 */
export function computeDiscoveryLevel(featureCount: number): number {
  let level = 0
  for (const dl of NATURE_DISCOVERY_LEVELS) {
    if (featureCount >= dl.threshold) level = dl.level
  }
  return level
}

/**
 * Retorna las naturalezas disponibles para un nivel dado.
 */
export function getNaturesForLevel(level: number): NodeNatureConfig[] {
  const clamped = Math.min(Math.max(level, 0), MAX_DISCOVERY_LEVEL)
  const dl = NATURE_DISCOVERY_LEVELS[clamped]
  return dl.natures.map((key) => NODE_NATURES[key])
}
