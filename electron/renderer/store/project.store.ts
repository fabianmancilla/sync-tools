import { create } from 'zustand'
import type {
  Project,
  ProjectSummary,
  ProjectCreateParams,
  ProjectListResult,
} from '../../../shared/types/project.types'

interface ProjectState {
  // Data
  projects: ProjectSummary[]
  currentProject: Project | null
  currentProjectId: string | null

  // UI State
  loading: boolean
  error: string | null

  // Actions
  setProjects: (projects: ProjectSummary[]) => void
  setCurrentProject: (project: Project | null) => void
  setCurrentProjectId: (id: string | null) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void

  // Async Actions
  fetchProjects: () => Promise<void>
  fetchProject: (id: string) => Promise<void>
  createProject: (params: ProjectCreateParams) => Promise<Project | null>
  updateProject: (id: string, updates: Partial<Project>) => Promise<Project | null>
  deleteProject: (id: string) => Promise<boolean>
  toggleProjectStatus: (id: string) => Promise<void>
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  // Initial state
  projects: [],
  currentProject: null,
  currentProjectId: null,
  loading: false,
  error: null,

  // Setters
  setProjects: (projects) => set({ projects }),
  setCurrentProject: (project) => set({ currentProject: project }),
  setCurrentProjectId: (id) => set({ currentProjectId: id }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),

  // Fetch all projects
  fetchProjects: async () => {
    set({ loading: true, error: null })
    try {
      const result = await window.api.invoke<ProjectListResult>('project:list')
      set({ projects: result?.projects ?? [], loading: false })
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to load projects',
        loading: false,
      })
    }
  },

  // Fetch single project
  fetchProject: async (id) => {
    set({ loading: true, error: null })
    try {
      const project = await window.api.invoke<Project | null>('project:get', id)
      set({ currentProject: project ?? null, currentProjectId: id, loading: false })
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to load project',
        loading: false,
      })
    }
  },

  // Create project
  createProject: async (params) => {
    set({ loading: true, error: null })
    try {
      const project = await window.api.invoke<Project | null>('project:create', params)

      // Refresh list
      await get().fetchProjects()

      set({ loading: false })
      return project ?? null
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to create project',
        loading: false,
      })
      return null
    }
  },

  // Update project
  updateProject: async (id, updates) => {
    set({ loading: true, error: null })
    try {
      const project = await window.api.invoke<Project | null>('project:update', id, updates)

      // Refresh current project if it's the one we updated
      if (get().currentProjectId === id) {
        set({ currentProject: project ?? null })
      }

      // Refresh list
      await get().fetchProjects()

      set({ loading: false })
      return project ?? null
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to update project',
        loading: false,
      })
      return null
    }
  },

  // Delete project
  deleteProject: async (id) => {
    set({ loading: true, error: null })
    try {
      const success = await window.api.invoke<boolean>('project:delete', id)

      if (success) {
        // Clear current if deleted
        if (get().currentProjectId === id) {
          set({ currentProject: null, currentProjectId: null })
        }

        // Refresh list
        await get().fetchProjects()
      }

      set({ loading: false })
      return success ?? false
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to delete project',
        loading: false,
      })
      return false
    }
  },

  // Toggle project status
  toggleProjectStatus: async (id) => {
    set({ loading: true, error: null })
    try {
      const project = await window.api.invoke<Project | null>('project:toggleStatus', id)

      // Update current if it's the one we toggled
      if (get().currentProjectId === id) {
        set({ currentProject: project ?? null })
      }

      // Refresh list
      await get().fetchProjects()

      set({ loading: false })
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to toggle status',
        loading: false,
      })
    }
  },
}))
