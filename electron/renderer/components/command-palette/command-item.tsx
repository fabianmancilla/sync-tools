import { forwardRef } from 'react'
import { cn } from '../../lib/utils'
import type { Command } from '../../lib/command-registry'

interface CommandItemProps {
  command: Command
  isSelected: boolean
  onSelect: (command: Command) => void
  onHover: () => void
}

export const CommandItem = forwardRef<HTMLButtonElement, CommandItemProps>(function CommandItem(
  { command, isSelected, onSelect, onHover },
  ref
) {
  const Icon = command.icon

  return (
    <button
      ref={ref}
      className={cn(
        'w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg text-left transition-colors',
        isSelected ? 'bg-accent text-accent-foreground' : 'text-foreground hover:bg-accent/50'
      )}
      onClick={() => onSelect(command)}
      onMouseEnter={onHover}
      role="option"
      aria-selected={isSelected}
    >
      {Icon && <Icon className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />}
      <span className="flex-1 truncate">{command.label}</span>
      {command.shortcut && (
        <kbd className="ml-auto shrink-0 text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded font-mono">
          {command.shortcut}
        </kbd>
      )}
    </button>
  )
})
