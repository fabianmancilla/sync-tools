// Configuration types

import type { HITLMode } from './hitl.types'

export interface RepoConfig {
  id: string
  path: string
  name: string
  monday_board_id: string
  feature_map: string
  branches: string[]
  checkpoint_file: string
  enabled: boolean
  description?: string
}

export interface FeatureConfig {
  name: string
  keywords: string[]
  paths: string[]
  tasks: string[]
  monday_item_id?: string | null
}

export interface FeatureMapConfig {
  features: Record<string, FeatureConfig>
}

export interface DetectorFilters {
  include_paths: string[]
  exclude_patterns: string[]
  min_impact_threshold: number
}

export interface ImpactScoring {
  critical_paths: Record<string, number>
  weights: {
    lines_changed: number
    files_count: number
    critical_path_multiplier: number
  }
}

export interface DetectorConfig {
  filters: DetectorFilters
  impact_scoring: ImpactScoring
  commit_parsing: {
    conventional_commits: boolean
    extract_feature_from: string[]
  }
}

export interface SyncRules {
  min_impact_score: number
  min_features_affected: number
  min_progress_delta: number
  min_commits: number
  force_sync_on_keywords: string[]
}

export interface ConfidenceThresholds {
  high: number
  medium: number
  low: number
}

export interface AutoApplyConfig {
  enabled: boolean
  only_high_confidence: boolean
  require_manual_review_for: string[]
}

export interface SyncRulesConfig {
  rules: SyncRules
  confidence_thresholds: ConfidenceThresholds
  auto_apply: AutoApplyConfig
}

export interface AppConfig {
  monday_api_token?: string
  github_token?: string
  linear_api_key?: string
  hitl_mode: HITLMode
  theme: 'light' | 'dark' | 'system'
  auto_sync_interval?: number
}
