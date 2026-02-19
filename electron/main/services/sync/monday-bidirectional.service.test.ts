/**
 * Tests for MondayBidirectionalSyncService
 * Covers: Push to Monday, Pull from Monday, Conflict detection, Conflict resolution
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Use vi.hoisted for mock state (hoisted to top)
const mockState = vi.hoisted(() => ({
  hasToken: true,
  getItemResult: {
    id: 'monday-item-1',
    name: 'Feature de autenticación',
    state: 'active',
    column_values: [
      { id: 'status', title: 'Status', text: 'En progreso', value: '{"index":1}' },
      { id: 'numbers', title: 'Progress', text: '50', value: '50' },
    ],
    group: { id: 'group1', title: 'Sprint 1' },
  } as any,
}))

// Mock modules with hoisted class
vi.mock('../monday.service', () => ({
  MondayService: class {
    hasToken() {
      return mockState.hasToken
    }
    async getItem() {
      return mockState.getItemResult
    }
    async getBoardItems() {
      return []
    }
    async updateItem() {
      return { success: true }
    }
    async createItem() {
      return { id: 'new-item' }
    }
  },
}))

vi.mock('../project.service', () => ({
  ProjectService: {
    get: vi.fn(),
    list: vi.fn(() => []),
    recordSync: vi.fn(),
    setError: vi.fn(),
  },
}))

vi.mock('../feature.service', () => ({
  FeatureService: {
    get: vi.fn(),
    list: vi.fn(() => []),
    update: vi.fn(),
  },
}))

vi.mock('../database.service', () => ({
  databaseService: {
    getDb: vi.fn(() => ({
      prepare: vi.fn(() => ({
        run: vi.fn(),
        get: vi.fn(() => null),
        all: vi.fn(() => []),
      })),
    })),
  },
}))

// Import after mocks
import { MondayBidirectionalSyncService } from './monday-bidirectional.service'
import { ProjectService } from '../project.service'
import { FeatureService } from '../feature.service'

// Test data
const mockProject = {
  id: 'project-1',
  name: 'Test Project',
  repoPath: '/tmp/test-repo',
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
  ],
}

const mockFeature = {
  id: 'feature-1',
  name: 'Autenticación de usuarios',
  status: 'active',
  progress: 50,
  mondayItemId: 'monday-item-1',
  mondayItemName: 'Feature de autenticación',
  keywords: ['auth'],
  classifiers: {},
  metadata: {},
}

const mockFeatureUnlinked = {
  id: 'feature-2',
  name: 'Sistema de pagos',
  status: 'active',
  progress: 25,
  keywords: ['pagos'],
  classifiers: {},
  metadata: {},
}

describe('MondayBidirectionalSyncService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Reset mock state
    mockState.hasToken = true
    mockState.getItemResult = {
      id: 'monday-item-1',
      name: 'Feature de autenticación',
      state: 'active',
      column_values: [
        { id: 'status', title: 'Status', text: 'En progreso', value: '{"index":1}' },
        { id: 'numbers', title: 'Progress', text: '50', value: '50' },
      ],
      group: { id: 'group1', title: 'Sprint 1' },
    }
  })

  describe('pushToMonday', () => {
    it('should return error when project not found', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(null)

      const result = await MondayBidirectionalSyncService.pushToMonday(
        'non-existent-project',
        'feature-1'
      )

      expect(result.success).toBe(false)
      expect(result.error).toBe('Proyecto no encontrado')
      expect(result.direction).toBe('push')
    })

    it('should return error when feature not found', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      vi.mocked(FeatureService.get).mockReturnValue(null)

      const result = await MondayBidirectionalSyncService.pushToMonday(
        mockProject.id,
        'non-existent-feature'
      )

      expect(result.success).toBe(false)
      expect(result.error).toBe('Feature no encontrada')
    })

    it('should return error when feature has no Monday item linked', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      vi.mocked(FeatureService.get).mockReturnValue(mockFeatureUnlinked as any)

      const result = await MondayBidirectionalSyncService.pushToMonday(
        mockProject.id,
        mockFeatureUnlinked.id
      )

      expect(result.success).toBe(false)
      expect(result.error).toBe('Feature no está vinculada a un item de Monday')
    })

    it('should return error when Monday token not configured', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      vi.mocked(FeatureService.get).mockReturnValue(mockFeature as any)
      mockState.hasToken = false

      const result = await MondayBidirectionalSyncService.pushToMonday(
        mockProject.id,
        mockFeature.id
      )

      expect(result.success).toBe(false)
      expect(result.error).toBe('Token de Monday no configurado')
    })

    it('should return error when Monday item not found', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      vi.mocked(FeatureService.get).mockReturnValue(mockFeature as any)
      mockState.hasToken = true
      mockState.getItemResult = null

      const result = await MondayBidirectionalSyncService.pushToMonday(
        mockProject.id,
        mockFeature.id
      )

      expect(result.success).toBe(false)
      expect(result.error).toBe('Item de Monday no encontrado')
    })

    it('should push successfully when all conditions met', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      vi.mocked(FeatureService.get).mockReturnValue(mockFeature as any)
      mockState.hasToken = true

      const result = await MondayBidirectionalSyncService.pushToMonday(
        mockProject.id,
        mockFeature.id
      )

      expect(result.direction).toBe('push')
      expect(result.featureId).toBe(mockFeature.id)
      expect(result.mondayItemId).toBe(mockFeature.mondayItemId)
    })
  })

  describe('pullFromMonday', () => {
    it('should return error when project not found', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(null)

      const result = await MondayBidirectionalSyncService.pullFromMonday(
        'non-existent-project',
        'feature-1'
      )

      expect(result.success).toBe(false)
      expect(result.error).toBe('Proyecto no encontrado')
      expect(result.direction).toBe('pull')
    })

    it('should return error when feature not found', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      vi.mocked(FeatureService.get).mockReturnValue(null)

      const result = await MondayBidirectionalSyncService.pullFromMonday(
        mockProject.id,
        'non-existent-feature'
      )

      expect(result.success).toBe(false)
      expect(result.error).toBe('Feature no encontrada')
    })

    it('should return error when feature has no Monday link', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      vi.mocked(FeatureService.get).mockReturnValue(mockFeatureUnlinked as any)

      const result = await MondayBidirectionalSyncService.pullFromMonday(
        mockProject.id,
        mockFeatureUnlinked.id
      )

      expect(result.success).toBe(false)
      expect(result.error).toBe('Feature no está vinculada a un item de Monday')
    })

    it('should pull successfully when all conditions met', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      vi.mocked(FeatureService.get).mockReturnValue(mockFeature as any)
      mockState.hasToken = true

      const result = await MondayBidirectionalSyncService.pullFromMonday(
        mockProject.id,
        mockFeature.id
      )

      expect(result.direction).toBe('pull')
      expect(result.success).toBe(true)
      expect(result.featureId).toBe(mockFeature.id)
    })
  })

  describe('detectConflicts', () => {
    it('should return empty array when project not found', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(null)

      const conflicts = await MondayBidirectionalSyncService.detectConflicts(
        'non-existent-project',
        'feature-1'
      )

      expect(conflicts).toEqual([])
    })

    it('should return empty array when feature has no Monday link', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      vi.mocked(FeatureService.get).mockReturnValue(mockFeatureUnlinked as any)

      const conflicts = await MondayBidirectionalSyncService.detectConflicts(
        mockProject.id,
        mockFeatureUnlinked.id
      )

      expect(conflicts).toEqual([])
    })

    it('should return empty array when Monday token not configured', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      vi.mocked(FeatureService.get).mockReturnValue(mockFeature as any)
      mockState.hasToken = false

      const conflicts = await MondayBidirectionalSyncService.detectConflicts(
        mockProject.id,
        mockFeature.id
      )

      expect(conflicts).toEqual([])
    })
  })

  describe('getConflicts', () => {
    it('should return array of conflicts from database', () => {
      const conflicts = MondayBidirectionalSyncService.getConflicts(mockProject.id)

      expect(Array.isArray(conflicts)).toBe(true)
    })
  })

  describe('resolveConflict', () => {
    it('should return false when conflict not found', async () => {
      const result = await MondayBidirectionalSyncService.resolveConflict({
        conflictId: 'non-existent-conflict',
        resolution: 'use_local',
      })

      expect(result).toBe(false)
    })
  })
})
