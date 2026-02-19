import type { LocalFeature } from '../types/feature.types'
import { getHierarchyLevel, type HierarchyLevelConfig } from '../constants/hierarchy.constants'

export interface FeatureTreeNode {
  feature: LocalFeature
  children: FeatureTreeNode[]
  depth: number
  isLeaf: boolean
  level: HierarchyLevelConfig
  /** Total de descendientes en el arbol original (se computa en buildStructuralTree) */
  totalDescendants?: number
}

/**
 * Convierte un array plano de features en un arbol recursivo.
 * Raices = features sin parentFeatureId o cuyo parent no existe en la lista.
 */
export function buildFeatureTree(features: LocalFeature[]): FeatureTreeNode[] {
  const featureMap = new Map<string, LocalFeature>()
  const childrenMap = new Map<string, LocalFeature[]>()

  for (const f of features) {
    featureMap.set(f.id, f)
    if (f.parentFeatureId) {
      const siblings = childrenMap.get(f.parentFeatureId) || []
      siblings.push(f)
      childrenMap.set(f.parentFeatureId, siblings)
    }
  }

  function buildNode(feature: LocalFeature, depth: number): FeatureTreeNode {
    const children = (childrenMap.get(feature.id) || []).map((child) => buildNode(child, depth + 1))
    return {
      feature,
      children,
      depth,
      isLeaf: children.length === 0,
      level: getHierarchyLevel(depth),
    }
  }

  const roots = features.filter((f) => !f.parentFeatureId || !featureMap.has(f.parentFeatureId))

  return roots.map((r) => buildNode(r, 0))
}

/**
 * Crea una version del arbol que solo contiene nodos estructurales (no hojas).
 * Los nodos hoja se ocultan del arbol y se muestran en la Lupa.
 * Cada nodo preserva el total de descendientes del arbol original.
 * Los nodos raiz (top-level) siempre se preservan aunque sean hojas,
 * para que el usuario pueda navegar a ellos y agregar sub-elementos.
 */
export function buildStructuralTree(tree: FeatureTreeNode[], isTopLevel = true): FeatureTreeNode[] {
  return tree
    .filter((node) => !node.isLeaf || isTopLevel)
    .map((node) => ({
      ...node,
      children: buildStructuralTree(node.children, false),
      totalDescendants: countDescendants(node),
    }))
}

/**
 * Filtra el arbol manteniendo ancestros de nodos que matchean.
 * Devuelve el arbol filtrado y los IDs que deben expandirse.
 */
export function filterTree(
  tree: FeatureTreeNode[],
  query: string
): { filtered: FeatureTreeNode[]; expandIds: Set<string> } {
  const q = query.toLowerCase().trim()
  if (!q) return { filtered: tree, expandIds: new Set() }

  const expandIds = new Set<string>()

  function matches(f: LocalFeature): boolean {
    return (
      f.name.toLowerCase().includes(q) ||
      (f.description || '').toLowerCase().includes(q) ||
      f.keywords.some((k) => k.toLowerCase().includes(q))
    )
  }

  function filterNode(node: FeatureTreeNode): FeatureTreeNode | null {
    const filteredChildren = node.children
      .map(filterNode)
      .filter((n): n is FeatureTreeNode => n !== null)

    const selfMatches = matches(node.feature)

    if (selfMatches || filteredChildren.length > 0) {
      if (filteredChildren.length > 0) {
        expandIds.add(node.feature.id)
      }
      return {
        feature: node.feature,
        children: selfMatches ? node.children : filteredChildren,
        depth: node.depth,
        isLeaf: node.isLeaf,
        level: node.level,
      }
    }
    return null
  }

  const filtered = tree.map(filterNode).filter((n): n is FeatureTreeNode => n !== null)

  return { filtered, expandIds }
}

/**
 * Cuenta el total de descendientes de un nodo (recursivo).
 */
export function countDescendants(node: FeatureTreeNode): number {
  let count = node.children.length
  for (const child of node.children) {
    count += countDescendants(child)
  }
  return count
}

/**
 * Busca un nodo en el arbol por ID (recursivo).
 */
export function findNodeInTree(tree: FeatureTreeNode[], featureId: string): FeatureTreeNode | null {
  for (const node of tree) {
    if (node.feature.id === featureId) return node
    const found = findNodeInTree(node.children, featureId)
    if (found) return found
  }
  return null
}

/**
 * Obtiene la cadena de ancestros de una feature (para breadcrumb).
 * Devuelve array de LocalFeature desde la raiz hasta el parent directo.
 */
export function getAncestorChain(features: LocalFeature[], featureId: string): LocalFeature[] {
  const featureMap = new Map(features.map((f) => [f.id, f]))
  const ancestors: LocalFeature[] = []
  const visited = new Set<string>()
  let currentId = featureMap.get(featureId)?.parentFeatureId

  while (currentId && !visited.has(currentId)) {
    visited.add(currentId)
    const parent = featureMap.get(currentId)
    if (!parent) break
    ancestors.unshift(parent)
    currentId = parent.parentFeatureId
  }

  return ancestors
}

/**
 * Obtiene todos los IDs de ancestros de una feature (para auto-expand).
 */
export function getAncestorIds(features: LocalFeature[], featureId: string): string[] {
  return getAncestorChain(features, featureId).map((f) => f.id)
}

export interface FlatTreeItem {
  node: FeatureTreeNode
  depth: number
  /** Index of this item's parent in the flat array, or -1 for root items */
  parentIndex: number
  hasChildren: boolean
}

/**
 * Aplana el arbol en una lista ordenada por DFS, incluyendo solo
 * los hijos de nodos que estan en expandedNodes.
 */
export function flattenVisibleTree(
  tree: FeatureTreeNode[],
  expandedNodes: Set<string>
): FlatTreeItem[] {
  const result: FlatTreeItem[] = []

  function walk(nodes: FeatureTreeNode[], parentIdx: number) {
    for (const node of nodes) {
      const currentIdx = result.length
      result.push({
        node,
        depth: node.depth,
        parentIndex: parentIdx,
        hasChildren: node.children.length > 0,
      })
      if (node.children.length > 0 && expandedNodes.has(node.feature.id)) {
        walk(node.children, currentIdx)
      }
    }
  }

  walk(tree, -1)
  return result
}
