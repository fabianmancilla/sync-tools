export type ActivityActionType =
  | 'feature_created'
  | 'feature_updated'
  | 'feature_deleted'
  | 'feature_moved'
  | 'status_changed'
  | 'nature_changed'
  | 'import_completed'
  | 'bulk_delete'

export type ActivityActor = 'user' | 'import' | 'copilot' | 'system'

export interface ActivityEvent {
  id: string
  projectId: string
  actionType: ActivityActionType
  actor: ActivityActor
  featureId: string | null
  featureName: string | null
  changesJson: Record<string, unknown> | null
  createdAt: string
}

export interface ActivityLogParams {
  projectId: string
  actionType: ActivityActionType
  actor?: ActivityActor
  featureId?: string | null
  featureName?: string | null
  changes?: Record<string, unknown> | null
}

export interface ActivityQueryParams {
  projectId: string
  limit?: number
  offset?: number
  actionTypes?: ActivityActionType[]
  featureId?: string
}

export interface ActivityQueryResult {
  events: ActivityEvent[]
  total: number
}
