import { create } from 'zustand'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import {
  AUTO_SHOW_COOLDOWN_MS,
  getLatestVersion,
  getUnreadAnnouncements,
  type Announcement,
} from '../../../shared/constants/whats-new.constants'
import type { AppSettings } from '../../../shared/types/settings.types'

interface WhatsNewState {
  isLoaded: boolean
  isOpen: boolean
  lastSeenVersion: string | undefined
  lastAutoShow: string | undefined
  unreadCount: number
  unreadAnnouncements: Announcement[]

  load: () => Promise<void>
  open: () => void
  close: () => void
  markAllSeen: () => void
  shouldAutoShow: () => boolean
}

export const useWhatsNewStore = create<WhatsNewState>((set, get) => ({
  isLoaded: false,
  isOpen: false,
  lastSeenVersion: undefined,
  lastAutoShow: undefined,
  unreadCount: 0,
  unreadAnnouncements: [],

  load: async () => {
    try {
      const settings: AppSettings = await window.api.invoke(IPC_CHANNELS.SETTINGS_GET)
      const lastSeen = settings.lastSeenWhatsNewVersion
      const unread = getUnreadAnnouncements(lastSeen)
      set({
        isLoaded: true,
        lastSeenVersion: lastSeen,
        lastAutoShow: settings.lastWhatsNewAutoShow,
        unreadCount: unread.length,
        unreadAnnouncements: unread,
      })
    } catch {
      set({ isLoaded: true })
    }
  },

  open: () => set({ isOpen: true }),

  close: () => {
    set({ isOpen: false })
    get().markAllSeen()
  },

  markAllSeen: () => {
    const latest = getLatestVersion()
    if (latest === '0.0.0') return
    set({
      lastSeenVersion: latest,
      unreadCount: 0,
      unreadAnnouncements: [],
    })
    window.api
      .invoke(IPC_CHANNELS.SETTINGS_SET, {
        lastSeenWhatsNewVersion: latest,
      })
      .catch(() => {})
  },

  shouldAutoShow: () => {
    const { unreadAnnouncements, lastAutoShow } = get()
    const hasMajorUnread = unreadAnnouncements.some((a) => a.isMajor)
    if (!hasMajorUnread) return false

    if (!lastAutoShow) return true
    const elapsed = Date.now() - new Date(lastAutoShow).getTime()
    return elapsed > AUTO_SHOW_COOLDOWN_MS
  },
}))
