import { Package, LayoutDashboard, Component, Puzzle, type LucideIcon } from 'lucide-react'
import { cn } from '../../../lib/utils'
import type { FeatureStatus } from '../../../../../shared/types/feature.types'

const STATUS_COLORS: Record<FeatureStatus, string> = {
  pending: 'bg-amber-500',
  active: 'bg-blue-500',
  completed: 'bg-status-success',
  paused: 'bg-muted-foreground',
}

const STATUS_LABELS: Record<FeatureStatus, string> = {
  pending: 'Pendiente',
  active: 'Activa',
  completed: 'Completada',
  paused: 'Pausada',
}

export function StatusDot({ status, className }: { status: FeatureStatus; className?: string }) {
  return (
    <span
      className={cn('h-1.5 w-1.5 rounded-full shrink-0', STATUS_COLORS[status], className)}
      title={STATUS_LABELS[status]}
    />
  )
}

const LEVEL_ICON_MAP: Record<string, LucideIcon> = {
  Módulo: Package,
  Vista: LayoutDashboard,
  Bloque: Component,
  Elemento: Puzzle,
}

export function getLevelIcon(level: string): LucideIcon {
  return LEVEL_ICON_MAP[level] ?? Puzzle
}
