import { Plus, ArrowRight, X } from 'lucide-react'
import { Button } from '../ui/button'
import {
  GAP_TYPE_CONFIG,
  GAP_SEVERITY_CONFIG,
} from '../../../../shared/constants/gap-analysis.constants'
import type { GapIssue } from '../../../../shared/types/gap-analysis.types'

interface GapIssueCardProps {
  issue: GapIssue
  onDismiss?: (issueId: string) => void
  onCreateFeature?: (issue: GapIssue) => void
  onNavigate?: (featureId: string) => void
}

const CREATABLE_TYPES = new Set([
  'empty_module',
  'view_without_screens',
  'incomplete_flow',
  'missing_pattern',
])

export function GapIssueCard({ issue, onDismiss, onCreateFeature, onNavigate }: GapIssueCardProps) {
  const typeConfig = GAP_TYPE_CONFIG[issue.type]
  const severityConfig = GAP_SEVERITY_CONFIG[issue.severity]
  const canCreate = CREATABLE_TYPES.has(issue.type)

  return (
    <div className="group flex flex-col gap-1.5 p-3 rounded-md border border-border bg-card hover:bg-muted/30 transition-colors">
      {/* Row 1: severity dot + type + breadcrumb */}
      <div className="flex items-center gap-2 min-w-0">
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${severityConfig.dotClass}`}
          title={`Severidad: ${severityConfig.label}`}
        />
        <span className="text-xs font-medium text-muted-foreground shrink-0">
          {typeConfig.label}
        </span>
        <span className="text-xs text-muted-foreground/60 truncate">{issue.breadcrumb}</span>
      </div>

      {/* Row 2: message */}
      <p className="text-sm text-foreground leading-snug">{issue.message}</p>

      {/* Row 3: suggestion */}
      <p className="text-xs text-muted-foreground leading-snug">{issue.suggestion}</p>

      {/* Row 4: actions */}
      <div className="flex items-center gap-1.5 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
        {canCreate && onCreateFeature && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs gap-1"
            onClick={() => onCreateFeature(issue)}
          >
            <Plus className="w-3 h-3" />
            Crear
          </Button>
        )}
        {onNavigate && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs gap-1"
            onClick={() => onNavigate(issue.featureId)}
          >
            <ArrowRight className="w-3 h-3" />
            Ir
          </Button>
        )}
        {onDismiss && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground"
            onClick={() => onDismiss(issue.id)}
          >
            <X className="w-3 h-3" />
            Ignorar
          </Button>
        )}
      </div>
    </div>
  )
}
