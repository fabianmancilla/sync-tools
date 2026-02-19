import type { LucideIcon } from 'lucide-react'
import { cn } from '../../lib/utils'

export interface SegmentedControlOption<T extends string> {
  value: T
  label: string
  icon?: LucideIcon
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentedControlOption<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      className={cn(
        'inline-flex items-center rounded-md border border-border bg-muted p-0.5',
        className
      )}
      role="tablist"
    >
      {options.map((option) => {
        const Icon = option.icon
        const isActive = option.value === value
        return (
          <button
            key={option.value}
            role="tab"
            aria-selected={isActive}
            className={cn(
              'px-3 py-1 text-xs font-medium rounded-sm transition-all inline-flex items-center gap-1',
              isActive
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
            onClick={() => onChange(option.value)}
          >
            {Icon && <Icon className="h-3 w-3" />}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
