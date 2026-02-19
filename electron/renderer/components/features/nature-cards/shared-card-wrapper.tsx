import { ChevronRight } from 'lucide-react'
import { cn } from '../../../lib/utils'
import type { NodeNature } from '../../../../../shared/constants/nature.constants'
import type { LocalFeature } from '../../../../../shared/types/feature.types'

const BORDER_COLORS: Record<NodeNature, string> = {
  pantalla: 'border-l-blue-400',
  componente: 'border-l-emerald-400',
  accion: 'border-l-amber-400',
  flujo: 'border-l-purple-400',
  estado: 'border-l-rose-400',
  regla: 'border-l-slate-400',
}

export interface NatureCardProps {
  feature: LocalFeature
  onNavigate: (featureId: string) => void
}

interface SharedCardWrapperProps {
  feature: LocalFeature
  onNavigate: (featureId: string) => void
  children?: React.ReactNode
}

export function SharedCardWrapper({ feature, onNavigate, children }: SharedCardWrapperProps) {
  const nature = (feature.nature || 'componente') as NodeNature
  const borderClass = BORDER_COLORS[nature]

  return (
    <button
      className={cn(
        'group/card flex flex-col gap-1 w-full px-3 py-2.5 text-left border-l-2 rounded-r-md',
        'hover:bg-accent/60 hover:shadow-sm hover:translate-x-0.5',
        'transition-all duration-200 ease-out',
        'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary focus-visible:ring-offset-1',
        borderClass
      )}
      onClick={() => onNavigate(feature.id)}
    >
      {/* Header: nombre + status dot + chevron */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium truncate min-w-0 group-hover/card:text-primary transition-colors">
          {feature.name}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <StatusDot status={feature.status} />
          <ChevronRight className="h-3 w-3 text-muted-foreground opacity-0 group-hover/card:opacity-100 transition-opacity" />
        </div>
      </div>
      {children}
    </button>
  )
}

function StatusDot({ status }: { status: string }) {
  const config = {
    completed: { bg: 'bg-status-success', label: 'Completada' },
    active: { bg: 'bg-primary', label: 'Activa' },
    paused: { bg: 'bg-muted-foreground', label: 'Pausada' },
  }[status] ?? { bg: 'bg-muted-foreground', label: status }

  return (
    <span
      className={cn('h-2.5 w-2.5 rounded-full shrink-0 ring-2 ring-background', config.bg)}
      title={config.label}
    />
  )
}

export function ProgressBar({ progress, status }: { progress: number; status: string }) {
  if (progress <= 0) return null
  return (
    <div className="w-full h-1.5 bg-secondary rounded-full">
      <div
        className={cn(
          'h-1.5 rounded-full',
          status === 'completed' ? 'bg-status-success' : 'bg-primary'
        )}
        style={{ width: `${progress}%` }}
      />
    </div>
  )
}

export function DescriptionLine({ text }: { text?: string | null }) {
  if (!text || /^Grupo:\s+\S+/i.test(text.trim())) return null
  return (
    <p className="text-xs text-muted-foreground truncate" title={text}>
      {text}
    </p>
  )
}

export function KeywordChips({ keywords, max = 3 }: { keywords: string[]; max?: number }) {
  if (keywords.length === 0) return null
  const shown = keywords.slice(0, max)
  const remaining = keywords.length - max
  return (
    <div className="flex items-center gap-1 flex-wrap">
      {shown.map((kw) => (
        <span
          key={kw}
          className="text-[10px] px-1.5 py-0.5 bg-secondary rounded text-muted-foreground"
        >
          {kw}
        </span>
      ))}
      {remaining > 0 && <span className="text-[10px] text-muted-foreground">+{remaining}</span>}
    </div>
  )
}
