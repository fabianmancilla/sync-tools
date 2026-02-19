import { useState, useMemo, useCallback, useRef, useEffect } from 'react'
import { findNodeInTree, getAncestorIds } from '../lib/feature-tree'
import type { FeatureTreeNode } from '../lib/feature-tree'
import type { LocalFeature } from '../../../shared/types/feature.types'

export interface MillerBreadcrumbItem {
  id: string
  name: string
  depth: number
}

export interface UseMillerNavigationReturn {
  drillStack: string[]
  breadcrumbChain: MillerBreadcrumbItem[]
  direction: 'forward' | 'backward'

  col1Items: FeatureTreeNode[]
  col1Level: number

  col2Items: FeatureTreeNode[]
  col2Level: number

  col1SelectedId: string | null
  col2SelectedId: string | null

  /** ID activo para el panel derecho (col2Selected ?? col1Selected) */
  activeFeatureId: string | null

  selectInCol1: (id: string) => void
  selectInCol2: (id: string) => void
  drillIntoFromCol2: (id: string) => void
  drillBack: () => void
  drillToLevel: (index: number) => void
  drillToRoot: () => void
  navigateToNode: (featureId: string) => void
}

export function useMillerNavigation(
  featureTree: FeatureTreeNode[],
  features: LocalFeature[]
): UseMillerNavigationReturn {
  const [drillStack, setDrillStack] = useState<string[]>([])
  const [col1SelectedId, setCol1SelectedId] = useState<string | null>(null)
  const [col2SelectedId, setCol2SelectedId] = useState<string | null>(null)
  const directionRef = useRef<'forward' | 'backward'>('forward')

  // Col 1: hijos del último en drillStack (o raíces si vacío)
  const col1Items = useMemo(() => {
    if (drillStack.length === 0) return featureTree
    const parentId = drillStack[drillStack.length - 1]
    const parentNode = findNodeInTree(featureTree, parentId)
    return parentNode ? parentNode.children : []
  }, [drillStack, featureTree])

  const col1Level = drillStack.length

  // Col 2: hijos del item seleccionado en Col1
  const col2Items = useMemo(() => {
    if (!col1SelectedId) return []
    const node = findNodeInTree(featureTree, col1SelectedId)
    return node ? node.children : []
  }, [col1SelectedId, featureTree])

  const col2Level = drillStack.length + 1

  // Auto-selección: si col1SelectedId no está en col1Items, seleccionar el primero
  useEffect(() => {
    if (col1Items.length === 0) {
      if (col1SelectedId !== null) setCol1SelectedId(null)
      return
    }
    const exists = col1Items.some((n) => n.feature.id === col1SelectedId)
    if (!exists) {
      setCol1SelectedId(col1Items[0].feature.id)
      setCol2SelectedId(null)
    }
  }, [col1Items, col1SelectedId])

  const activeFeatureId = col2SelectedId ?? col1SelectedId

  // Breadcrumb: mapear drillStack a nombre + depth
  const breadcrumbChain = useMemo((): MillerBreadcrumbItem[] => {
    return drillStack.map((id) => {
      const node = findNodeInTree(featureTree, id)
      return {
        id,
        name: node?.feature.name ?? '...',
        depth: node?.depth ?? 0,
      }
    })
  }, [drillStack, featureTree])

  const selectInCol1 = useCallback((id: string) => {
    setCol1SelectedId(id)
    setCol2SelectedId(null)
  }, [])

  const selectInCol2 = useCallback((id: string) => {
    setCol2SelectedId(id)
  }, [])

  const drillIntoFromCol2 = useCallback(
    (id: string) => {
      const node = findNodeInTree(featureTree, id)
      if (!node || node.children.length === 0) return

      directionRef.current = 'forward'
      // Push current col1Selected al stack, col1 ahora muestra hijos de id
      setDrillStack((prev) => {
        if (col1SelectedId) return [...prev, col1SelectedId]
        return prev
      })
      setCol1SelectedId(id)
      setCol2SelectedId(null)
    },
    [featureTree, col1SelectedId]
  )

  const drillBack = useCallback(() => {
    if (drillStack.length === 0) return
    directionRef.current = 'backward'
    const poppedId = drillStack[drillStack.length - 1]
    setDrillStack((prev) => prev.slice(0, -1))
    setCol1SelectedId(poppedId)
    setCol2SelectedId(null)
  }, [drillStack])

  const drillToLevel = useCallback(
    (index: number) => {
      if (index < 0) {
        directionRef.current = 'backward'
        setDrillStack([])
        setCol1SelectedId(null)
        setCol2SelectedId(null)
      } else if (index < drillStack.length) {
        directionRef.current = 'backward'
        // El item en index se vuelve col1Selected, el stack se corta antes de ese index
        const targetId = drillStack[index]
        setDrillStack((prev) => prev.slice(0, index))
        setCol1SelectedId(targetId)
        setCol2SelectedId(null)
      }
    },
    [drillStack]
  )

  const drillToRoot = useCallback(() => {
    directionRef.current = 'backward'
    setDrillStack([])
    setCol1SelectedId(null)
    setCol2SelectedId(null)
  }, [])

  const navigateToNode = useCallback(
    (featureId: string) => {
      const ancestorIds = getAncestorIds(features, featureId)
      const node = findNodeInTree(featureTree, featureId)
      directionRef.current = 'forward'

      if (node && !node.isLeaf && node.children.length > 0) {
        // Nodo con hijos: ponerlo como col1Selected, ancestros como drillStack
        setDrillStack(ancestorIds)
        setCol1SelectedId(featureId)
        setCol2SelectedId(null)
      } else {
        // Hoja: su padre como col1Selected, el nodo como col2Selected
        if (ancestorIds.length > 0) {
          const parentId = ancestorIds[ancestorIds.length - 1]
          setDrillStack(ancestorIds.slice(0, -1))
          setCol1SelectedId(parentId)
          setCol2SelectedId(featureId)
        } else {
          // Nodo raíz sin hijos
          setDrillStack([])
          setCol1SelectedId(featureId)
          setCol2SelectedId(null)
        }
      }
    },
    [features, featureTree]
  )

  return {
    drillStack,
    breadcrumbChain,
    direction: directionRef.current,
    col1Items,
    col1Level,
    col2Items,
    col2Level,
    col1SelectedId,
    col2SelectedId,
    activeFeatureId,
    selectInCol1,
    selectInCol2,
    drillIntoFromCol2,
    drillBack,
    drillToLevel,
    drillToRoot,
    navigateToNode,
  }
}
