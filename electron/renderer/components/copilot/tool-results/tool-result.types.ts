import type { NodeNature } from '../../../../../shared/constants/nature.constants'
import type { FeatureStatus } from '../../../../../shared/types/feature.types'

// --- get_branch ---

export interface BranchNode {
  id: string
  name: string
  level: string
  nature: NodeNature | null
  status: FeatureStatus
  description: string
  childCount: number
  children?: BranchNode[]
}

export interface GetBranchResult {
  breadcrumb: string
  totalDescendants: number
  root: BranchNode
}

// --- get_feature ---

export interface FeatureChildSummary {
  id: string
  name: string
  status: FeatureStatus
  nature: NodeNature | null
  description: string
  childCount: number
}

export interface FeatureNote {
  content: string
  source: 'user' | 'copilot'
  createdAt: string
}

export interface GetFeatureResult {
  id: string
  name: string
  description: string
  status: FeatureStatus
  nature: NodeNature | null
  level: string
  depth: number
  breadcrumb: string
  progress: number
  keywords: string[]
  parentFeatureId: string | null
  commitCount: number
  children: FeatureChildSummary[]
  notes: FeatureNote[]
}

// --- search_features ---

export interface SearchFeatureItem {
  id: string
  name: string
  description: string
  status: FeatureStatus
  nature: NodeNature | null
  parentFeatureId: string | null
}

export type SearchFeaturesResult = SearchFeatureItem[]

// --- list_features ---

export interface ListFeatureItem {
  id: string
  name: string
  status: FeatureStatus
  nature: NodeNature | null
  progress: number
  description: string
  parentFeatureId: string | null
  childCount: number
}

export type ListFeaturesResult = ListFeatureItem[]

// --- get_project_summary ---

export interface ProjectModule {
  id: string
  name: string
  status: FeatureStatus
  childCount: number
}

export interface GetProjectSummaryResult {
  projectName: string
  totalFeatures: number
  moduleCount: number
  byStatus: { active: number; completed: number; paused: number }
  modules: ProjectModule[]
}

// --- create_feature ---

export interface CreateFeatureResult {
  id: string
  name: string
}

// --- update_feature ---

export interface UpdateFeatureResult {
  id: string
  name: string
  status: FeatureStatus
}

// --- delete_feature ---

export interface DeleteFeatureResult {
  deleted: boolean
  name: string
}

// --- save_memory ---

export interface SaveMemoryResult {
  key: string
  saved: boolean
}

// --- add_note ---

export interface AddNoteResult {
  noteId: string
  featureName: string
}

// --- generate_description ---

export interface GenerateDescriptionResult {
  element: {
    id: string
    name: string
    level: string
    depth: number
    nature: NodeNature | null
    status: FeatureStatus
    currentDescription: string
    keywords: string[]
  }
  breadcrumb: Array<{ name: string; level: string; description: string }>
  siblings: Array<{ name: string; nature: NodeNature | null; status: FeatureStatus }>
  children: Array<{
    name: string
    nature: NodeNature | null
    status: FeatureStatus
    description: string
    childCount: number
  }>
  instructions: string
}

// --- get_memory ---

export interface MemoryEntry {
  key: string
  content: string
}

export type GetMemoryResult = MemoryEntry[] | { message: string }

// --- get_notes ---

export interface NoteEntry {
  content: string
  source: 'user' | 'copilot'
  createdAt: string | number
}

export type GetNotesResult = NoteEntry[] | { message: string }
