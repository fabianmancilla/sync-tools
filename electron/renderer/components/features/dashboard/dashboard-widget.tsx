import { ChevronRight, ChevronDown, type LucideIcon } from 'lucide-react'

interface DashboardWidgetProps {
  title: string
  icon: LucideIcon
  collapsed: boolean
  onToggleCollapse: () => void
  children: React.ReactNode
  className?: string
}

export function DashboardWidget({
  title,
  icon: Icon,
  collapsed,
  onToggleCollapse,
  children,
  className,
}: DashboardWidgetProps) {
  return (
    <div
      className={`bg-card border border-border/40 shadow-sm rounded-lg overflow-hidden ${className ?? ''}`}
    >
      <button
        className="w-full flex items-center gap-2.5 px-4 py-3 text-left hover:bg-muted/50 transition-colors"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
      >
        {collapsed ? (
          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
        )}
        <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
        <span className="text-sm font-medium text-foreground">{title}</span>
      </button>
      {!collapsed && <div className="px-4 pb-4">{children}</div>}
    </div>
  )
}
