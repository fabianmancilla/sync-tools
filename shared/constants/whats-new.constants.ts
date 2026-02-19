// --- Tipos ---

export interface Announcement {
  id: string
  version: string
  date: string
  title: string
  description: string
  isMajor: boolean
  action?: {
    label: string
    route: string
    requiresProject?: boolean
  }
}

// --- Helpers ---

/** Compara dos versiones semver simples. Retorna -1, 0, o 1. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    const na = pa[i] ?? 0
    const nb = pb[i] ?? 0
    if (na > nb) return 1
    if (na < nb) return -1
  }
  return 0
}

export function getUnreadAnnouncements(lastSeenVersion: string | undefined): Announcement[] {
  if (!lastSeenVersion) return [...ANNOUNCEMENTS]
  return ANNOUNCEMENTS.filter((a) => compareVersions(a.version, lastSeenVersion) > 0)
}

export function getLatestVersion(): string {
  return ANNOUNCEMENTS.length > 0 ? ANNOUNCEMENTS[0].version : '0.0.0'
}

/** Cooldown entre auto-shows del modal (7 dias) */
export const AUTO_SHOW_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000

// --- Anuncios (mas reciente primero) ---

export const ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'import-partial',
    version: '1.0.0',
    date: '2026-02-05',
    title: 'Import con tolerancia parcial',
    description:
      'Si algunos registros fallan, el resto se importa correctamente. Descarga los errores como CSV y reintenta solo los fallidos.',
    isMajor: false,
    action: { label: 'Importar archivo', route: 'features', requiresProject: true },
  },
  {
    id: 'progress-cancel',
    version: '1.0.0',
    date: '2026-02-05',
    title: 'Progreso y cancelacion en imports',
    description:
      'Barra de progreso en tiempo real con ETA. Cancela imports largos y conserva o descarta lo procesado.',
    isMajor: false,
  },
  {
    id: 'onboarding',
    version: '1.0.0',
    date: '2026-02-01',
    title: 'Onboarding interactivo',
    description:
      'Proyecto de ejemplo, tooltips contextuales y checklist de primeros pasos para nuevos usuarios.',
    isMajor: true,
    action: { label: 'Ver checklist', route: '/projects' },
  },
  {
    id: 'copilot-tools',
    version: '1.0.0',
    date: '2026-01-20',
    title: 'Copilot con 9 herramientas',
    description:
      'El asistente IA puede crear, editar, buscar y organizar elementos de tu mapa directamente.',
    isMajor: true,
    action: { label: 'Abrir Copilot', route: '__copilot__' },
  },
  {
    id: 'command-palette',
    version: '1.0.0',
    date: '2026-01-15',
    title: 'Paleta de comandos',
    description:
      'Accede rapidamente a cualquier accion con Cmd+K. Busqueda fuzzy de comandos, navegacion y ajustes.',
    isMajor: false,
  },
  {
    id: 'drag-drop',
    version: '1.0.0',
    date: '2026-01-10',
    title: 'Arrastra y suelta en el arbol',
    description:
      'Reorganiza tu mapa del proyecto arrastrando nodos. Ctrl+Z para deshacer movimientos.',
    isMajor: true,
    action: { label: 'Probar', route: 'features', requiresProject: true },
  },
  {
    id: 'nature-framework',
    version: '1.0.0',
    date: '2026-01-05',
    title: '6 naturalezas de nodos',
    description:
      'Clasifica elementos como Pantalla, Componente, Accion, Flujo, Estado o Regla. La lupa agrupa por naturaleza.',
    isMajor: true,
    action: { label: 'Explorar', route: 'features', requiresProject: true },
  },
  {
    id: 'hierarchy',
    version: '1.0.0',
    date: '2026-01-01',
    title: 'Jerarquia de 4 niveles',
    description:
      'Modulo > Vista > Bloque > Elemento. Cada nivel tiene su rol en la estructura del proyecto.',
    isMajor: false,
  },
]
