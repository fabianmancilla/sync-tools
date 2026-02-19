import type { FeatureTreeNode } from './feature-tree'

/**
 * Computa el progreso agregado de cada nodo como promedio de sus descendientes.
 * Hojas: progreso propio (status completed = 100).
 * Nodos padres: promedio recursivo de hijos.
 */
export function computeAggregateProgress(tree: FeatureTreeNode[]): Record<string, number> {
  const result: Record<string, number> = {}

  function compute(node: FeatureTreeNode): number {
    if (node.feature.status === 'completed') {
      result[node.feature.id] = 100
      return 100
    }
    if (node.children.length === 0) {
      const p = node.feature.progress
      result[node.feature.id] = p
      return p
    }
    const childProgresses = node.children.map((c) => compute(c))
    const avg = Math.round(childProgresses.reduce((a, b) => a + b, 0) / childProgresses.length)
    result[node.feature.id] = avg
    return avg
  }

  for (const root of tree) {
    compute(root)
  }

  return result
}
