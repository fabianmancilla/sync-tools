// Re-export from shared for backwards compatibility
export {
  buildFeatureTree,
  buildStructuralTree,
  filterTree,
  countDescendants,
  findNodeInTree,
  getAncestorChain,
  getAncestorIds,
  flattenVisibleTree,
} from '../../../shared/lib/feature-tree'

export type { FeatureTreeNode, FlatTreeItem } from '../../../shared/lib/feature-tree'
