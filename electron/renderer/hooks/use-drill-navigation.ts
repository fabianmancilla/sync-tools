import { useState, useMemo, useCallback, useRef } from 'react'
import { findNodeInTree, getAncestorIds } from '../lib/feature-tree'
import type { FeatureTreeNode } from '../lib/feature-tree'
import type { LocalFeature } from '../../../shared/types/feature.types'

export interface DrillBreadcrumbItem {
  id: string
  name: string
  depth: number
}

export interface UseDrillNavigationReturn {
  drillStack: string[]
  currentParentId: string | null
  currentLevel: number
  currentItems: FeatureTreeNode[]
  breadcrumbChain: DrillBreadcrumbItem[]
  direction: 'forward' | 'backward'
  drillInto: (nodeId: string) => void
  drillBack: () => void
  drillToLevel: (index: number) => void
  drillToRoot: () => void
  /** Auto-drill para que el nodo sea visible en la lista actual */
  navigateToNode: (featureId: string) => void
}

export function useDrillNavigation(
  featureTree: FeatureTreeNode[],
  features: LocalFeature[]
): UseDrillNavigationReturn {
  const [drillStack, setDrillStack] = useState<string[]>([])
  const directionRef = useRef<'forward' | 'backward'>('forward')

  const currentParentId = drillStack.length > 0 ? drillStack[drillStack.length - 1] : null
  const currentLevel = drillStack.length

  const currentItems = useMemo(() => {
    if (drillStack.length === 0) {
      return featureTree
    }
    const parentId = drillStack[drillStack.length - 1]
    const parentNode = findNodeInTree(featureTree, parentId)
    return parentNode ? parentNode.children : []
  }, [drillStack, featureTree])

  const breadcrumbChain = useMemo((): DrillBreadcrumbItem[] => {
    return drillStack.map((id) => {
      const node = findNodeInTree(featureTree, id)
      return {
        id,
        name: node?.feature.name ?? '...',
        depth: node?.depth ?? 0,
      }
    })
  }, [drillStack, featureTree])

  const drillInto = useCallback(
    (nodeId: string) => {
      const node = findNodeInTree(featureTree, nodeId)
      if (node && node.children.length > 0) {
        directionRef.current = 'forward'
        setDrillStack((prev) => [...prev, nodeId])
      }
    },
    [featureTree]
  )

  const drillBack = useCallback(() => {
    if (drillStack.length > 0) {
      directionRef.current = 'backward'
      setDrillStack((prev) => prev.slice(0, -1))
    }
  }, [drillStack.length])

  const drillToLevel = useCallback(
    (index: number) => {
      if (index < 0) {
        directionRef.current = 'backward'
        setDrillStack([])
      } else if (index < drillStack.length) {
        directionRef.current = 'backward'
        setDrillStack((prev) => prev.slice(0, index + 1))
      }
    },
    [drillStack.length]
  )

  const drillToRoot = useCallback(() => {
    directionRef.current = 'backward'
    setDrillStack([])
  }, [])

  const navigateToNode = useCallback(
    (featureId: string) => {
      const ancestorIds = getAncestorIds(features, featureId)
      const node = findNodeInTree(featureTree, featureId)

      directionRef.current = 'forward'
      if (node && !node.isLeaf && node.children.length > 0) {
        // Node with children: drill into it
        setDrillStack([...ancestorIds, featureId])
      } else {
        // Leaf or no children: drill to parent so node is visible
        setDrillStack(ancestorIds)
      }
    },
    [features, featureTree]
  )

  return {
    drillStack,
    currentParentId,
    currentLevel,
    currentItems,
    breadcrumbChain,
    direction: directionRef.current,
    drillInto,
    drillBack,
    drillToLevel,
    drillToRoot,
    navigateToNode,
  }
}
