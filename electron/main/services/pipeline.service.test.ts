/**
 * Tests for PipelineService
 * Covers: State management, Running status, Cancellation
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Mock fs module first
vi.mock('fs', () => ({
  existsSync: vi.fn(() => true),
  mkdirSync: vi.fn(),
  writeFileSync: vi.fn(),
  readFileSync: vi.fn(() =>
    JSON.stringify({
      features_affected: [{ feature_id: 'f1', feature_name: 'Feature 1' }],
    })
  ),
}))

// Mock path
vi.mock('path', () => ({
  join: vi.fn((...args: string[]) => args.join('/')),
  dirname: vi.fn((p: string) => p.split('/').slice(0, -1).join('/')),
}))

// Mock Electron
vi.mock('electron', () => ({
  BrowserWindow: {
    getAllWindows: vi.fn(() => [{ webContents: { send: vi.fn() } }]),
  },
}))

// Mock services
vi.mock('./project.service', () => ({
  ProjectService: {
    get: vi.fn(),
    list: vi.fn(() => []),
    recordSync: vi.fn(),
    setError: vi.fn(),
    addSyncHistory: vi.fn(),
  },
}))

vi.mock('./feature.service', () => ({
  FeatureService: {
    get: vi.fn(),
    list: vi.fn(() => []),
    update: vi.fn(),
  },
}))

vi.mock('./monday.service', () => ({
  MondayService: class {
    hasToken() {
      return true
    }
    async getItem() {
      return null
    }
    async updateItem() {
      return {}
    }
    async createItem() {
      return { id: 'new' }
    }
    async createUpdate() {
      return {}
    }
    async changeStatus() {
      return {}
    }
  },
}))

vi.mock('./hitl.service', () => ({
  hitlService: {
    getSettings: vi.fn(() => ({
      mode: 'off',
      confidenceThreshold: 0.7,
    })),
    addAction: vi.fn(),
    getApprovedActions: vi.fn(() => []),
    markAsExecuted: vi.fn(),
  },
}))

vi.mock('./notification.service', () => ({
  notificationService: {
    notifyHITLPending: vi.fn(),
  },
}))

// Mock scripts
vi.mock('../../../scripts/1-detector', () => ({
  Detector: class {
    async detect() {
      return { has_changes: false }
    }
  },
}))

vi.mock('../../../scripts/2-interpreter', () => ({
  Interpreter: class {
    analyze() {
      return { features_affected: [] }
    }
  },
}))

vi.mock('../../../scripts/3-decider', () => ({
  Decider: class {
    decide() {
      return {
        should_sync: false,
        reason: 'No changes',
        actions: [],
        manual_review: [],
      }
    }
  },
}))

vi.mock('../../../scripts/4-synchronizer', () => ({
  Synchronizer: class {
    async sync() {
      return { success: true }
    }
  },
}))

// Import after mocks
import { PipelineService } from './pipeline.service'
import { ProjectService } from './project.service'
import { hitlService } from './hitl.service'

// Test data
const mockProject = {
  id: 'project-1',
  name: 'Test Project',
  repoPath: '/tmp/test-repo',
  mondayBoardId: 'board-123',
  mondayToken: 'test-token',
  features: [],
}

describe('PipelineService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getState', () => {
    it('should return idle state by default', () => {
      const state = PipelineService.getState('some-project')

      expect(state.stage).toBe('idle')
      expect(state.progress).toBe(0)
    })
  })

  describe('isRunning', () => {
    it('should return false when no pipeline is running', () => {
      expect(PipelineService.isRunning()).toBe(false)
    })

    it('should return false for specific project when not running', () => {
      expect(PipelineService.isRunning('project-1')).toBe(false)
    })
  })

  describe('getActiveProjectId', () => {
    it('should return null when no pipeline is running', () => {
      expect(PipelineService.getActiveProjectId()).toBeNull()
    })
  })

  describe('cancel', () => {
    it('should return false when no pipeline running', () => {
      const result = PipelineService.cancel('some-project')
      expect(result).toBe(false)
    })
  })

  describe('run', () => {
    it('should throw error when project not found', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(null)

      await expect(
        PipelineService.run({ projectId: 'non-existent', dryRun: true })
      ).rejects.toThrow('Project not found')
    })

    it('should throw error when repo path not found', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)

      const { existsSync } = await import('fs')
      vi.mocked(existsSync).mockImplementation((path) => {
        if (path === '/tmp/test-repo') return false
        return true
      })

      await expect(
        PipelineService.run({ projectId: mockProject.id, dryRun: true })
      ).rejects.toThrow('Repository path not found')
    })

    it('should complete with empty report when no changes detected', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)

      const { existsSync } = await import('fs')
      vi.mocked(existsSync).mockReturnValue(true)

      const report = await PipelineService.run({
        projectId: mockProject.id,
        dryRun: true,
      })

      expect(report).toBeDefined()
      expect(report.summary.total_actions).toBe(0)
    })
  })

  describe('runStage', () => {
    it('should run single stage and return result', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)

      const { existsSync } = await import('fs')
      vi.mocked(existsSync).mockReturnValue(true)

      const result = await PipelineService.runStage(mockProject.id, 'detecting')

      expect(result.stage).toBe('detecting')
      expect(typeof result.success).toBe('boolean')
    })
  })

  describe('getStageOutput', () => {
    it('should return null when project not found', () => {
      vi.mocked(ProjectService.get).mockReturnValue(null)

      const output = PipelineService.getStageOutput('non-existent', 'detecting')
      expect(output).toBeNull()
    })
  })

  describe('executeApprovedActions', () => {
    it('should throw error when project not found', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(null)

      await expect(PipelineService.executeApprovedActions('non-existent')).rejects.toThrow(
        'Project not found'
      )
    })

    it('should return empty report when no approved actions', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      vi.mocked(hitlService.getApprovedActions).mockReturnValue([])

      const report = await PipelineService.executeApprovedActions(mockProject.id)

      expect(report.summary.total_actions).toBe(0)
      expect(report.results).toHaveLength(0)
    })

    it('should execute approved actions', async () => {
      vi.mocked(ProjectService.get).mockReturnValue(mockProject as any)
      vi.mocked(hitlService.getApprovedActions).mockReturnValue([
        {
          id: 'action-1',
          projectId: mockProject.id,
          featureId: 'f1',
          featureName: 'Feature 1',
          type: 'update_task',
          target: 'monday:12345',
          field: 'status',
          value: 'Done',
          confidence: 0.9,
          status: 'approved',
          createdAt: new Date().toISOString(),
        },
      ])

      const report = await PipelineService.executeApprovedActions(mockProject.id)

      expect(report.summary.total_actions).toBe(1)
      expect(report.mode).toBe('apply')
    })
  })
})
