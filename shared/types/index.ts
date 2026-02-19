// Re-export all types
// Note: Some types have naming conflicts and are excluded from star exports

export * from './config.types'
export * from './ipc.types'
export * from './project.types'
export * from './import.types'
export * from './classifier.types'
export * from './monday.types'
export * from './github.types'
export * from './ai.types'
export * from './ai-analysis.types'
export * from './homologation.types'

// Export pipeline.types except FeatureStatus (conflicts with feature.types)
export {
  type Changeset,
  type DetectorOutput,
  type FeatureEvidence,
  type TaskProgress,
  type FeatureAffected,
  type UnmatchedChange,
  type AnalysisOutput,
  type SyncActionType,
  type SyncAction,
  type ManualReviewItem,
  type SyncPlanOutput,
  type ActionResult,
  type SyncReport,
  type PipelineActiveStage,
  type PipelineStage,
  type PipelineState,
} from './pipeline.types'
export type { FeatureStatus as PipelineFeatureStatus } from './pipeline.types'

// Export feature.types (has the canonical FeatureStatus)
export * from './feature.types'

// Export hitl.types (has the canonical HITLMode)
export * from './hitl.types'

// Export sync-hub.types
export * from './sync-hub.types'

// Export activity.types
export * from './activity.types'

// Export settings.types except HITLMode (conflicts with hitl.types)
export {
  type ThemeMode,
  type NotificationSettings,
  type IntegrationSettings,
  type AppSettings,
} from './settings.types'
export type { HITLMode as SettingsHITLMode } from './settings.types'

// Export comment.types
export * from './comment.types'

// Export gap-analysis.types
export * from './gap-analysis.types'

// Export feature-brief.types
export * from './feature-brief.types'

// Export dependency-analysis.types
export * from './dependency-analysis.types'
