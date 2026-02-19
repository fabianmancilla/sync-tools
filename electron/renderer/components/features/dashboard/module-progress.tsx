import type { ModuleProgressItem } from '../../../hooks/use-dashboard-data'

interface ModuleProgressProps {
  modules: ModuleProgressItem[]
}

export function ModuleProgress({ modules }: ModuleProgressProps) {
  if (modules.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4 text-center">
        Agrega módulos al proyecto para ver el progreso.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {modules.map((mod) => (
        <div key={mod.moduleId}>
          <div className="flex justify-between text-sm mb-1.5">
            <span className="font-medium text-foreground truncate mr-2">{mod.moduleName}</span>
            <span className="text-muted-foreground shrink-0 tabular-nums">
              {mod.avgProgress}% &middot; {mod.total} elem.
            </span>
          </div>
          <div
            className="h-2.5 bg-secondary rounded-full overflow-hidden flex"
            role="meter"
            aria-valuenow={mod.avgProgress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${mod.moduleName}: ${mod.avgProgress}% progreso`}
          >
            {mod.completed > 0 && (
              <div
                className="bg-emerald-500 h-full transition-all duration-500"
                style={{ width: `${(mod.completed / mod.total) * 100}%` }}
              />
            )}
            {mod.active > 0 && (
              <div
                className="bg-primary h-full transition-all duration-500"
                style={{ width: `${(mod.active / mod.total) * 100}%` }}
              />
            )}
            {mod.pending > 0 && (
              <div
                className="bg-status-warning h-full transition-all duration-500"
                style={{ width: `${(mod.pending / mod.total) * 100}%` }}
              />
            )}
            {mod.paused > 0 && (
              <div
                className="bg-gray-400 h-full transition-all duration-500"
                style={{ width: `${(mod.paused / mod.total) * 100}%` }}
              />
            )}
          </div>
        </div>
      ))}

      {/* Legend */}
      <div className="flex items-center gap-4 pt-1">
        {(
          [
            ['bg-status-success', 'Completada'],
            ['bg-primary', 'Activa'],
            ['bg-status-warning', 'Pendiente'],
            ['bg-gray-400', 'Pausada'],
          ] as const
        ).map(([color, label]) => (
          <div key={label} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <div className={`w-2 h-2 rounded-full ${color}`} />
            {label}
          </div>
        ))}
      </div>
    </div>
  )
}
