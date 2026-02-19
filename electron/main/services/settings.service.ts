import Store from 'electron-store'
import type {
  AppSettings,
  HITLMode,
  ThemeMode,
  NotificationSettings,
  IntegrationSettings,
} from '../../../shared/types/settings.types'

export type { AppSettings, HITLMode, ThemeMode, NotificationSettings, IntegrationSettings }

const store = new Store<AppSettings>({
  name: 'sync-tools-settings',
  defaults: {
    hitlMode: 'low-confidence',
    theme: 'dark',
    notifications: {
      newChanges: true,
      syncErrors: true,
      sound: false,
    },
    integrations: {
      mondayToken: null,
      githubToken: null,
    },
    unlockAllNatures: false,
    hasSeenWelcome: false,
    tutorialProjectId: null,
    dismissedOnboardingTooltips: [],
    completedChecklistSteps: [],
    checklistDismissed: false,
    lastSeenWhatsNewVersion: undefined,
    lastWhatsNewAutoShow: undefined,
  },
})

export class SettingsService {
  static getAll(): AppSettings {
    return {
      hitlMode: store.get('hitlMode'),
      theme: store.get('theme'),
      notifications: store.get('notifications'),
      integrations: store.get('integrations'),
      unlockAllNatures: store.get('unlockAllNatures'),
      hasSeenWelcome: store.get('hasSeenWelcome'),
      tutorialProjectId: store.get('tutorialProjectId'),
      dismissedOnboardingTooltips: store.get('dismissedOnboardingTooltips'),
      completedChecklistSteps: store.get('completedChecklistSteps'),
      checklistDismissed: store.get('checklistDismissed'),
      lastSeenWhatsNewVersion: store.get('lastSeenWhatsNewVersion'),
      lastWhatsNewAutoShow: store.get('lastWhatsNewAutoShow'),
    }
  }

  static setAll(settings: Partial<AppSettings>): void {
    if (settings.hitlMode !== undefined) {
      store.set('hitlMode', settings.hitlMode)
    }
    if (settings.theme !== undefined) {
      store.set('theme', settings.theme)
    }
    if (settings.notifications !== undefined) {
      store.set('notifications', settings.notifications)
    }
    if (settings.integrations !== undefined) {
      store.set('integrations', settings.integrations)
    }
    if (settings.unlockAllNatures !== undefined) {
      store.set('unlockAllNatures', settings.unlockAllNatures)
    }
    if (settings.hasSeenWelcome !== undefined) {
      store.set('hasSeenWelcome', settings.hasSeenWelcome)
    }
    if (settings.tutorialProjectId !== undefined) {
      store.set('tutorialProjectId', settings.tutorialProjectId)
    }
    if (settings.dismissedOnboardingTooltips !== undefined) {
      store.set('dismissedOnboardingTooltips', settings.dismissedOnboardingTooltips)
    }
    if (settings.completedChecklistSteps !== undefined) {
      store.set('completedChecklistSteps', settings.completedChecklistSteps)
    }
    if (settings.checklistDismissed !== undefined) {
      store.set('checklistDismissed', settings.checklistDismissed)
    }
    if (settings.lastSeenWhatsNewVersion !== undefined) {
      store.set('lastSeenWhatsNewVersion', settings.lastSeenWhatsNewVersion)
    }
    if (settings.lastWhatsNewAutoShow !== undefined) {
      store.set('lastWhatsNewAutoShow', settings.lastWhatsNewAutoShow)
    }
  }

  // Individual getters/setters
  static getHITLMode(): HITLMode {
    return store.get('hitlMode')
  }

  static setHITLMode(mode: HITLMode): void {
    store.set('hitlMode', mode)
  }

  static getTheme(): ThemeMode {
    return store.get('theme')
  }

  static setTheme(theme: ThemeMode): void {
    store.set('theme', theme)
  }

  static getNotifications(): NotificationSettings {
    return store.get('notifications')
  }

  static setNotifications(notifications: NotificationSettings): void {
    store.set('notifications', notifications)
  }

  static getIntegrations(): IntegrationSettings {
    return store.get('integrations')
  }

  static setIntegrations(integrations: Partial<IntegrationSettings>): void {
    const current = store.get('integrations')
    store.set('integrations', { ...current, ...integrations })
  }
}
