/**
 * Mock for ProjectService
 */
import { vi } from 'vitest'
import type { Project } from '../../../../shared/types'

export const mockProject: Project = {
  id: 'project-1',
  name: 'Test Project',
  repoPath: '/tmp/test-repo',
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-15T00:00:00.000Z',
  features: [],
  mondayBoardId: 'board-123',
  mondayToken: 'test-monday-token',
  mondayFieldMappings: [
    {
      localField: 'status',
      mondayColumnId: 'status',
      mondayColumnType: 'status',
      direction: 'bidirectional',
      enabled: true,
      valueMapping: {
        active: 'En progreso',
        completed: 'Completado',
        paused: 'Pausado',
      },
    },
    {
      localField: 'progress',
      mondayColumnId: 'numbers',
      mondayColumnType: 'numbers',
      direction: 'local-to-monday',
      enabled: true,
    },
    {
      localField: 'description',
      mondayColumnId: 'long_text',
      mondayColumnType: 'long-text',
      direction: 'monday-to-local',
      enabled: true,
    },
  ],
}

export const createMockProjectService = () => ({
  get: vi.fn((projectId: string) => {
    if (projectId === mockProject.id) return mockProject
    return null
  }),
  list: vi.fn(() => [mockProject]),
  create: vi.fn((data: Partial<Project>) => ({
    ...mockProject,
    ...data,
    id: `project-${Date.now()}`,
  })),
  update: vi.fn(() => mockProject),
  delete: vi.fn(() => true),
  recordSync: vi.fn(),
  setError: vi.fn(),
  addSyncHistory: vi.fn(),
})

export const MockProjectService = createMockProjectService()
