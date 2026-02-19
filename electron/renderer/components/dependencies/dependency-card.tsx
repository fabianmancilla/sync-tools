import { ArrowRight } from 'lucide-react'
import { Button } from '../ui/button'
import {
  DEPENDENCY_TYPE_CONFIG,
  DEPENDENCY_STRENGTH_CONFIG,
} from '../../../../shared/constants/dependency-analysis.constants'
import type { FeatureDependency } from '../../../../shared/types/dependency-analysis.types'

interface DependencyCardProps {
  dependency: FeatureDependency
  currentFeatureId?: string
  onNavigate?: (featureId: string) => void
  showBothNames?: boolean
}

function getEvidenceText(dep: FeatureDependency): string {
  const parts: string[] = []
  if (dep.evidence.sharedCommits) {
    parts.push(`${dep.evidence.sharedCommits} commits compartidos`)
  }
  if (dep.evidence.coChangeCount) {
    parts.push(`${dep.evidence.coChangeCount} co-cambios`)
  }
  if (dep.evidence.sharedKeywords?.length) {
    parts.push(`keywords: ${dep.evidence.sharedKeywords.slice(0, 3).join(', ')}`)
  }
  if (dep.evidence.reason) {
    return dep.evidence.reason
  }
  return parts.join(' · ') || ''
}

export function DependencyCard({
  dependency,
  currentFeatureId,
  onNavigate,
  showBothNames,
}: DependencyCardProps) {
  const typeConfig = DEPENDENCY_TYPE_CONFIG[dependency.type]
  const strengthConfig = DEPENDENCY_STRENGTH_CONFIG[dependency.strength]

  const isSource = currentFeatureId === dependency.sourceFeatureId
  const relatedId = isSource ? dependency.targetFeatureId : dependency.sourceFeatureId
  const relatedName = isSource ? dependency.targetName : dependency.sourceName
  const evidenceText = getEvidenceText(dependency)
  const scorePercent = Math.round(dependency.score * 100)

  return (
    <div className="group flex flex-col gap-1 p-2.5 rounded-md border border-border bg-card hover:bg-muted/30 transition-colors">
      {/* Row 1: strength dot + related name + type badge + score */}
      <div className="flex items-center gap-2 min-w-0">
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${strengthConfig.dotClass}`}
          title={`Fuerza: ${strengthConfig.label}`}
        />
        {showBothNames ? (
          <span className="text-sm text-foreground truncate min-w-0">
            {dependency.sourceName}
            <span className="text-muted-foreground mx-1.5">&harr;</span>
            {dependency.targetName}
          </span>
        ) : (
          <button
            className="text-sm text-foreground hover:text-primary truncate min-w-0 text-left transition-colors"
            onClick={() => onNavigate?.(relatedId)}
            title={relatedName}
          >
            {relatedName}
          </button>
        )}
        <span
          className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full shrink-0 ${typeConfig.colorClass} bg-muted`}
        >
          {typeConfig.label}
        </span>
        <span className="text-[10px] text-muted-foreground shrink-0 ml-auto">{scorePercent}%</span>
      </div>

      {/* Row 2: evidence text */}
      {evidenceText && (
        <p className="text-xs text-muted-foreground leading-snug pl-4">{evidenceText}</p>
      )}

      {/* Row 3: navigate action (only when showBothNames, visible on hover) */}
      {showBothNames && onNavigate && (
        <div className="flex items-center gap-1.5 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity pl-4">
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs gap-1"
            onClick={() => onNavigate(dependency.sourceFeatureId)}
          >
            <ArrowRight className="w-3 h-3" />
            {dependency.sourceName}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs gap-1"
            onClick={() => onNavigate(dependency.targetFeatureId)}
          >
            <ArrowRight className="w-3 h-3" />
            {dependency.targetName}
          </Button>
        </div>
      )}
    </div>
  )
}
