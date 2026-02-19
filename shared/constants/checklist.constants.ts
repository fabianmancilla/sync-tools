export const CHECKLIST_STEPS = {
  CREATE_PROJECT: 'create-project',
  ADD_MODULE: 'add-module',
  EXPLORE_LUPA: 'explore-lupa',
  TRY_COPILOT: 'try-copilot',
  IMPORT_FILE: 'import-file',
} as const

export type ChecklistStepId = (typeof CHECKLIST_STEPS)[keyof typeof CHECKLIST_STEPS]

export interface ChecklistStepConfig {
  id: ChecklistStepId
  order: number
  title: string
  description: string
}

export const CHECKLIST_STEP_CONFIGS: ChecklistStepConfig[] = [
  {
    id: 'create-project',
    order: 1,
    title: 'Crea tu primer proyecto',
    description: 'Crea un proyecto nuevo o usa el de ejemplo.',
  },
  {
    id: 'add-module',
    order: 2,
    title: 'Añade un módulo al mapa',
    description: 'Los módulos son el primer nivel de tu jerarquía.',
  },
  {
    id: 'explore-lupa',
    order: 3,
    title: 'Explora la lupa de naturalezas',
    description: 'Selecciona un nodo con hijos para ver la lupa.',
  },
  {
    id: 'try-copilot',
    order: 4,
    title: 'Prueba el copilot',
    description: 'Envía un mensaje al asistente de IA.',
  },
  {
    id: 'import-file',
    order: 5,
    title: 'Importa desde archivo',
    description: 'Importa estructura desde CSV, JSON o carpeta.',
  },
]

export const TOTAL_CHECKLIST_STEPS = CHECKLIST_STEP_CONFIGS.length
