import Fuse from 'fuse.js'
import type { LucideIcon } from 'lucide-react'

export type CommandCategory = 'navigation' | 'action' | 'feature' | 'settings'

export interface Command {
  id: string
  label: string
  category: CommandCategory
  icon?: LucideIcon
  shortcut?: string
  keywords?: string[]
  action: () => void | Promise<void>
  isAvailable?: () => boolean
}

const CATEGORY_ORDER: Record<CommandCategory, number> = {
  navigation: 0,
  action: 1,
  feature: 2,
  settings: 3,
}

export const CATEGORY_LABELS: Record<CommandCategory, string> = {
  navigation: 'Navegación',
  action: 'Acciones',
  feature: 'Features',
  settings: 'Configuración',
}

class CommandRegistry {
  private commands = new Map<string, Command>()
  private listeners = new Set<() => void>()
  private fuse: Fuse<Command> | null = null
  private dirty = true
  private _snapshot: Command[] = []

  register(command: Command): () => void {
    this.commands.set(command.id, command)
    this.dirty = true
    this.rebuildSnapshot()
    this.notify()
    return () => this.unregister(command.id)
  }

  registerMany(commands: Command[]): () => void {
    for (const cmd of commands) {
      this.commands.set(cmd.id, cmd)
    }
    this.dirty = true
    this.rebuildSnapshot()
    this.notify()
    return () => {
      for (const cmd of commands) {
        this.commands.delete(cmd.id)
      }
      this.dirty = true
      this.rebuildSnapshot()
      this.notify()
    }
  }

  unregister(id: string): void {
    this.commands.delete(id)
    this.dirty = true
    this.rebuildSnapshot()
    this.notify()
  }

  /** Stable snapshot for useSyncExternalStore (same reference until commands change) */
  getSnapshot = (): Command[] => {
    return this._snapshot
  }

  getAll(): Command[] {
    return this._snapshot
  }

  search(query: string): Command[] {
    if (!query.trim()) return this._snapshot

    if (this.dirty || !this.fuse) {
      this.fuse = new Fuse(this._snapshot, {
        keys: [
          { name: 'label', weight: 0.7 },
          { name: 'keywords', weight: 0.3 },
        ],
        threshold: 0.4,
        includeScore: true,
      })
      this.dirty = false
    }

    return this.fuse.search(query).map((result) => result.item)
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private rebuildSnapshot(): void {
    this._snapshot = Array.from(this.commands.values())
      .filter((cmd) => !cmd.isAvailable || cmd.isAvailable())
      .sort((a, b) => CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category])
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener()
    }
  }
}

export const commandRegistry = new CommandRegistry()
