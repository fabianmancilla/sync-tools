/**
 * Human-in-the-Loop (HITL) Types
 *
 * HITL permite revisar y aprobar acciones antes de sincronizar con Monday.com
 */

export type HITLMode = 'off' | 'low_confidence' | 'always'

export type HITLActionStatus = 'pending' | 'approved' | 'rejected' | 'expired' | 'executed'

export interface HITLAction {
  id: string
  projectId: string
  featureId: string
  featureName: string

  // Tipo de acción (del pipeline)
  type: 'update_task' | 'create_update' | 'change_status' | 'create_item'
  target: string
  field?: string
  value?: string | number
  message?: string

  // Metadatos HITL
  confidence: number
  reason: string
  status: HITLActionStatus

  // Timestamps
  createdAt: string
  reviewedAt?: string
  reviewedBy?: string
  rejectionReason?: string

  // Contexto adicional
  relatedCommits?: string[]
  previousValue?: string | number
}

export interface HITLQueueSummary {
  total: number
  pending: number
  approved: number
  rejected: number
  expired: number
  executed: number
}

export interface HITLSettings {
  mode: HITLMode
  confidenceThreshold: number // 0-1, acciones con confidence < threshold requieren revisión
  autoExpireHours: number // Horas antes de que una acción expire
}

export interface HITLReviewResult {
  actionId: string
  approved: boolean
  reason?: string
}

export interface HITLBatchResult {
  processed: number
  approved: number
  rejected: number
  errors: string[]
}
