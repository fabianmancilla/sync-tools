import { Columns3, BarChart3 } from 'lucide-react'
import { EmptyState } from '../ui'

export function KanbanPlaceholder() {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <EmptyState
        icon={Columns3}
        title="Vista Kanban"
        description="Visualiza y organiza elementos por estado en columnas. En desarrollo."
      />
    </div>
  )
}

export function DashboardPlaceholder() {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <EmptyState
        icon={BarChart3}
        title="Vista Dashboard"
        description="Métricas y resumen visual del proyecto. En desarrollo."
      />
    </div>
  )
}
