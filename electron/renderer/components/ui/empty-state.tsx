import type { LucideIcon } from 'lucide-react'
import { cn } from '../../lib/utils'
import { Button } from './button'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description?: string
  action?: { label: string; onClick: () => void }
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizeConfig = {
  sm: { icon: 'w-8 h-8', title: 'text-sm', desc: 'text-xs', gap: 'gap-2', py: 'py-6' },
  md: { icon: 'w-10 h-10', title: 'text-base', desc: 'text-sm', gap: 'gap-3', py: 'py-10' },
  lg: { icon: 'w-12 h-12', title: 'text-lg', desc: 'text-sm', gap: 'gap-4', py: 'py-16' },
}

function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  size = 'md',
  className,
}: EmptyStateProps) {
  const s = sizeConfig[size]

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        s.gap,
        s.py,
        className
      )}
    >
      <div className="rounded-full bg-primary/10 p-3">
        <Icon className={cn(s.icon, 'text-primary/40')} aria-hidden="true" />
      </div>
      <h3 className={cn(s.title, 'font-medium text-foreground')}>{title}</h3>
      {description && <p className={cn(s.desc, 'text-muted-foreground max-w-sm')}>{description}</p>}
      {action && (
        <Button variant="outline" size="sm" onClick={action.onClick} className="mt-2">
          {action.label}
        </Button>
      )}
    </div>
  )
}

export { EmptyState }
export type { EmptyStateProps }
