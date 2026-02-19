import { useState, useCallback } from 'react'
import {
  Hash,
  CheckCircle2,
  Clock,
  Layers,
  PieChart,
  Shapes,
  FolderTree,
  Activity,
  AlertTriangle,
  Shield,
  Network,
  BarChart3,
  type LucideIcon,
} from 'lucide-react'
import { useDashboardData } from '../../../hooks/use-dashboard-data'
import { DashboardWidget } from './dashboard-widget'
import { StatusDonut } from './status-donut'
import { NatureBars } from './nature-bars'
import { ModuleProgress } from './module-progress'
import { ActivityFeed } from '../../activity/activity-feed'
import { GapInsightsWidget } from '../../gap-analysis'
import { RiskInsightsWidget } from '../../risk-analysis'
import { DependencyInsightsWidget } from '../../dependencies'
import { EmptyState } from '../../ui'
import type { LocalFeature } from '../../../../../shared/types/feature.types'
import type { GapIssue } from '../../../../../shared/types/gap-analysis.types'

interface ProjectDashboardProps {
  features: LocalFeature[]
  projectId: string
  projectName?: string
  onCreateFromGap?: (issue: GapIssue) => void
  onNavigateToFeature?: (featureId: string) => void
}

// --- Collapsed state persistence (same pattern as kanban-board.tsx) ---

const COLLAPSED_KEY = (projectId: string) => `dashboard-collapsed-${projectId}`

function loadCollapsed(projectId: string): Set<string> {
  try {
    const stored = localStorage.getItem(COLLAPSED_KEY(projectId))
    if (stored) return new Set(JSON.parse(stored))
  } catch {
    /* ignore */
  }
  return new Set()
}

function saveCollapsed(projectId: string, collapsed: Set<string>) {
  localStorage.setItem(COLLAPSED_KEY(projectId), JSON.stringify([...collapsed]))
}

// --- StatCard (local, replicating project-detail/index.tsx pattern) ---

interface StatCardProps {
  icon: LucideIcon
  label: string
  value: string | number
  subtext: string
  variant?: 'default' | 'success' | 'warning'
}

const VARIANT_STYLES = {
  default: { text: 'text-primary', bg: 'bg-primary/10' },
  success: { text: 'text-status-success', bg: 'bg-status-success/10' },
  warning: { text: 'text-status-warning', bg: 'bg-status-warning/10' },
}

function StatCard({ icon: Icon, label, value, subtext, variant = 'default' }: StatCardProps) {
  const style = VARIANT_STYLES[variant]
  return (
    <div className="bg-card border border-border rounded-lg p-4 hover:shadow-md transition-all duration-200">
      <div className="flex items-center gap-3 mb-2">
        <div className={`w-8 h-8 rounded-full ${style.bg} flex items-center justify-center`}>
          <Icon className={`w-4 h-4 ${style.text}`} />
        </div>
        <span className="text-sm text-muted-foreground">{label}</span>
      </div>
      <div className="text-2xl font-bold text-foreground">{value}</div>
      <div className="text-xs text-muted-foreground mt-1">{subtext}</div>
    </div>
  )
}

// --- Main Dashboard ---

export function ProjectDashboard({
  features,
  projectId,
  projectName,
  onCreateFromGap,
  onNavigateToFeature,
}: ProjectDashboardProps) {
  const data = useDashboardData(features)
  const [collapsedWidgets, setCollapsedWidgets] = useState<Set<string>>(() =>
    loadCollapsed(projectId)
  )

  const toggleWidget = useCallback(
    (widgetId: string) => {
      setCollapsedWidgets((prev) => {
        const next = new Set(prev)
        if (next.has(widgetId)) {
          next.delete(widgetId)
        } else {
          next.add(widgetId)
        }
        saveCollapsed(projectId, next)
        return next
      })
    },
    [projectId]
  )

  if (features.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <EmptyState
          icon={BarChart3}
          title="Sin datos para el dashboard"
          description="Agrega elementos al mapa del proyecto para ver métricas."
        />
      </div>
    )
  }

  const { summary } = data
  const completedPct = summary.total > 0 ? Math.round((summary.completed / summary.total) * 100) : 0

  return (
    <div className="flex-1 overflow-auto space-y-4 animate-fade-up">
      {/* Row 1: Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          icon={Hash}
          label="Total"
          value={summary.total}
          subtext={`${summary.avgProgress}% progreso prom.`}
        />
        <StatCard
          icon={CheckCircle2}
          label="Completados"
          value={summary.completed}
          subtext={`${completedPct}% del total`}
          variant="success"
        />
        <StatCard
          icon={Clock}
          label="Pendientes"
          value={summary.pending}
          subtext={`${summary.active} activos, ${summary.paused} pausados`}
        />
        <StatCard
          icon={Layers}
          label="Profundidad"
          value={summary.maxDepth}
          subtext={`${data.moduleProgress.length} módulos`}
        />
      </div>

      {/* Row 2: Status donut + Nature bars side by side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <DashboardWidget
          title="Distribución por Estado"
          icon={PieChart}
          collapsed={collapsedWidgets.has('status')}
          onToggleCollapse={() => toggleWidget('status')}
        >
          <StatusDonut distribution={data.statusDistribution} />
        </DashboardWidget>

        <DashboardWidget
          title="Distribución por Naturaleza"
          icon={Shapes}
          collapsed={collapsedWidgets.has('nature')}
          onToggleCollapse={() => toggleWidget('nature')}
        >
          <NatureBars distribution={data.natureDistribution} />
        </DashboardWidget>
      </div>

      {/* Row 3: Module progress */}
      <DashboardWidget
        title="Progreso por Módulo"
        icon={FolderTree}
        collapsed={collapsedWidgets.has('modules')}
        onToggleCollapse={() => toggleWidget('modules')}
      >
        <ModuleProgress modules={data.moduleProgress} />
      </DashboardWidget>

      {/* Row 4: Gap analysis insights */}
      <DashboardWidget
        title="Análisis de Gaps"
        icon={AlertTriangle}
        collapsed={collapsedWidgets.has('gaps')}
        onToggleCollapse={() => toggleWidget('gaps')}
      >
        <GapInsightsWidget
          projectId={projectId}
          onCreateFeature={onCreateFromGap}
          onNavigate={onNavigateToFeature}
        />
      </DashboardWidget>

      {/* Row 5: Risk analysis */}
      <DashboardWidget
        title="Análisis de Riesgo"
        icon={Shield}
        collapsed={collapsedWidgets.has('risk')}
        onToggleCollapse={() => toggleWidget('risk')}
      >
        <RiskInsightsWidget projectId={projectId} onNavigate={onNavigateToFeature} />
      </DashboardWidget>

      {/* Row 6: Dependency analysis */}
      <DashboardWidget
        title="Dependencias Inferidas"
        icon={Network}
        collapsed={collapsedWidgets.has('dependencies')}
        onToggleCollapse={() => toggleWidget('dependencies')}
      >
        <DependencyInsightsWidget projectId={projectId} onNavigate={onNavigateToFeature} />
      </DashboardWidget>

      {/* Row 7: Recent activity (reuses existing ActivityFeed) */}
      <DashboardWidget
        title="Actividad Reciente"
        icon={Activity}
        collapsed={collapsedWidgets.has('activity')}
        onToggleCollapse={() => toggleWidget('activity')}
      >
        <ActivityFeed projectId={projectId} projectName={projectName} maxItems={10} />
      </DashboardWidget>
    </div>
  )
}
