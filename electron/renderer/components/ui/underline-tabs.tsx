import type { LucideIcon } from 'lucide-react'
import { cn } from '../../lib/utils'

export interface UnderlineTab<T extends string> {
  value: T
  label: string
  badge?: number
  icon?: LucideIcon
}

export interface UnderlineTabsProps<T extends string> {
  tabs: UnderlineTab<T>[]
  activeTab: T
  onChange: (tab: T) => void
  className?: string
}

export function UnderlineTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  className,
}: UnderlineTabsProps<T>) {
  return (
    <div className={cn('flex gap-0 border-b border-border', className)} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          role="tab"
          aria-selected={tab.value === activeTab}
          onClick={() => onChange(tab.value)}
          className={cn(
            'px-3 py-1.5 text-xs font-medium border-b-2 -mb-px transition-colors flex items-center gap-1.5',
            tab.value === activeTab
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground hover:border-muted-foreground/30'
          )}
        >
          {tab.icon && <tab.icon className="h-3.5 w-3.5" />}
          {tab.label}
          {tab.badge !== undefined && tab.badge > 0 && (
            <span className="ml-1.5 text-[10px] bg-muted text-muted-foreground rounded-full px-1.5 py-0.5 leading-none">
              {tab.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
