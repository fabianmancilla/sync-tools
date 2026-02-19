import { useMemo } from 'react'
import type { LocalFeature, FeatureStatus } from '../../../shared/types/feature.types'
import type { NodeNature } from '../../../shared/constants/nature.constants'
import {
  NODE_NATURES,
  getNatureConfig,
  type NodeNatureConfig,
} from '../../../shared/constants/nature.constants'

export interface StatusDistItem {
  status: FeatureStatus
  label: string
  count: number
  pct: number
  color: string
}

export interface NatureDistItem {
  nature: NodeNature | null
  config: NodeNatureConfig
  count: number
  pct: number
}

export interface ModuleProgressItem {
  moduleId: string
  moduleName: string
  total: number
  completed: number
  active: number
  pending: number
  paused: number
  avgProgress: number
}

export interface DashboardSummary {
  total: number
  completed: number
  pending: number
  active: number
  paused: number
  maxDepth: number
  avgProgress: number
}

export interface DashboardData {
  statusDistribution: StatusDistItem[]
  natureDistribution: NatureDistItem[]
  moduleProgress: ModuleProgressItem[]
  summary: DashboardSummary
}

const STATUS_LABELS: Record<FeatureStatus, string> = {
  pending: 'Pendiente',
  active: 'Activa',
  completed: 'Completada',
  paused: 'Pausada',
}

const STATUS_COLORS: Record<FeatureStatus, string> = {
  pending: '#f59e0b',
  active: '#7C6AFF',
  completed: '#10b981',
  paused: '#6b7280',
}

const STATUS_ORDER: FeatureStatus[] = ['pending', 'active', 'completed', 'paused']

export function useDashboardData(features: LocalFeature[]): DashboardData {
  return useMemo(() => {
    const total = features.length

    if (total === 0) {
      return {
        statusDistribution: STATUS_ORDER.map((s) => ({
          status: s,
          label: STATUS_LABELS[s],
          count: 0,
          pct: 0,
          color: STATUS_COLORS[s],
        })),
        natureDistribution: [],
        moduleProgress: [],
        summary: {
          total: 0,
          completed: 0,
          pending: 0,
          active: 0,
          paused: 0,
          maxDepth: 0,
          avgProgress: 0,
        },
      }
    }

    // Single pass: status counts, nature counts, progress sum, children map
    const statusCounts: Record<FeatureStatus, number> = {
      pending: 0,
      active: 0,
      completed: 0,
      paused: 0,
    }
    const natureCounts = new Map<NodeNature | null, number>()
    const childrenOf = new Map<string, LocalFeature[]>()
    const rootFeatures: LocalFeature[] = []
    let totalProgress = 0

    for (const f of features) {
      statusCounts[f.status]++
      const natureKey = f.nature ?? null
      natureCounts.set(natureKey, (natureCounts.get(natureKey) ?? 0) + 1)
      totalProgress += f.progress

      if (f.parentFeatureId) {
        const siblings = childrenOf.get(f.parentFeatureId)
        if (siblings) {
          siblings.push(f)
        } else {
          childrenOf.set(f.parentFeatureId, [f])
        }
      } else {
        rootFeatures.push(f)
      }
    }

    // Max depth via DFS
    let maxDepth = 0
    function computeMaxDepth(featureId: string, depth: number) {
      if (depth > maxDepth) maxDepth = depth
      const children = childrenOf.get(featureId)
      if (children) {
        for (const child of children) {
          computeMaxDepth(child.id, depth + 1)
        }
      }
    }
    for (const root of rootFeatures) {
      computeMaxDepth(root.id, 0)
    }

    // Status distribution
    const statusDistribution: StatusDistItem[] = STATUS_ORDER.map((s) => ({
      status: s,
      label: STATUS_LABELS[s],
      count: statusCounts[s],
      pct: Math.round((statusCounts[s] / total) * 100),
      color: STATUS_COLORS[s],
    }))

    // Nature distribution — only include natures that have count > 0
    const natureDistribution: NatureDistItem[] = []
    // First: known natures in order
    for (const key of Object.keys(NODE_NATURES) as NodeNature[]) {
      const count = natureCounts.get(key) ?? 0
      if (count > 0) {
        natureDistribution.push({
          nature: key,
          config: NODE_NATURES[key],
          count,
          pct: Math.round((count / total) * 100),
        })
      }
    }
    // Then: null nature (sin naturaleza)
    const nullCount = natureCounts.get(null) ?? 0
    if (nullCount > 0) {
      natureDistribution.push({
        nature: null,
        config: getNatureConfig(null),
        count: nullCount,
        pct: Math.round((nullCount / total) * 100),
      })
    }

    // Module progress — each root feature is a "module"
    const moduleProgress: ModuleProgressItem[] = rootFeatures.map((root) => {
      const descendants: LocalFeature[] = []
      function collect(id: string) {
        const children = childrenOf.get(id)
        if (children) {
          for (const child of children) {
            descendants.push(child)
            collect(child.id)
          }
        }
      }
      collect(root.id)

      const all = [root, ...descendants]
      const moduleTotal = all.length
      let completed = 0,
        active = 0,
        pending = 0,
        paused = 0,
        progressSum = 0
      for (const f of all) {
        if (f.status === 'completed') completed++
        else if (f.status === 'active') active++
        else if (f.status === 'pending') pending++
        else if (f.status === 'paused') paused++
        progressSum += f.progress
      }

      return {
        moduleId: root.id,
        moduleName: root.name,
        total: moduleTotal,
        completed,
        active,
        pending,
        paused,
        avgProgress: Math.round(progressSum / moduleTotal),
      }
    })

    return {
      statusDistribution,
      natureDistribution,
      moduleProgress,
      summary: {
        total,
        completed: statusCounts.completed,
        pending: statusCounts.pending,
        active: statusCounts.active,
        paused: statusCounts.paused,
        maxDepth,
        avgProgress: Math.round(totalProgress / total),
      },
    }
  }, [features])
}
