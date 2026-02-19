import { cn } from '../../lib/utils'
import type { DragSourceData } from '../../hooks/use-tree-drag-drop'

interface TreeDragGhostProps {
  source: DragSourceData
}

const levelColors = [
  'text-indigo-500 bg-indigo-500/10',
  'text-sky-500 bg-sky-500/10',
  'text-emerald-500 bg-emerald-500/10',
  'text-slate-500 bg-slate-500/10',
] as const

export function TreeDragGhost({ source }: TreeDragGhostProps) {
  const colorClass = levelColors[Math.min(source.depth, 3)]

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-background border border-border shadow-lg opacity-90 pointer-events-none max-w-[250px]">
      <span className={cn('text-[10px] px-1 rounded font-medium shrink-0', colorClass)}>
        {source.levelBadge}
      </span>
      <span className="text-sm font-medium truncate">{source.name}</span>
      {source.childCount > 0 && (
        <span className="text-[10px] text-muted-foreground bg-muted rounded-full px-1.5 py-0.5 shrink-0 leading-none">
          {source.childCount}
        </span>
      )}
    </div>
  )
}
