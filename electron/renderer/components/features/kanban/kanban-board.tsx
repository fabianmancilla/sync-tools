import { useState, useMemo, useCallback } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
} from '@dnd-kit/core'
import { KanbanColumn } from './kanban-column'
import { KanbanCardGhost } from './kanban-card'
import { KANBAN_COLUMNS } from '../../../../../shared/constants/kanban.constants'
import type { LocalFeature, FeatureStatus } from '../../../../../shared/types/feature.types'

interface KanbanBoardProps {
  features: LocalFeature[]
  parentNameMap: Record<string, string>
  selectedFeatureId: string | null
  projectId: string
  onStatusChange: (featureId: string, newStatus: FeatureStatus) => void
  onSelect: (id: string) => void
}

const COLLAPSED_STORAGE_KEY = (projectId: string) => `kanban-collapsed-${projectId}`

function loadCollapsed(projectId: string): Set<string> {
  try {
    const stored = localStorage.getItem(COLLAPSED_STORAGE_KEY(projectId))
    if (stored) return new Set(JSON.parse(stored))
  } catch {
    /* ignore */
  }
  return new Set()
}

function saveCollapsed(projectId: string, collapsed: Set<string>) {
  localStorage.setItem(COLLAPSED_STORAGE_KEY(projectId), JSON.stringify([...collapsed]))
}

export function KanbanBoard({
  features,
  parentNameMap,
  selectedFeatureId,
  projectId,
  onStatusChange,
  onSelect,
}: KanbanBoardProps) {
  const [activeFeature, setActiveFeature] = useState<LocalFeature | null>(null)
  const [collapsedColumns, setCollapsedColumns] = useState<Set<string>>(() =>
    loadCollapsed(projectId)
  )

  // Group features by status
  const featuresByStatus = useMemo(() => {
    const grouped: Record<FeatureStatus, LocalFeature[]> = {
      pending: [],
      active: [],
      completed: [],
      paused: [],
    }
    for (const feature of features) {
      const status = feature.status as FeatureStatus
      if (grouped[status]) {
        grouped[status].push(feature)
      } else {
        // Fallback for unknown status
        grouped.active.push(feature)
      }
    }
    return grouped
  }, [features])

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  )

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const feature = (event.active.data.current as { feature: LocalFeature })?.feature
    if (feature) setActiveFeature(feature)
  }, [])

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveFeature(null)
      const { active, over } = event
      if (!over) return

      const featureId = active.id as string
      const overData = over.data.current as { status?: FeatureStatus } | undefined
      const newStatus = overData?.status

      if (!newStatus) return

      // Find current feature status
      const feature = features.find((f) => f.id === featureId)
      if (!feature || feature.status === newStatus) return

      onStatusChange(featureId, newStatus)
    },
    [features, onStatusChange]
  )

  const toggleCollapse = useCallback(
    (status: string) => {
      setCollapsedColumns((prev) => {
        const next = new Set(prev)
        if (next.has(status)) next.delete(status)
        else next.add(status)
        saveCollapsed(projectId, next)
        return next
      })
    },
    [projectId]
  )

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 flex-1 min-h-0">
        {KANBAN_COLUMNS.map((col) => (
          <KanbanColumn
            key={col.status}
            config={col}
            features={featuresByStatus[col.status]}
            parentNameMap={parentNameMap}
            selectedFeatureId={selectedFeatureId}
            collapsed={collapsedColumns.has(col.status)}
            onToggleCollapse={toggleCollapse}
            onSelect={onSelect}
          />
        ))}
      </div>

      <DragOverlay dropAnimation={null}>
        {activeFeature && (
          <KanbanCardGhost feature={activeFeature} parentName={parentNameMap[activeFeature.id]} />
        )}
      </DragOverlay>
    </DndContext>
  )
}
