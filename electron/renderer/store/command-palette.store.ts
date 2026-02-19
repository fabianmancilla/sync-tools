import { create } from 'zustand'

const STORAGE_KEY = 'command-palette-recent'
const MAX_RECENT = 5

function loadRecent(): string[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

interface CommandPaletteState {
  isOpen: boolean
  query: string
  recentCommandIds: string[]

  open: () => void
  close: () => void
  toggle: () => void
  setQuery: (q: string) => void
  addRecent: (commandId: string) => void
}

export const useCommandPaletteStore = create<CommandPaletteState>((set, get) => ({
  isOpen: false,
  query: '',
  recentCommandIds: loadRecent(),

  open: () => set({ isOpen: true, query: '' }),
  close: () => set({ isOpen: false, query: '' }),
  toggle: () => {
    const { isOpen } = get()
    set({ isOpen: !isOpen, query: '' })
  },
  setQuery: (query) => set({ query }),
  addRecent: (commandId) => {
    const { recentCommandIds } = get()
    const filtered = recentCommandIds.filter((id) => id !== commandId)
    const updated = [commandId, ...filtered].slice(0, MAX_RECENT)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    set({ recentCommandIds: updated })
  },
}))
