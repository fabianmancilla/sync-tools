export interface FeatureComment {
  id: string
  featureId: string
  projectId: string
  parentCommentId: string | null
  text: string
  source: 'user' | 'copilot'
  createdAt: string
  updatedAt: string
}

export interface FeatureCommentCreateParams {
  featureId: string
  projectId: string
  parentCommentId?: string | null
  text: string
  source?: 'user' | 'copilot'
}

export interface FeatureCommentUpdateParams {
  text: string
}

export type CommentCountMap = Record<string, number>
