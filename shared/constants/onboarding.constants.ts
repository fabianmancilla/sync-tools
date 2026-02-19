export const ONBOARDING_TOOLTIPS = {
  TREE_FIRST_VIEW: 'tree-first-view',
  LUPA_FIRST_NODE: 'lupa-first-node',
  NATURE_BADGE_FIRST: 'nature-badge-first',
  COPILOT_FIRST_OPEN: 'copilot-first-open',
} as const

export type OnboardingTooltipId = (typeof ONBOARDING_TOOLTIPS)[keyof typeof ONBOARDING_TOOLTIPS]

export interface OnboardingTooltipConfig {
  id: OnboardingTooltipId
  priority: number
  title: string
  message: string
}

export const ONBOARDING_TOOLTIP_CONFIGS: OnboardingTooltipConfig[] = [
  {
    id: 'tree-first-view',
    priority: 1,
    title: 'Tu mapa jerárquico',
    message:
      'Los Módulos contienen Vistas, que contienen Bloques y Elementos. Explora la estructura de tu proyecto aquí.',
  },
  {
    id: 'lupa-first-node',
    priority: 2,
    title: 'La Lupa de contenido',
    message: 'La Lupa agrupa los hijos por naturaleza. Haz click en una sección para expandirla.',
  },
  {
    id: 'nature-badge-first',
    priority: 3,
    title: 'Naturaleza del nodo',
    message:
      'La naturaleza describe qué es este nodo: Pantalla, Componente, Acción, Flujo, Estado o Regla.',
  },
  {
    id: 'copilot-first-open',
    priority: 4,
    title: 'Tu asistente Copilot',
    message:
      'El Copilot puede crear, buscar y organizar elementos por ti. Prueba: "Crea un módulo de Pagos"',
  },
]

export const ALL_ONBOARDING_IDS = ONBOARDING_TOOLTIP_CONFIGS.map((c) => c.id)
