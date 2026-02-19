/**
 * Tests for HomologationService
 * Covers: Analyze matches, Apply suggestions, Bulk apply, Report management
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Mock state using vi.hoisted
const mockState = vi.hoisted(() => ({
  hasToken: true,
  boardItems: [
    { id: 'monday-1', name: 'Auth Feature', state: 'active', column_values: [] },
    { id: 'monday-2', name: 'Payments', state: 'active', column_values: [] },
  ],
}))

// Mock modules
vi.mock('../monday.service', () => ({
  MondayService: class {
    hasToken() {
      return mockState.hasToken
    }
    async getItem() {
      return null
    }
    async getBoardItems() {
      return mockState.boardItems
    }
    async updateItem() {
      return { success: true }
    }
    async createItem() {
      return { id: 'new-item', name: 'New' }
    }
  },
}))

vi.mock('../project.service', () => ({
  ProjectService: {
    get: vi.fn(),
    list: vi.fn(() => []),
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

vi.mock('../ai/ai.service', () => ({
  AIService: {
    getInstance: vi.fn(() => ({
      complete: vi.fn(async () => ({
        success: true,
        content: JSON.stringify([
          {
            localFeatureId: 'feature-2',
            action: 'link',
            mondayItemId: 'monday-2',
            confidence: 0.85,
            reason: 'Match por nombre',
          },
        ]),
        provider: 'openai',
      })),
      isConfigured: vi.fn(() => true),
    })),
  },
}))

// Import after mocks
import { HomologationService, getHomologationService } from './homologation.service'
import { ProjectService } from '../project.service'
import { FeatureService } from '../feature.service'

// Test data
const mockProject = {
  id: 'project-1',
  name: 'Test Project',
  repoPath: '/tmp/test-repo',
  mondayBoardId: 'board-123',
  mondayToken: 'test-monday-token',
  mondayFieldMappings: [],
}

const mockFeatures = [
  {
    id: 'feature-1',
    name: 'Autenticación',
    keywords: ['auth'],
    progress: 50,
    mondayItemId: 'monday-1',
  },
  {
    id: 'feature-2',
    name: 'Pagos',
    keywords: ['pagos'],
    progress: 25,
  },
]

describe('HomologationService', () => {
  let service: HomologationService

  beforeEach(() => {
    vi.clearAllMocks()
    // Reset mock state
    mockState.hasToken = true
    mockState.boardItems = [
      { id: 'monday-1', name: 'Auth Feature', state: 'active', column_values: [] },
      { id: 'monday-2', name: 'Payments', state: 'active', column_values: [] },
    ]
    // Reset singleton
    ;(HomologationService as any).instance = null
    service = HomologationService.getInstance()
  })

  afterEach(() => {
    ;(HomologationService as any).instance = null
  })

  describe('getInstance', () => {
    it('should return singleton instance', () => {
      const instance1 = HomologationService.getInstance()
      const instance2 = HomologationService.getInstance()

      expect(instance1).toBe(instance2)
    })

    it('should be accessible via getHomologationService helper', () => {
      const instance = getHomologationService()
      expect(instance).toBe(service)
    })
  })

  describe('analyze', () => {
    it('should throw error when project not found', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(null)

      await expect(service.analyze({ projectId: 'non-existent' })).rejects.toThrow(
        'Proyecto no encontrado'
      )
    })

    it('should throw error when Monday board not configured', async () => {
      const projectWithoutBoard = { ...mockProject, mondayBoardId: null }
      vi.mocked(ProjectService.get).mockReturnValue(projectWithoutBoard as any)

      await expect(service.analyze({ projectId: mockProject.id })).rejects.toThrow(
        'Proyecto no tiene board de Monday configurado'
      )
    })

    it('should throw error when Monday token not configured', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      mockState.hasToken = false

      await expect(service.analyze({ projectId: mockProject.id })).rejects.toThrow(
        'Token de Monday no configurado'
      )
    })

    it('should return empty report when no unlinked features', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      vi.mocked(FeatureService.list).mockReturnValue([mockFeatures[0]] as any)
      mockState.hasToken = true

      const report = await service.analyze({ projectId: mockProject.id })

      expect(report.suggestions).toHaveLength(0)
      expect(report.stats.unlinkedFeatures).toBe(0)
    })

    it('should analyze and return report with stats', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      vi.mocked(FeatureService.list).mockReturnValue(mockFeatures as any)
      mockState.hasToken = true

      const report = await service.analyze({ projectId: mockProject.id })

      expect(report.projectId).toBe(mockProject.id)
      expect(report.analyzedAt).toBeDefined()
      expect(report.stats).toBeDefined()
      expect(report.stats.totalLocalFeatures).toBeGreaterThan(0)
    })

    it('should filter suggestions by minimum confidence', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      vi.mocked(FeatureService.list).mockReturnValue(mockFeatures as any)
      mockState.hasToken = true

      const report = await service.analyze({
        projectId: mockProject.id,
        minConfidence: 0.9,
      })

      const lowConfidenceSuggestions = report.suggestions.filter((s) => s.confidence < 0.9)
      expect(lowConfidenceSuggestions).toHaveLength(0)
    })
  })

  describe('apply', () => {
    it('should return error when no report available', async () => {
      const result = await service.apply({
        projectId: mockProject.id,
        suggestionId: 'sug-123',
      })

      expect(result.success).toBe(false)
      expect(result.error).toBe('No hay reporte de homologación disponible')
    })
  })

  describe('bulkApply', () => {
    it('should return results for empty suggestion list', async () => {
      const result = await service.bulkApply({
        projectId: mockProject.id,
        suggestionIds: [],
      })

      expect(result.total).toBe(0)
      expect(result.successful).toBe(0)
      expect(result.failed).toBe(0)
    })
  })

  describe('getReport', () => {
    it('should return null when no report exists', () => {
      const report = service.getReport('non-existent-project')

      expect(report).toBeNull()
    })
  })
})
