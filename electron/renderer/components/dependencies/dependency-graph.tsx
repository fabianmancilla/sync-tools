import { useMemo, useState, useCallback } from 'react'
import {
  DEPENDENCY_TYPE_CONFIG,
  DEPENDENCY_STRENGTH_CONFIG,
} from '../../../../shared/constants/dependency-analysis.constants'
import type {
  FeatureDependency,
  DependencyType,
  DependencyStrength,
} from '../../../../shared/types/dependency-analysis.types'

interface DependencyGraphProps {
  dependencies: FeatureDependency[]
  onNavigate?: (featureId: string) => void
}

interface GraphNode {
  id: string
  label: string
  x: number
  y: number
  degree: number
}

interface GraphEdge {
  source: string
  target: string
  type: DependencyType
  strength: DependencyStrength
  score: number
}

const SVG_WIDTH = 600
const SVG_HEIGHT = 400
const NODE_RADIUS_MIN = 6
const NODE_RADIUS_MAX = 16
const PADDING = 40
const ITERATIONS = 80
const REPULSION = 2000
const ATTRACTION = 0.005
const DAMPING = 0.9
const CENTER_PULL = 0.01

const STRENGTH_OPACITY: Record<DependencyStrength, number> = {
  strong: 0.8,
  moderate: 0.5,
  weak: 0.25,
}

const STRENGTH_WIDTH: Record<DependencyStrength, number> = {
  strong: 2.5,
  moderate: 1.5,
  weak: 0.75,
}

const TYPE_COLORS: Record<DependencyType, string> = {
  co_commit: '#3b82f6',
  co_change: '#8b5cf6',
  semantic: '#10b981',
}

function computeLayout(nodes: GraphNode[], edges: GraphEdge[]): GraphNode[] {
  if (nodes.length === 0) return []
  if (nodes.length === 1) return [{ ...nodes[0], x: SVG_WIDTH / 2, y: SVG_HEIGHT / 2 }]

  const positioned = nodes.map((n, i) => {
    const angle = (2 * Math.PI * i) / nodes.length
    const rx = (SVG_WIDTH - PADDING * 2) * 0.35
    const ry = (SVG_HEIGHT - PADDING * 2) * 0.35
    return {
      ...n,
      x: SVG_WIDTH / 2 + rx * Math.cos(angle),
      y: SVG_HEIGHT / 2 + ry * Math.sin(angle),
      vx: 0,
      vy: 0,
    }
  })

  const idxMap = new Map(positioned.map((n, i) => [n.id, i]))

  for (let iter = 0; iter < ITERATIONS; iter++) {
    const temp = 1 - iter / ITERATIONS

    // Repulsion between all pairs
    for (let i = 0; i < positioned.length; i++) {
      for (let j = i + 1; j < positioned.length; j++) {
        const dx = positioned[i].x - positioned[j].x
        const dy = positioned[i].y - positioned[j].y
        const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1)
        const force = (REPULSION * temp) / (dist * dist)
        const fx = (dx / dist) * force
        const fy = (dy / dist) * force
        positioned[i].vx += fx
        positioned[i].vy += fy
        positioned[j].vx -= fx
        positioned[j].vy -= fy
      }
    }

    // Attraction along edges
    for (const edge of edges) {
      const si = idxMap.get(edge.source)
      const ti = idxMap.get(edge.target)
      if (si === undefined || ti === undefined) continue
      const dx = positioned[ti].x - positioned[si].x
      const dy = positioned[ti].y - positioned[si].y
      const dist = Math.sqrt(dx * dx + dy * dy)
      const force = dist * ATTRACTION * edge.score
      const fx = (dx / Math.max(dist, 1)) * force
      const fy = (dy / Math.max(dist, 1)) * force
      positioned[si].vx += fx
      positioned[si].vy += fy
      positioned[ti].vx -= fx
      positioned[ti].vy -= fy
    }

    // Center pull
    for (const node of positioned) {
      node.vx += (SVG_WIDTH / 2 - node.x) * CENTER_PULL
      node.vy += (SVG_HEIGHT / 2 - node.y) * CENTER_PULL
    }

    // Apply velocity + damping + bounds
    for (const node of positioned) {
      node.vx *= DAMPING
      node.vy *= DAMPING
      node.x += node.vx
      node.y += node.vy
      node.x = Math.max(PADDING, Math.min(SVG_WIDTH - PADDING, node.x))
      node.y = Math.max(PADDING, Math.min(SVG_HEIGHT - PADDING, node.y))
    }
  }

  return positioned.map(({ vx: _vx, vy: _vy, ...rest }) => rest)
}

function truncateLabel(label: string, maxLen = 18): string {
  return label.length > maxLen ? label.slice(0, maxLen - 1) + '\u2026' : label
}

export function DependencyGraph({ dependencies, onNavigate }: DependencyGraphProps) {
  const [hoveredNode, setHoveredNode] = useState<string | null>(null)
  const [tooltip, setTooltip] = useState<{ x: number; y: number; node: GraphNode } | null>(null)

  const { nodes, edges } = useMemo(() => {
    const nodeMap = new Map<string, GraphNode>()
    const edgeList: GraphEdge[] = []

    for (const dep of dependencies) {
      if (!nodeMap.has(dep.sourceFeatureId)) {
        nodeMap.set(dep.sourceFeatureId, {
          id: dep.sourceFeatureId,
          label: dep.sourceName,
          x: 0,
          y: 0,
          degree: 0,
        })
      }
      if (!nodeMap.has(dep.targetFeatureId)) {
        nodeMap.set(dep.targetFeatureId, {
          id: dep.targetFeatureId,
          label: dep.targetName,
          x: 0,
          y: 0,
          degree: 0,
        })
      }
      nodeMap.get(dep.sourceFeatureId)!.degree++
      nodeMap.get(dep.targetFeatureId)!.degree++
      edgeList.push({
        source: dep.sourceFeatureId,
        target: dep.targetFeatureId,
        type: dep.type,
        strength: dep.strength,
        score: dep.score,
      })
    }

    const rawNodes = Array.from(nodeMap.values())
    const layoutNodes = computeLayout(rawNodes, edgeList)
    return { nodes: layoutNodes, edges: edgeList }
  }, [dependencies])

  const maxDegree = useMemo(() => Math.max(1, ...nodes.map((n) => n.degree)), [nodes])

  const nodeRadius = useCallback(
    (degree: number) => {
      return NODE_RADIUS_MIN + (degree / maxDegree) * (NODE_RADIUS_MAX - NODE_RADIUS_MIN)
    },
    [maxDegree]
  )

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes])

  if (dependencies.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-muted-foreground">
        Sin dependencias con los filtros seleccionados
      </div>
    )
  }

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        className="w-full h-auto bg-background rounded-md border border-border/50"
        style={{ minHeight: 300 }}
      >
        {/* Edges */}
        {edges.map((edge, i) => {
          const source = nodeMap.get(edge.source)
          const target = nodeMap.get(edge.target)
          if (!source || !target) return null
          const isHighlighted = hoveredNode === edge.source || hoveredNode === edge.target
          return (
            <line
              key={i}
              x1={source.x}
              y1={source.y}
              x2={target.x}
              y2={target.y}
              stroke={TYPE_COLORS[edge.type]}
              strokeWidth={
                isHighlighted ? STRENGTH_WIDTH[edge.strength] * 1.5 : STRENGTH_WIDTH[edge.strength]
              }
              strokeOpacity={
                isHighlighted ? 0.9 : hoveredNode ? 0.1 : STRENGTH_OPACITY[edge.strength]
              }
              className="transition-opacity duration-150"
            />
          )
        })}

        {/* Nodes */}
        {nodes.map((node) => {
          const r = nodeRadius(node.degree)
          const isHovered = hoveredNode === node.id
          const isDimmed =
            hoveredNode !== null &&
            !isHovered &&
            !edges.some(
              (e) =>
                (e.source === hoveredNode && e.target === node.id) ||
                (e.target === hoveredNode && e.source === node.id)
            )
          return (
            <g
              key={node.id}
              className="cursor-pointer"
              onMouseEnter={(e) => {
                setHoveredNode(node.id)
                const rect = (e.target as SVGElement).closest('svg')?.getBoundingClientRect()
                if (rect) {
                  const svgX = (node.x / SVG_WIDTH) * rect.width
                  const svgY = (node.y / SVG_HEIGHT) * rect.height
                  setTooltip({ x: svgX, y: svgY, node })
                }
              }}
              onMouseLeave={() => {
                setHoveredNode(null)
                setTooltip(null)
              }}
              onClick={() => onNavigate?.(node.id)}
            >
              <circle
                cx={node.x}
                cy={node.y}
                r={isHovered ? r + 2 : r}
                className={`fill-primary/80 stroke-primary transition-all duration-150 ${isDimmed ? 'opacity-20' : 'opacity-100'}`}
                strokeWidth={isHovered ? 2 : 1}
              />
              <text
                x={node.x}
                y={node.y + r + 12}
                textAnchor="middle"
                className={`fill-muted-foreground text-[9px] select-none pointer-events-none transition-opacity duration-150 ${isDimmed ? 'opacity-10' : 'opacity-70'}`}
              >
                {truncateLabel(node.label)}
              </text>
            </g>
          )
        })}
      </svg>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="absolute pointer-events-none bg-popover border border-border rounded-md px-2.5 py-1.5 shadow-md z-10 text-xs max-w-[200px]"
          style={{
            left: tooltip.x,
            top: tooltip.y - 50,
            transform: 'translateX(-50%)',
          }}
        >
          <p className="font-medium text-foreground truncate">{tooltip.node.label}</p>
          <p className="text-muted-foreground">{tooltip.node.degree} conexiones</p>
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 mt-2">
        {(['co_commit', 'co_change', 'semantic'] as const).map((type) => {
          const config = DEPENDENCY_TYPE_CONFIG[type]
          return (
            <div key={type} className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <span className={`w-3 h-0.5 inline-block rounded ${config.dotClass}`} />
              {config.label}
            </div>
          )
        })}
        <div className="w-px h-3 bg-border" />
        {(['strong', 'moderate', 'weak'] as const).map((str) => {
          const config = DEPENDENCY_STRENGTH_CONFIG[str]
          return (
            <div key={str} className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <span className={`w-1.5 h-1.5 rounded-full ${config.dotClass}`} />
              {config.label}
            </div>
          )
        })}
      </div>
    </div>
  )
}
