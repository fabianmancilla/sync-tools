// Types from the existing pipeline

export interface Changeset {
  commit: string
  date: string
  message: string
  author?: string
  files: string[]
  impact_score: number
  additions?: number
  deletions?: number
}

export interface DetectorOutput {
  repo_path: string
  has_changes: boolean
  summary: {
    commits_count: number
    files_changed: number
    additions: number
    deletions: number
  }
  changesets: Changeset[]
  generated_at: string
}

export interface FeatureEvidence {
  commits: number
  files_changed: number
  key_commits: string[]
}

export interface TaskProgress {
  task_id: string
  estimated_completion: number
  last_activity: string
}

export type FeatureStatus = 'not_started' | 'in_progress' | 'completed' | 'blocked'

export interface FeatureAffected {
  feature_id: string
  feature_name: string
  status: FeatureStatus
  progress_delta: number
  evidence: FeatureEvidence
  tasks?: TaskProgress[]
}

export interface UnmatchedChange {
  commit: string
  reason: string
  suggestion?: string
}

export interface AnalysisOutput {
  repo: string
  analysis_date: string
  features_affected: FeatureAffected[]
  unmatched_changes: UnmatchedChange[]
}

export type SyncActionType = 'update_task' | 'create_update' | 'change_status' | 'create_item'

export interface SyncAction {
  type: SyncActionType
  target: string
  field?: string
  value?: string | number
  message?: string
  confidence: number
}

export interface ManualReviewItem {
  item: string
  suggestion: string
}

export interface SyncPlanOutput {
  should_sync: boolean
  reason: string
  actions: SyncAction[]
  manual_review: ManualReviewItem[]
  generated_at: string
}

export interface ActionResult {
  action: SyncAction
  success: boolean
  message: string
  error?: string
}

export interface SyncReport {
  repo: string
  executed_at: string
  mode: 'dry-run' | 'apply'
  summary: {
    total_actions: number
    successful: number
    failed: number
    skipped: number
  }
  results: ActionResult[]
  manual_review: ManualReviewItem[]
  // Métricas por etapa para UI
  detector?: {
    commitsAnalyzed: number
    filesChanged: number
  }
  interpreter?: {
    featuresUpdated: number
    progressDeltas: number
  }
  decider?: {
    actionsGenerated: number
    actions: Array<{ type: string; featureId: string }>
  }
}

// Stages activos del pipeline (gerundio)
export type PipelineActiveStage = 'detecting' | 'interpreting' | 'deciding' | 'syncing'
// Stages para visualización en UI (sustantivo)
export type PipelineStage =
  | 'idle'
  | 'detecting'
  | 'interpreting'
  | 'deciding'
  | 'syncing'
  | 'done'
  | 'error'
  | 'detector'
  | 'interpreter'
  | 'decider'
  | 'synchronizer'

export interface PipelineState {
  stage: PipelineStage
  currentRepo?: string
  progress: number
  error?: string
  lastRun?: string
  message?: string
}
