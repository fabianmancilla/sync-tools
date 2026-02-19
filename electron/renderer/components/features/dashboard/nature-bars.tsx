import { NatureBadge } from '../nature-badge'
import type { NatureDistItem } from '../../../hooks/use-dashboard-data'

interface NatureBarsProps {
  distribution: NatureDistItem[]
}

// Map nature colorClass (e.g. "text-blue-500 bg-blue-500/10") → bar fill class
const NATURE_BAR_COLORS: Record<string, string> = {
  pantalla: 'bg-blue-400',
  componente: 'bg-emerald-400',
  accion: 'bg-amber-400',
  flujo: 'bg-purple-400',
  estado: 'bg-rose-400',
  regla: 'bg-slate-400',
}

export function NatureBars({ distribution }: NatureBarsProps) {
  if (distribution.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4 text-center">
        Asigna naturalezas a los elementos para ver esta distribución.
      </p>
    )
  }

  const maxCount = Math.max(...distribution.map((d) => d.count), 1)

  return (
    <div className="space-y-3">
      {distribution.map((d) => {
        const barColor = d.nature
          ? (NATURE_BAR_COLORS[d.nature] ?? 'bg-muted-foreground')
          : 'bg-muted-foreground'
        const label = d.nature ? d.config.displayNamePlural : 'Sin naturaleza'
        return (
          <div key={d.nature ?? 'none'} className="flex items-center gap-2.5">
            <NatureBadge nature={d.nature} variant="icon-only" className="shrink-0" />
            <span className="text-xs text-muted-foreground w-24 truncate" title={label}>
              {label}
            </span>
            <div
              className="flex-1 h-4 bg-secondary rounded-full overflow-hidden"
              role="meter"
              aria-valuenow={d.count}
              aria-valuemin={0}
              aria-valuemax={maxCount}
              aria-label={`${label}: ${d.count}`}
            >
              <div
                className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                style={{ width: `${(d.count / maxCount) * 100}%` }}
              />
            </div>
            <span className="text-xs font-medium text-foreground w-6 text-right tabular-nums">
              {d.count}
            </span>
          </div>
        )
      })}
    </div>
  )
}
