import { useMemo, useState } from 'react'
import { GitFork, ChevronDown } from 'lucide-react'
import { Button } from '../ui/button'
import { DependencyCard } from './dependency-card'
import type { FeatureDependency } from '../../../../shared/types/dependency-analysis.types'

interface DependencyListProps {
  dependencies: FeatureDependency[]
  currentFeatureId: string
  onNavigate?: (featureId: string) => void
  maxVisible?: number
}

export function DependencyList({
  dependencies,
  currentFeatureId,
  onNavigate,
  maxVisible = 5,
}: DependencyListProps) {
  const [expanded, setExpanded] = useState(false)

  const sorted = useMemo(() => [...dependencies].sort((a, b) => b.score - a.score), [dependencies])

  if (sorted.length === 0) return null

  const visible = expanded ? sorted : sorted.slice(0, maxVisible)
  const remaining = sorted.length - maxVisible

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
        <GitFork className="w-3.5 h-3.5" />
        Relacionados ({sorted.length})
      </label>
      <div className="space-y-1.5">
        {visible.map((dep) => (
          <DependencyCard
            key={`${dep.sourceFeatureId}-${dep.targetFeatureId}`}
            dependency={dep}
            currentFeatureId={currentFeatureId}
            onNavigate={onNavigate}
          />
        ))}
      </div>
      {remaining > 0 && !expanded && (
        <Button
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-xs gap-1 text-muted-foreground"
          onClick={() => setExpanded(true)}
        >
          <ChevronDown className="w-3 h-3" />
          Ver {remaining} más
        </Button>
      )}
    </div>
  )
}
