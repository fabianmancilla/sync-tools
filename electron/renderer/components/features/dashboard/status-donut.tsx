import type { StatusDistItem } from '../../../hooks/use-dashboard-data'

interface StatusDonutProps {
  distribution: StatusDistItem[]
}

const RADIUS = 38
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export function StatusDonut({ distribution }: StatusDonutProps) {
  const total = distribution.reduce((sum, d) => sum + d.count, 0)

  if (total === 0) {
    return (
      <div className="flex items-center justify-center py-4">
        <div className="relative">
          <svg
            viewBox="0 0 100 100"
            className="w-28 h-28"
            role="img"
            aria-label="Sin datos de estado"
          >
            <circle
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth="10"
              className="text-muted/30"
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">
            Sin datos
          </span>
        </div>
      </div>
    )
  }

  // Build segments
  let offset = 0
  const segments = distribution
    .filter((d) => d.count > 0)
    .map((d) => {
      const dashLength = (d.count / total) * CIRCUMFERENCE
      const seg = { ...d, dashLength, offset }
      offset += dashLength
      return seg
    })

  return (
    <div className="flex items-center gap-6">
      <div className="relative shrink-0">
        <svg
          viewBox="0 0 100 100"
          className="w-28 h-28"
          role="img"
          aria-label={`Distribución por estado: ${distribution.map((d) => `${d.label} ${d.count}`).join(', ')}`}
        >
          {segments.map((seg) => (
            <circle
              key={seg.status}
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              stroke={seg.color}
              strokeWidth="10"
              strokeDasharray={`${seg.dashLength} ${CIRCUMFERENCE - seg.dashLength}`}
              strokeDashoffset={-seg.offset}
              strokeLinecap="butt"
              transform="rotate(-90 50 50)"
              className="transition-all duration-500"
            />
          ))}
        </svg>
        <span className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-bold text-foreground">{total}</span>
          <span className="text-[10px] text-muted-foreground">total</span>
        </span>
      </div>

      <div className="space-y-2 min-w-0">
        {distribution.map((d) => (
          <div key={d.status} className="flex items-center gap-2 text-sm">
            <div
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: d.color }}
            />
            <span className="text-muted-foreground truncate">{d.label}</span>
            <span className="font-medium text-foreground ml-auto tabular-nums">{d.count}</span>
            <span className="text-xs text-muted-foreground w-8 text-right tabular-nums">
              {d.pct}%
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
