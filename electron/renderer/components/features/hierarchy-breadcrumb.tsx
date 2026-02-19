import { ChevronRight } from 'lucide-react'
import { HelpIcon } from '../ui/help-icon'
import { getHierarchyLevel } from '../../../../shared/constants/hierarchy.constants'

interface BreadcrumbAncestor {
  id: string
  name: string
}

interface HierarchyBreadcrumbProps {
  ancestors: BreadcrumbAncestor[]
  currentName: string
  onNavigate: (id: string) => void
}

export function HierarchyBreadcrumb({
  ancestors,
  currentName,
  onNavigate,
}: HierarchyBreadcrumbProps) {
  if (ancestors.length === 0) return null

  return (
    <nav
      className="flex items-center gap-1 text-xs text-muted-foreground flex-wrap"
      aria-label="Jerarquía"
    >
      {ancestors.map((ancestor, i) => (
        <span key={ancestor.id} className="flex items-center gap-1">
          <span className="text-[10px] opacity-60">{getHierarchyLevel(i).displayName}</span>
          <button
            className="hover:text-primary transition-colors truncate max-w-[120px]"
            onClick={() => onNavigate(ancestor.id)}
            title={ancestor.name}
          >
            {ancestor.name}
          </button>
          <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
        </span>
      ))}
      <span className="font-medium text-foreground truncate inline-flex items-center gap-1">
        <span className="text-[10px] font-normal opacity-60">
          {getHierarchyLevel(ancestors.length).displayName}
        </span>
        {currentName}
        <HelpIcon
          title="Niveles de jerarquía"
          description="Los niveles (Módulo → Vista → Bloque → Elemento) se determinan automáticamente por la profundidad en el árbol."
          size="sm"
        />
      </span>
    </nav>
  )
}
