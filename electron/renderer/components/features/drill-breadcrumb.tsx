import { ChevronLeft, ChevronRight, Home } from 'lucide-react'
import { getHierarchyLevel } from '../../../../shared/constants/hierarchy.constants'
import type { DrillBreadcrumbItem } from '../../hooks/use-drill-navigation'

interface DrillBreadcrumbProps {
  chain: DrillBreadcrumbItem[]
  onNavigateToLevel: (index: number) => void
  onNavigateToRoot: () => void
}

export function DrillBreadcrumb({
  chain,
  onNavigateToLevel,
  onNavigateToRoot,
}: DrillBreadcrumbProps) {
  if (chain.length === 0) return null

  return (
    <div className="flex items-center gap-1 px-3 py-2 border-b border-border/50 bg-muted/30 min-h-[36px]">
      {/* Back button */}
      <button
        onClick={() =>
          chain.length === 1 ? onNavigateToRoot() : onNavigateToLevel(chain.length - 2)
        }
        className="flex items-center justify-center h-6 w-6 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors shrink-0"
        aria-label="Volver al nivel anterior"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      {/* Root */}
      <button
        onClick={onNavigateToRoot}
        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors shrink-0"
      >
        <Home className="h-3 w-3" />
      </button>

      {/* Segments */}
      {chain.map((item, index) => {
        const level = getHierarchyLevel(item.depth)
        const isLast = index === chain.length - 1

        return (
          <div key={item.id} className="flex items-center gap-1 min-w-0">
            <ChevronRight className="h-3 w-3 text-muted-foreground/50 shrink-0" />
            {isLast ? (
              <span className="text-xs font-medium text-foreground truncate" title={item.name}>
                {item.name}
              </span>
            ) : (
              <button
                onClick={() => onNavigateToLevel(index)}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors truncate max-w-[120px]"
                title={`${level.displayName}: ${item.name}`}
              >
                {item.name}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
