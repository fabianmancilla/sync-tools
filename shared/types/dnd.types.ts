export interface FeatureMoveParams {
  featureId: string
  newParentId: string | null
  newPosition: number
}

export interface FeatureMoveResult {
  success: boolean
  error?: string
  previousState?: {
    parentId: string | null
    sortOrder: number
  }
}

export type DropPosition = 'before' | 'after' | 'inside'

export interface DropIndicatorState {
  showBefore: boolean
  showAfter: boolean
  showInside: boolean
  isInvalid: boolean
}
