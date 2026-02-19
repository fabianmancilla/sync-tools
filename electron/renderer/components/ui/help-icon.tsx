import { HelpCircle } from 'lucide-react'
import { Tooltip, TooltipTrigger, TooltipContent } from './tooltip'
import { cn } from '../../lib/utils'

export interface HelpIconProps {
  title?: string
  description: string
  hidden?: boolean
  size?: 'sm' | 'md'
  className?: string
}

const sizeClasses = {
  sm: 'w-3 h-3',
  md: 'w-3.5 h-3.5',
}

export function HelpIcon({ title, description, hidden, size = 'sm', className }: HelpIconProps) {
  if (hidden) return null

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn(
            'inline-flex items-center justify-center rounded-full',
            'text-muted-foreground/40 hover:text-muted-foreground/70',
            'transition-colors duration-150',
            'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
            className
          )}
          aria-label={title ?? 'Ayuda'}
        >
          <HelpCircle className={sizeClasses[size]} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" align="start" className="max-w-[280px] px-3 py-2">
        {title && <p className="font-medium text-xs text-popover-foreground mb-0.5">{title}</p>}
        <p className="text-xs text-popover-foreground/80 leading-relaxed">{description}</p>
      </TooltipContent>
    </Tooltip>
  )
}
