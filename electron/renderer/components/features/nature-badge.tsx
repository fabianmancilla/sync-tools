import { Monitor, Box, Zap, GitBranch, CircleDot, Scale, type LucideIcon } from 'lucide-react'
import { cn } from '../../lib/utils'
import { getNatureConfig, type NodeNature } from '../../../../shared/constants/nature.constants'

const NATURE_ICONS: Record<string, LucideIcon> = {
  Monitor,
  Box,
  Zap,
  GitBranch,
  CircleDot,
  Scale,
}

interface NatureBadgeProps {
  nature: NodeNature | null | undefined
  variant?: 'icon-only' | 'pill'
  className?: string
}

export function NatureBadge({ nature, variant = 'pill', className }: NatureBadgeProps) {
  const config = getNatureConfig(nature)
  const Icon = NATURE_ICONS[config.icon]
  if (!Icon) return null

  if (variant === 'icon-only') {
    return (
      <span
        className={cn('shrink-0', config.colorClass.split(' ')[0], className)}
        title={config.displayName}
        aria-label={`Naturaleza: ${config.displayName}`}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    )
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded-md font-medium',
        config.colorClass,
        className
      )}
      title={config.description}
    >
      <Icon className="h-3 w-3" />
      {config.displayName}
    </span>
  )
}
