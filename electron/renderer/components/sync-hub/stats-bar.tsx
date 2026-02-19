import { cn } from '../../lib/utils'
import type { SyncHubStats } from '../../../../shared/types/sync-hub.types'

interface StatsBarProps {
  stats: SyncHubStats
  className?: string
}

export function StatsBar({ stats, className }: StatsBarProps) {
  return (
    <div
      className={cn(
        'flex items-center gap-4 px-4 py-2 bg-card border border-border rounded-lg text-sm',
        className
      )}
    >
      <StatItem label="Elementos" value={stats.totalFeatures} />
      <Separator />
      <StatItem
        label="Monday"
        value={stats.linkedToMonday}
        total={stats.totalFeatures}
        color="blue"
      />
      <Separator />
      <StatItem
        label="GitHub"
        value={stats.linkedToGitHub}
        total={stats.totalFeatures}
        color="purple"
      />
      <Separator />
      <StatItem label="Synced" value={stats.synced} color="green" />
      {stats.pending > 0 && (
        <>
          <Separator />
          <StatItem label="Pending" value={stats.pending} color="yellow" />
        </>
      )}
      {stats.conflicts > 0 && (
        <>
          <Separator />
          <StatItem label="Conflicts" value={stats.conflicts} color="red" />
        </>
      )}
    </div>
  )
}

interface StatItemProps {
  label: string
  value: number
  total?: number
  color?: 'default' | 'blue' | 'purple' | 'green' | 'yellow' | 'red'
}

function StatItem({ label, value, total, color = 'default' }: StatItemProps) {
  const colorClasses = {
    default: 'text-foreground',
    blue: 'text-blue-400',
    purple: 'text-purple-400',
    green: 'text-green-400',
    yellow: 'text-yellow-400',
    red: 'text-red-400',
  }

  return (
    <div className="flex items-center gap-1.5">
      <span className="text-muted-foreground">{label}:</span>
      <span className={cn('font-medium', colorClasses[color])}>
        {value}
        {total !== undefined && <span className="text-muted-foreground font-normal">/{total}</span>}
      </span>
    </div>
  )
}

function Separator() {
  return <div className="w-px h-4 bg-border" />
}
