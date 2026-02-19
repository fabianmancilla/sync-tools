export type HITLMode = 'disabled' | 'low-confidence' | 'always'
export type ThemeMode = 'light' | 'dark'

export interface NotificationSettings {
  newChanges: boolean
  syncErrors: boolean
  sound: boolean
}

export interface IntegrationSettings {
  mondayToken: string | null
  githubToken: string | null
}

export interface AppSettings {
  hitlMode: HITLMode
  theme: ThemeMode
  notifications: NotificationSettings
  integrations: IntegrationSettings
  /** Desbloquear todas las naturalezas globalmente (override de divulgación progresiva) */
  unlockAllNatures?: boolean
  /** true una vez que el usuario elige opción en welcome dialog */
  hasSeenWelcome?: boolean
  /** ID del proyecto tutorial creado, null si fue eliminado */
  tutorialProjectId?: string | null
  /** IDs de tooltips de onboarding descartados por el usuario */
  dismissedOnboardingTooltips?: string[]
  /** Pasos completados del checklist de primeros pasos */
  completedChecklistSteps?: string[]
  /** true cuando el usuario descarta el checklist (saltar o completar) */
  checklistDismissed?: boolean
  /** Version mas reciente de anuncios vista por el usuario */
  lastSeenWhatsNewVersion?: string
  /** Fecha ISO del ultimo auto-show del modal de novedades */
  lastWhatsNewAutoShow?: string
}
