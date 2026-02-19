import { useState } from 'react'
import { ChevronRight, ChevronDown, Folder, FolderOpen, FileText, Layers } from 'lucide-react'
import { cn } from '../../../lib/utils'
import type { HierarchyNode } from '@shared/types/classifier.types'

interface HierarchyTreePreviewProps {
  nodes: HierarchyNode[]
  maxDepth?: number
  className?: string
  /** Modo seleccionable: callback al seleccionar un nodo */
  onSelectNode?: (path: string[]) => void
  /** Ruta actualmente seleccionada (null = todos) */
  selectedPath?: string[] | null
  /** Opción "Todos" al inicio del árbol */
  showAllOption?: { label: string; count: number }
}

export function HierarchyTreePreview({
  nodes,
  maxDepth = 4,
  className,
  onSelectNode,
  selectedPath,
  showAllOption,
}: HierarchyTreePreviewProps) {
  const isSelectable = !!onSelectNode

  return (
    <div
      className={cn(
        'rounded-lg border bg-muted/30 p-3 overflow-auto',
        !isSelectable && 'max-h-[280px]',
        className
      )}
    >
      {/* Opción "Todos" */}
      {showAllOption && onSelectNode && (
        <div
          className={cn(
            'flex items-center gap-1.5 py-1 px-1 rounded cursor-pointer transition-colors mb-1',
            selectedPath === null ? 'bg-accent border-l-2 border-primary' : 'hover:bg-accent/50'
          )}
          onClick={() => onSelectNode([])}
        >
          <Layers className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="text-sm font-medium">{showAllOption.label}</span>
          <span className="text-xs text-muted-foreground ml-auto shrink-0">
            {showAllOption.count}
          </span>
        </div>
      )}

      {nodes.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">
          No hay datos para previsualizar
        </p>
      ) : (
        <TreeNodeList
          nodes={nodes}
          level={0}
          maxDepth={maxDepth}
          parentPath={[]}
          onSelectNode={onSelectNode}
          selectedPath={selectedPath}
          isSelectable={isSelectable}
        />
      )}
    </div>
  )
}

interface TreeNodeListProps {
  nodes: HierarchyNode[]
  level: number
  maxDepth: number
  parentPath: string[]
  onSelectNode?: (path: string[]) => void
  selectedPath?: string[] | null
  isSelectable: boolean
}

function TreeNodeList({
  nodes,
  level,
  maxDepth,
  parentPath,
  onSelectNode,
  selectedPath,
  isSelectable,
}: TreeNodeListProps) {
  // En modo seleccionable, mostrar todos los nodos. En preview, limitar.
  const maxNodesPerLevel = isSelectable ? Infinity : level === 0 ? 5 : 3
  const visibleNodes = nodes.slice(0, maxNodesPerLevel)
  const hiddenCount = nodes.length - maxNodesPerLevel

  return (
    <ul className="space-y-0.5">
      {visibleNodes.map((node, idx) => (
        <TreeNode
          key={`${node.classifier}-${node.value}-${idx}`}
          node={node}
          level={level}
          maxDepth={maxDepth}
          parentPath={parentPath}
          onSelectNode={onSelectNode}
          selectedPath={selectedPath}
          isSelectable={isSelectable}
        />
      ))}
      {hiddenCount > 0 && (
        <li className="text-xs text-muted-foreground pl-6" style={{ marginLeft: level * 16 }}>
          ... y {hiddenCount} más
        </li>
      )}
    </ul>
  )
}

interface TreeNodeProps {
  node: HierarchyNode
  level: number
  maxDepth: number
  parentPath: string[]
  onSelectNode?: (path: string[]) => void
  selectedPath?: string[] | null
  isSelectable: boolean
}

function TreeNode({
  node,
  level,
  maxDepth,
  parentPath,
  onSelectNode,
  selectedPath,
  isSelectable,
}: TreeNodeProps) {
  const [expanded, setExpanded] = useState(level < 2)
  const hasChildren = node.children.length > 0
  const isLeaf = !hasChildren || level >= maxDepth - 1

  const currentPath = [...parentPath, node.value]

  // Determinar si este nodo está seleccionado
  const isSelected =
    isSelectable &&
    selectedPath !== null &&
    selectedPath !== undefined &&
    selectedPath.length === currentPath.length &&
    selectedPath.every((v, i) => v === currentPath[i])

  // Determinar si este nodo es ancestro del seleccionado
  const isAncestorOfSelected =
    isSelectable &&
    selectedPath !== null &&
    selectedPath !== undefined &&
    selectedPath.length > currentPath.length &&
    currentPath.every((v, i) => v === selectedPath[i])

  const handleRowClick = () => {
    if (isSelectable && onSelectNode) {
      // Si ya está seleccionado, deseleccionar (volver a "Todos")
      if (isSelected) {
        onSelectNode([])
      } else {
        onSelectNode(currentPath)
      }
      // También expandir si tiene hijos
      if (hasChildren && !expanded) {
        setExpanded(true)
      }
    } else {
      // Modo preview: solo expand/collapse
      if (hasChildren) setExpanded(!expanded)
    }
  }

  const handleChevronClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    setExpanded(!expanded)
  }

  return (
    <li>
      <div
        className={cn(
          'flex items-center gap-1.5 py-0.5 rounded cursor-pointer transition-colors',
          level > 0 && 'ml-4',
          isSelected
            ? 'bg-accent border-l-2 border-primary'
            : isAncestorOfSelected
              ? 'bg-accent/30'
              : 'hover:bg-accent/50'
        )}
        style={{ paddingLeft: level * 4 }}
        onClick={handleRowClick}
      >
        {/* Expand/collapse icon */}
        {hasChildren && level < maxDepth - 1 ? (
          <button
            className="shrink-0 hover:text-foreground text-muted-foreground"
            onClick={isSelectable ? handleChevronClick : undefined}
          >
            {expanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </button>
        ) : (
          <span className="w-3.5 shrink-0" />
        )}

        {/* Folder/File icon */}
        {isLeaf ? (
          <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        ) : expanded ? (
          <FolderOpen className="h-3.5 w-3.5 text-amber-500 shrink-0" />
        ) : (
          <Folder className="h-3.5 w-3.5 text-amber-500 shrink-0" />
        )}

        {/* Node value */}
        <span className={cn('text-sm truncate', isSelected && 'font-medium')}>{node.value}</span>

        {/* Feature count */}
        <span className="text-xs text-muted-foreground ml-auto shrink-0">{node.featureCount}</span>
      </div>

      {/* Children */}
      {hasChildren && expanded && level < maxDepth - 1 && (
        <TreeNodeList
          nodes={node.children}
          level={level + 1}
          maxDepth={maxDepth}
          parentPath={currentPath}
          onSelectNode={onSelectNode}
          selectedPath={selectedPath}
          isSelectable={isSelectable}
        />
      )}
    </li>
  )
}
