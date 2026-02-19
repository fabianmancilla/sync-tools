import { useMemo, useState, lazy, Suspense } from 'react'
import { Activity, FileText, Filter } from 'lucide-react'
import { useActivityFeed } from '../../hooks/use-activity-feed'
import type { ActivityFeedFilters } from '../../hooks/use-activity-feed'
import { EmptyState, LoadingSpinner } from '../ui'
import { Button } from '../ui'
import { ActivityEventItem } from './activity-event-item'
const ChangelogDialog = lazy(() =>
  import('./changelog-dialog').then((m) => ({ default: m.ChangelogDialog }))
)
import type { ActivityActionType } from '../../../../shared/types/activity.types'
import {
  ACTIVITY_ACTION_LABELS,
  ACTIVITY_ACTION_CONFIG,
} from '../../../../shared/constants/activity.constants'

const FILTERABLE_TYPES: ActivityActionType[] = [
  'feature_created',
  'feature_updated',
  'feature_deleted',
  'feature_moved',
  'status_changed',
  'nature_changed',
  'import_completed',
  'bulk_delete',
]

interface ActivityFeedProps {
  projectId: string | null | undefined
  projectName?: string
  maxItems?: number
  onNavigateToFeature?: (featureId: string) => void
}

export function ActivityFeed({
  projectId,
  projectName,
  maxItems,
  onNavigateToFeature,
}: ActivityFeedProps) {
  const pageSize = maxItems ?? 20
  const [selectedTypes, setSelectedTypes] = useState<ActivityActionType[]>([])
  const [showFilters, setShowFilters] = useState(false)
  const [showChangelog, setShowChangelog] = useState(false)

  const filters = useMemo<ActivityFeedFilters | undefined>(() => {
    if (selectedTypes.length === 0) return undefined
    return { actionTypes: selectedTypes }
  }, [selectedTypes])

  const { events, total, isLoading, hasMore, loadMore } = useActivityFeed(
    projectId,
    pageSize,
    filters
  )

  const toggleType = (type: ActivityActionType) => {
    setSelectedTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    )
  }

  const displayEvents = maxItems ? events.slice(0, maxItems) : events
  const showLoadMore = maxItems ? events.length > maxItems || hasMore : hasMore

  if (isLoading && events.length === 0) {
    return (
      <div className="bg-card border border-border rounded-lg p-6">
        <h2 className="text-lg font-semibold mb-4">Actividad Reciente</h2>
        <div className="flex justify-center py-8">
          <LoadingSpinner size="md" />
        </div>
      </div>
    )
  }

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Actividad Reciente</h2>
        <div className="flex items-center gap-2">
          {total > 0 && (
            <Button
              variant={showFilters ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setShowFilters((prev) => !prev)}
              className="h-7 text-xs"
              title="Filtrar por tipo"
            >
              <Filter className="h-3.5 w-3.5" />
              {selectedTypes.length > 0 && <span className="ml-1">{selectedTypes.length}</span>}
            </Button>
          )}
          {projectName && projectId && total > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowChangelog(true)}
              className="h-7 text-xs"
            >
              <FileText className="h-3.5 w-3.5 mr-1.5" />
              Changelog
            </Button>
          )}
          {total > 0 && (
            <span className="text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">
              {total}
            </span>
          )}
        </div>
      </div>

      {showFilters && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {FILTERABLE_TYPES.map((type) => {
            const isActive = selectedTypes.includes(type)
            const config = ACTIVITY_ACTION_CONFIG[type]
            return (
              <button
                key={type}
                onClick={() => toggleType(type)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs transition-colors border ${
                  isActive
                    ? 'bg-muted border-border text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${config.dotClass}`} />
                {ACTIVITY_ACTION_LABELS[type]}
              </button>
            )
          })}
          {selectedTypes.length > 0 && (
            <button
              onClick={() => setSelectedTypes([])}
              className="text-xs text-muted-foreground hover:text-foreground px-1.5 py-0.5"
            >
              Limpiar
            </button>
          )}
        </div>
      )}

      {displayEvents.length > 0 ? (
        <div>
          {displayEvents.map((event, i) => (
            <ActivityEventItem
              key={event.id}
              event={event}
              isLast={i === displayEvents.length - 1}
              onNavigate={onNavigateToFeature}
            />
          ))}

          {showLoadMore && (
            <button
              onClick={loadMore}
              disabled={isLoading}
              className="mt-3 w-full text-sm text-muted-foreground hover:text-foreground transition-colors py-2 border border-border rounded-md hover:bg-muted/50 disabled:opacity-50"
            >
              {isLoading ? 'Cargando...' : 'Cargar más'}
            </button>
          )}
        </div>
      ) : (
        <EmptyState
          icon={Activity}
          title="Sin actividad"
          description="Los cambios en el mapa del proyecto aparecerán aquí."
          size="sm"
        />
      )}

      {projectName && projectId && (
        <Suspense fallback={null}>
          <ChangelogDialog
            open={showChangelog}
            onOpenChange={setShowChangelog}
            projectId={projectId}
            projectName={projectName}
          />
        </Suspense>
      )}
    </div>
  )
}
