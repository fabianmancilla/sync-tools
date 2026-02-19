import { describe, it, expect } from 'vitest'
import { flattenVisibleTree, buildFeatureTree, buildStructuralTree } from '../feature-tree'
import type { LocalFeature } from '../../types/feature.types'

function makeFeature(id: string, name: string, parentId?: string): LocalFeature {
  return {
    id,
    name,
    description: '',
    status: 'pending',
    keywords: [],
    parentFeatureId: parentId || null,
    projectId: 'proj-1',
    progress: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    nature: null,
    metadata: null,
  } as LocalFeature
}

describe('flattenVisibleTree', () => {
  it('returns empty array for empty tree', () => {
    expect(flattenVisibleTree([], new Set())).toEqual([])
  })

  it('returns only root nodes when all collapsed', () => {
    const features = [
      makeFeature('a', 'Module A'),
      makeFeature('b', 'Module B'),
      makeFeature('a1', 'View A1', 'a'),
    ]
    const tree = buildFeatureTree(features)
    const flat = flattenVisibleTree(tree, new Set())

    expect(flat).toHaveLength(2)
    expect(flat[0].node.feature.id).toBe('a')
    expect(flat[0].parentIndex).toBe(-1)
    expect(flat[0].hasChildren).toBe(true)
    expect(flat[1].node.feature.id).toBe('b')
    expect(flat[1].parentIndex).toBe(-1)
    expect(flat[1].hasChildren).toBe(false)
  })

  it('includes direct children when parent is expanded', () => {
    const features = [
      makeFeature('a', 'Module A'),
      makeFeature('a1', 'View A1', 'a'),
      makeFeature('a2', 'View A2', 'a'),
    ]
    const tree = buildFeatureTree(features)
    const flat = flattenVisibleTree(tree, new Set(['a']))

    expect(flat).toHaveLength(3)
    expect(flat[0].node.feature.id).toBe('a')
    expect(flat[1].node.feature.id).toBe('a1')
    expect(flat[1].parentIndex).toBe(0)
    expect(flat[1].depth).toBe(1)
    expect(flat[2].node.feature.id).toBe('a2')
    expect(flat[2].parentIndex).toBe(0)
  })

  it('includes grandchildren when both parent and child are expanded', () => {
    const features = [
      makeFeature('a', 'Module A'),
      makeFeature('a1', 'View A1', 'a'),
      makeFeature('a1b', 'Block A1B', 'a1'),
    ]
    const tree = buildFeatureTree(features)
    const flat = flattenVisibleTree(tree, new Set(['a', 'a1']))

    expect(flat).toHaveLength(3)
    expect(flat[0].node.feature.id).toBe('a')
    expect(flat[1].node.feature.id).toBe('a1')
    expect(flat[1].parentIndex).toBe(0)
    expect(flat[2].node.feature.id).toBe('a1b')
    expect(flat[2].parentIndex).toBe(1)
    expect(flat[2].depth).toBe(2)
  })

  it('hides grandchildren when child is collapsed', () => {
    const features = [
      makeFeature('a', 'Module A'),
      makeFeature('a1', 'View A1', 'a'),
      makeFeature('a1b', 'Block A1B', 'a1'),
    ]
    const tree = buildFeatureTree(features)
    // Only expand 'a', not 'a1'
    const flat = flattenVisibleTree(tree, new Set(['a']))

    expect(flat).toHaveLength(2)
    expect(flat[0].node.feature.id).toBe('a')
    expect(flat[1].node.feature.id).toBe('a1')
    expect(flat[1].hasChildren).toBe(true)
  })

  it('preserves DFS order with multiple branches', () => {
    const features = [
      makeFeature('a', 'Module A'),
      makeFeature('b', 'Module B'),
      makeFeature('a1', 'View A1', 'a'),
      makeFeature('a2', 'View A2', 'a'),
      makeFeature('b1', 'View B1', 'b'),
    ]
    const tree = buildFeatureTree(features)
    const flat = flattenVisibleTree(tree, new Set(['a', 'b']))

    expect(flat.map((f) => f.node.feature.id)).toEqual(['a', 'a1', 'a2', 'b', 'b1'])
  })

  it('works with structural tree (no leaves)', () => {
    const features = [
      makeFeature('a', 'Module A'),
      makeFeature('a1', 'View A1', 'a'),
      makeFeature('a1b', 'Block A1B', 'a1'),
      makeFeature('leaf', 'Leaf Element', 'a1b'),
    ]
    const fullTree = buildFeatureTree(features)
    const structural = buildStructuralTree(fullTree)
    const flat = flattenVisibleTree(structural, new Set(['a', 'a1']))

    expect(flat.map((f) => f.node.feature.id)).toEqual(['a', 'a1', 'a1b'])
    expect(flat[2].hasChildren).toBe(false) // a1b has no structural children
  })

  it('sets correct parentIndex for deeply nested nodes', () => {
    const features = [
      makeFeature('r', 'Root'),
      makeFeature('c1', 'Child1', 'r'),
      makeFeature('c2', 'Child2', 'r'),
      makeFeature('gc1', 'GrandChild1', 'c1'),
    ]
    const tree = buildFeatureTree(features)
    const flat = flattenVisibleTree(tree, new Set(['r', 'c1']))

    // r(0), c1(1), gc1(2), c2(3)
    expect(flat[0].parentIndex).toBe(-1) // r is root
    expect(flat[1].parentIndex).toBe(0) // c1 → r
    expect(flat[2].parentIndex).toBe(1) // gc1 → c1
    expect(flat[3].parentIndex).toBe(0) // c2 → r
  })
})
