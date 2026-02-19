export type ChangelogDatePreset = 'last-week' | 'last-month' | 'custom'

export interface ChangelogParams {
  projectId: string
  projectName: string
  startDate: string // ISO8601
  endDate: string // ISO8601
}

export interface ChangelogSummary {
  created: number
  completed: number
  updated: number
  deleted: number
  moved: number
}

export interface ChangelogResult {
  success: boolean
  error?: string
  markdown?: string
  summary?: ChangelogSummary
  totalEvents: number
  startDate: string
  endDate: string
}
