import { FeatureService } from './feature.service'
import { buildFeatureTree, type FeatureTreeNode } from '../../../shared/lib/feature-tree'
import type { ExportedProjectJSON, ExportedFeatureNode } from '../../../shared/types/export.types'

// --- CSV helpers ---

const HIERARCHY_COLUMN_NAMES = ['modulo', 'vista', 'bloque']

function getHierarchyColumnName(depth: number): string {
  if (depth < HIERARCHY_COLUMN_NAMES.length) return HIERARCHY_COLUMN_NAMES[depth]
  return `sub_bloque_${depth - HIERARCHY_COLUMN_NAMES.length + 1}`
}

function escapeCsvField(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

function computeMaxDepth(tree: FeatureTreeNode[]): number {
  let max = 0
  function walk(nodes: FeatureTreeNode[], depth: number) {
    for (const node of nodes) {
      if (depth > max) max = depth
      walk(node.children, depth + 1)
    }
  }
  walk(tree, 0)
  return max
}

function collectMetadataKeys(tree: FeatureTreeNode[]): string[] {
  const keys = new Set<string>()
  function walk(nodes: FeatureTreeNode[]) {
    for (const node of nodes) {
      const meta = node.feature.metadata
      if (meta) {
        for (const key of Object.keys(meta)) {
          const lk = key.toLowerCase()
          if (lk !== 'prioridad' && lk !== 'priority') {
            keys.add(key)
          }
        }
      }
      walk(node.children)
    }
  }
  walk(tree)
  return [...keys].sort()
}

interface CsvRow {
  hierarchyCols: string[]
  name: string
  description: string
  nature: string
  status: string
  priority: string
  keywords: string
  metaValues: string[]
}

function flattenTreeForCsv(
  node: FeatureTreeNode,
  ancestorNames: string[],
  hierarchyDepth: number,
  metaKeys: string[],
  rows: CsvRow[]
): void {
  const f = node.feature

  const hierarchyCols: string[] = new Array(hierarchyDepth).fill('')
  for (let i = 0; i < ancestorNames.length && i < hierarchyDepth; i++) {
    hierarchyCols[i] = ancestorNames[i]
  }

  const priority = String(f.metadata?.prioridad ?? f.metadata?.priority ?? '')
  const keywords = (f.keywords || []).join(';')
  const metaValues = metaKeys.map((key) => {
    const val = f.metadata?.[key]
    return val != null ? String(val) : ''
  })

  rows.push({
    hierarchyCols,
    name: f.name,
    description: f.description || '',
    nature: f.nature || '',
    status: f.status || '',
    priority,
    keywords,
    metaValues,
  })

  const newAncestors = [...ancestorNames, f.name]
  const sorted = [...node.children].sort(
    (a, b) => (a.feature.sortOrder ?? 0) - (b.feature.sortOrder ?? 0)
  )
  for (const child of sorted) {
    flattenTreeForCsv(child, newAncestors, hierarchyDepth, metaKeys, rows)
  }
}

// --- JSON helpers ---

function treeNodeToExportNode(node: FeatureTreeNode): ExportedFeatureNode {
  const sorted = [...node.children].sort(
    (a, b) => (a.feature.sortOrder ?? 0) - (b.feature.sortOrder ?? 0)
  )
  return {
    name: node.feature.name,
    description: node.feature.description || '',
    status: node.feature.status,
    nature: node.feature.nature || undefined,
    keywords: node.feature.keywords || [],
    metadata: node.feature.metadata || {},
    children: sorted.map(treeNodeToExportNode),
  }
}

// --- Public API ---

export class ExportService {
  static generateCsv(projectId: string): string {
    const features = FeatureService.list(projectId)
    if (features.length === 0) return ''

    const tree = buildFeatureTree(features)
    const maxDepth = computeMaxDepth(tree)
    // At least 0 hierarchy columns (if all features are roots, no hierarchy cols needed)
    const hierarchyDepth = maxDepth // number of ancestor columns needed
    const metaKeys = collectMetadataKeys(tree)

    // Build header
    const hierarchyHeaders = Array.from({ length: hierarchyDepth }, (_, i) =>
      getHierarchyColumnName(i)
    )
    const fixedHeaders = ['nombre', 'descripcion', 'naturaleza', 'estado', 'prioridad', 'keywords']
    const headers = [...hierarchyHeaders, ...fixedHeaders, ...metaKeys]

    // Build rows (DFS pre-order)
    const rows: CsvRow[] = []
    const sortedRoots = [...tree].sort(
      (a, b) => (a.feature.sortOrder ?? 0) - (b.feature.sortOrder ?? 0)
    )
    for (const root of sortedRoots) {
      flattenTreeForCsv(root, [], hierarchyDepth, metaKeys, rows)
    }

    // Assemble CSV
    const lines = [headers.map(escapeCsvField).join(',')]
    for (const row of rows) {
      const fields = [
        ...row.hierarchyCols,
        row.name,
        row.description,
        row.nature,
        row.status,
        row.priority,
        row.keywords,
        ...row.metaValues,
      ].map(escapeCsvField)
      lines.push(fields.join(','))
    }

    return lines.join('\n')
  }

  static generateJson(projectId: string, projectName: string): string {
    const features = FeatureService.list(projectId)
    if (features.length === 0) {
      const empty: ExportedProjectJSON = {
        version: 1,
        exportedAt: new Date().toISOString(),
        projectName,
        featureCount: 0,
        tree: [],
      }
      return JSON.stringify(empty, null, 2)
    }

    const tree = buildFeatureTree(features)
    const sortedRoots = [...tree].sort(
      (a, b) => (a.feature.sortOrder ?? 0) - (b.feature.sortOrder ?? 0)
    )

    const data: ExportedProjectJSON = {
      version: 1,
      exportedAt: new Date().toISOString(),
      projectName,
      featureCount: features.length,
      tree: sortedRoots.map(treeNodeToExportNode),
    }

    return JSON.stringify(data, null, 2)
  }
}
