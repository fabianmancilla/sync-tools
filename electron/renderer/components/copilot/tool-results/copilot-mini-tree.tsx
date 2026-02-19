import { cn } from '../../../lib/utils'
import { useCopilotStore } from '../../../store/copilot.store'
import { NatureBadge } from '../../features/nature-badge'
import { StatusDot, getLevelIcon } from './tool-result-shared'
import type { BranchNode, GetBranchResult } from './tool-result.types'

interface CopilotMiniTreeProps {
  data: GetBranchResult
}

function MiniTreeNode({ node, depth }: { node: BranchNode; depth: number }) {
  const LevelIcon = getLevelIcon(node.level)
  const renderedChildren = node.children ?? []
  const truncatedCount = node.childCount - renderedChildren.length

  const handleClick = () => {
    useCopilotStore.getState().setSelectedFeatureId(node.id)
  }

  return (
    <div role="treeitem" aria-label={node.name}>
      <button
        onClick={handleClick}
        className={cn(
          'w-full flex items-center gap-1.5 py-1 px-2 rounded text-left',
          'hover:bg-accent/50 cursor-pointer transition-colors',
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
        )}
        style={{ paddingLeft: Math.min(depth, 4) * 12 + 8 }}
      >
        <LevelIcon className="h-3 w-3 shrink-0 text-muted-foreground" />
        <span className="text-xs truncate flex-1 min-w-0">{node.name}</span>
        {node.nature && (
          <NatureBadge nature={node.nature} variant="icon-only" className="h-3 w-3" />
        )}
        <StatusDot status={node.status} />
      </button>

      {renderedChildren.length > 0 && (
        <div role="group">
          {renderedChildren.map((child) => (
            <MiniTreeNode key={child.id} node={child} depth={depth + 1} />
          ))}
        </div>
      )}

      {truncatedCount > 0 && (
        <div
          className="text-[10px] text-muted-foreground py-0.5"
          style={{ paddingLeft: Math.min(depth + 1, 4) * 12 + 8 }}
        >
          +{truncatedCount} más
        </div>
      )}
    </div>
  )
}

export function CopilotMiniTree({ data }: CopilotMiniTreeProps) {
  const showBreadcrumb = data.breadcrumb && data.breadcrumb !== '(raiz)'

  return (
    <div className="rounded-md border border-border bg-muted/30 overflow-hidden animate-fade-up">
      {/* Header */}
      {(showBreadcrumb || data.totalDescendants > 0) && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-border">
          {showBreadcrumb && (
            <span className="text-[10px] text-muted-foreground truncate">{data.breadcrumb}</span>
          )}
          {data.totalDescendants > 0 && (
            <span className="text-[10px] text-muted-foreground bg-muted rounded-full px-1.5 py-0.5 shrink-0">
              {data.totalDescendants}
            </span>
          )}
        </div>
      )}

      {/* Tree */}
      <div role="tree" aria-label="Árbol de elementos" className="py-1">
        <MiniTreeNode node={data.root} depth={0} />
      </div>
    </div>
  )
}
