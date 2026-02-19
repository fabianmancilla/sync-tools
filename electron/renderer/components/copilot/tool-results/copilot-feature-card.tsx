import { StickyNote, GitCommitHorizontal } from 'lucide-react'
import { cn } from '../../../lib/utils'
import { useCopilotStore } from '../../../store/copilot.store'
import { NatureBadge } from '../../features/nature-badge'
import { StatusDot } from './tool-result-shared'
import type { GetFeatureResult } from './tool-result.types'

const MAX_CHILDREN = 5
const MAX_KEYWORDS = 3

interface CopilotFeatureCardProps {
  data: GetFeatureResult
}

export function CopilotFeatureCard({ data }: CopilotFeatureCardProps) {
  const showBreadcrumb = data.breadcrumb && data.breadcrumb !== '(raiz)'
  const hasDescription = data.description && data.description.length > 0
  const hasKeywords = data.keywords && data.keywords.length > 0
  const hasChildren = data.children && data.children.length > 0
  const hasNotes = data.notes && data.notes.length > 0
  const hasFooter = hasNotes || data.commitCount > 0
  const extraChildren = hasChildren ? Math.max(0, data.children.length - MAX_CHILDREN) : 0
  const extraKeywords = hasKeywords ? Math.max(0, data.keywords.length - MAX_KEYWORDS) : 0

  const handleNavigate = (id: string) => {
    useCopilotStore.getState().setSelectedFeatureId(id)
  }

  return (
    <div className="rounded-md border border-border bg-muted/30 overflow-hidden animate-fade-up">
      {/* Main section */}
      <div className="px-3 py-2.5 space-y-2">
        {/* Breadcrumb */}
        {showBreadcrumb && (
          <div className="text-[10px] text-muted-foreground truncate">{data.breadcrumb}</div>
        )}

        {/* Name + nature + status */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleNavigate(data.id)}
            className={cn(
              'text-sm font-medium truncate min-w-0',
              'hover:text-primary cursor-pointer transition-colors',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded'
            )}
          >
            {data.name}
          </button>
          <NatureBadge nature={data.nature} variant="pill" />
          <StatusDot status={data.status} className="ml-auto" />
        </div>

        {/* Description */}
        {hasDescription && (
          <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
            {data.description}
          </p>
        )}

        {/* Progress bar */}
        {data.progress > 0 && (
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all',
                  data.status === 'completed' ? 'bg-status-success' : 'bg-primary'
                )}
                style={{ width: `${Math.min(data.progress, 100)}%` }}
              />
            </div>
            <span className="text-[10px] text-muted-foreground shrink-0">{data.progress}%</span>
          </div>
        )}

        {/* Keywords */}
        {hasKeywords && (
          <div className="flex flex-wrap gap-1">
            {data.keywords.slice(0, MAX_KEYWORDS).map((kw) => (
              <span
                key={kw}
                className="text-[10px] px-1.5 py-0.5 bg-secondary rounded text-muted-foreground"
              >
                {kw}
              </span>
            ))}
            {extraKeywords > 0 && (
              <span className="text-[10px] text-muted-foreground">+{extraKeywords}</span>
            )}
          </div>
        )}
      </div>

      {/* Children section */}
      {hasChildren && (
        <div className="border-t border-border px-3 py-2 space-y-0.5">
          {data.children.slice(0, MAX_CHILDREN).map((child) => (
            <button
              key={child.id}
              onClick={() => handleNavigate(child.id)}
              className={cn(
                'w-full flex items-center gap-1.5 py-0.5 rounded text-left',
                'hover:bg-accent/50 cursor-pointer transition-colors px-1',
                'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
              )}
            >
              <NatureBadge nature={child.nature} variant="icon-only" className="h-3 w-3" />
              <span className="text-xs truncate flex-1 min-w-0">{child.name}</span>
              <StatusDot status={child.status} />
            </button>
          ))}
          {extraChildren > 0 && (
            <div className="text-[10px] text-muted-foreground px-1 pt-0.5">
              +{extraChildren} más
            </div>
          )}
        </div>
      )}

      {/* Footer stats */}
      {hasFooter && (
        <div className="border-t border-border px-3 py-1.5 flex items-center justify-end gap-3">
          {hasNotes && (
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <StickyNote className="h-2.5 w-2.5" />
              {data.notes.length}
            </span>
          )}
          {data.commitCount > 0 && (
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <GitCommitHorizontal className="h-2.5 w-2.5" />
              {data.commitCount}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
