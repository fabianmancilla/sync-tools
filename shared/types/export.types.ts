import type { FeatureStatus } from './feature.types'
import type { NodeNature } from '../constants/nature.constants'

export type ExportFormat = 'csv' | 'json'

export interface ExportProjectParams {
  projectId: string
  format: ExportFormat
  projectName: string
}

export interface ExportProjectResult {
  success: boolean
  error?: string
  filePath?: string
  featureCount?: number
}

export interface ExportedProjectJSON {
  version: 1
  exportedAt: string
  projectName: string
  featureCount: number
  tree: ExportedFeatureNode[]
}

export interface ExportedFeatureNode {
  name: string
  description: string
  status: FeatureStatus
  nature?: NodeNature
  keywords: string[]
  metadata: Record<string, string | number | boolean>
  children: ExportedFeatureNode[]
}
