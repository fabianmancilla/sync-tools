import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { NatureBadge } from './nature-badge'
import { NatureCardRenderer } from './nature-cards'
import type { NodeNatureConfig, NodeNature } from '../../../../shared/constants/nature.constants'
import type { LocalFeature } from '../../../../shared/types/feature.types'

interface NatureSectionProps {
  config: NodeNatureConfig
  items: LocalFeature[]
  defaultExpanded?: boolean
  onNavigate: (featureId: string) => void
}

export function NatureSection({
  config,
  items,
  defaultExpanded = true,
  onNavigate,
}: NatureSectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded)

  return (
    <div className="border border-border rounded-lg overflow-hidden shadow-sm">
      {/* Header */}
      <button
        type="button"
        className="group/section flex items-center gap-2.5 w-full px-3 py-2.5 text-left hover:bg-accent/60 transition-all duration-200"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
      >
        {expanded ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0 group-hover/section:text-foreground transition-colors" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 group-hover/section:text-foreground transition-colors" />
        )}
        <NatureBadge nature={config.key as NodeNature} variant="pill" />
        <span className="text-xs font-medium text-muted-foreground ml-auto bg-secondary px-2 py-0.5 rounded-full">
          {items.length}
        </span>
      </button>

      {/* Items list */}
      {expanded && (
        <div className="border-t border-border divide-y divide-border">
          {items.map((child) => (
            <NatureCardRenderer key={child.id} feature={child} onNavigate={onNavigate} />
          ))}
        </div>
      )}
    </div>
  )
}
