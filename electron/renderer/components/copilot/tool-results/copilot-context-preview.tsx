import { FileText, ArrowRight } from 'lucide-react'
import { cn } from '../../../lib/utils'
import { useCopilotStore } from '../../../store/copilot.store'
import { NatureBadge } from '../../features/nature-badge'
import { StatusDot, getLevelIcon } from './tool-result-shared'
import type { GenerateDescriptionResult } from './tool-result.types'

interface CopilotContextPreviewProps {
  data: GenerateDescriptionResult
}

export function CopilotContextPreview({ data }: CopilotContextPreviewProps) {
  const { element, breadcrumb, siblings, children } = data
  const hasBreadcrumb = breadcrumb && breadcrumb.length > 0
  const hasSiblings = siblings && siblings.length > 0
  const hasChildren = children && children.length > 0

  const handleNavigate = () => {
    useCopilotStore.getState().setSelectedFeatureId(element.id)
  }

  return (
    <div className="rounded-md border border-border bg-muted/30 overflow-hidden animate-fade-up">
      {/* Header: element being described */}
      <div className="px-3 py-2.5 border-b border-border">
        <div className="flex items-center gap-1 text-[10px] text-muted-foreground mb-1">
          <FileText className="h-3 w-3" />
          <span>Contexto para descripción</span>
        </div>
        <button
          onClick={handleNavigate}
          className={cn(
            'flex items-center gap-2 text-sm font-medium',
            'hover:text-primary cursor-pointer transition-colors',
            'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded'
          )}
        >
          {element.name}
          <NatureBadge nature={element.nature} variant="pill" />
          <StatusDot status={element.status} />
        </button>
      </div>

      {/* Breadcrumb path */}
      {hasBreadcrumb && (
        <div className="px-3 py-2 border-b border-border/50">
          <div className="text-[10px] text-muted-foreground mb-1 font-medium">Ubicación</div>
          <div className="flex items-center gap-1 flex-wrap">
            {breadcrumb.map((crumb, i) => {
              const LvlIcon = getLevelIcon(crumb.level)
              return (
                <span key={i} className="flex items-center gap-1">
                  {i > 0 && <ArrowRight className="h-2.5 w-2.5 text-muted-foreground/50" />}
                  <LvlIcon className="h-3 w-3 text-muted-foreground" />
                  <span className="text-[11px]">{crumb.name}</span>
                </span>
              )
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 divide-x divide-border/50">
        {/* Siblings */}
        {hasSiblings && (
          <div className="px-3 py-2">
            <div className="text-[10px] text-muted-foreground mb-1 font-medium">
              Hermanos ({siblings.length})
            </div>
            <div className="space-y-0.5">
              {siblings.slice(0, 4).map((s, i) => (
                <div key={i} className="flex items-center gap-1">
                  <NatureBadge nature={s.nature} variant="icon-only" className="h-2.5 w-2.5" />
                  <span className="text-[11px] truncate">{s.name}</span>
                </div>
              ))}
              {siblings.length > 4 && (
                <span className="text-[10px] text-muted-foreground">
                  +{siblings.length - 4} más
                </span>
              )}
            </div>
          </div>
        )}

        {/* Children */}
        {hasChildren && (
          <div className="px-3 py-2">
            <div className="text-[10px] text-muted-foreground mb-1 font-medium">
              Hijos ({children.length})
            </div>
            <div className="space-y-0.5">
              {children.slice(0, 4).map((c, i) => (
                <div key={i} className="flex items-center gap-1">
                  <NatureBadge nature={c.nature} variant="icon-only" className="h-2.5 w-2.5" />
                  <span className="text-[11px] truncate">{c.name}</span>
                </div>
              ))}
              {children.length > 4 && (
                <span className="text-[10px] text-muted-foreground">
                  +{children.length - 4} más
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
