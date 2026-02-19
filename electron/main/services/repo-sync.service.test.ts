/**
 * Tests for RepoSyncService
 * Covers: Clone management, Fetch operations, Size calculations, Cleanup
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Mock electron app
vi.mock('electron', () => ({
  app: {
    getPath: vi.fn(() => '/mock/home'),
  },
}))

// Mock fs module
const mockExistsSync = vi.fn()
const mockMkdirSync = vi.fn()
const mockRmSync = vi.fn()
const mockReaddirSync = vi.fn()
const mockStatSync = vi.fn()

vi.mock('fs', () => ({
  existsSync: (...args: unknown[]) => mockExistsSync(...args),
  mkdirSync: (...args: unknown[]) => mockMkdirSync(...args),
  rmSync: (...args: unknown[]) => mockRmSync(...args),
  readdirSync: (...args: unknown[]) => mockReaddirSync(...args),
  statSync: (...args: unknown[]) => mockStatSync(...args),
}))

// Mock child_process
const mockExecSync = vi.fn()
const mockSpawn = vi.fn()

vi.mock('child_process', () => ({
  execSync: (...args: unknown[]) => mockExecSync(...args),
  spawn: (...args: unknown[]) => mockSpawn(...args),
}))

// Import after mocks
import { RepoSyncService } from './repo-sync.service'

describe('RepoSyncService', () => {
  let service: RepoSyncService

  beforeEach(() => {
    vi.clearAllMocks()
    mockExistsSync.mockReturnValue(true)
    service = new RepoSyncService()
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  describe('getLocalPath', () => {
    it('should return correct path for owner and repo', () => {
      const path = service.getLocalPath('owner', 'repo')
      expect(path).toBe('/mock/home/.sync-tools/repos/owner/repo')
    })
  })

  describe('hasLocalClone', () => {
    it('should return true when .git directory exists', () => {
      mockExistsSync.mockReturnValue(true)
      const result = service.hasLocalClone('owner', 'repo')
      expect(result).toBe(true)
    })

    it('should return false when .git directory does not exist', () => {
      mockExistsSync.mockReturnValue(false)
      const result = service.hasLocalClone('owner', 'repo')
      expect(result).toBe(false)
    })
  })

  describe('getRepoInfo', () => {
    it('should return not_cloned status when clone does not exist', () => {
      mockExistsSync.mockReturnValue(false)
      const info = service.getRepoInfo('owner', 'repo')
      expect(info.exists).toBe(false)
      expect(info.status).toBe('not_cloned')
    })

    it('should return synced status with info when clone exists', () => {
      mockExistsSync.mockReturnValue(true)
      mockExecSync
        .mockReturnValueOnce('main\n') // branch
        .mockReturnValueOnce('abc123\n') // commit
        .mockReturnValueOnce('2024-01-01T00:00:00Z\n') // date

      const info = service.getRepoInfo('owner', 'repo')
      expect(info.exists).toBe(true)
      expect(info.status).toBe('synced')
      expect(info.currentBranch).toBe('main')
      expect(info.latestCommit).toBe('abc123')
    })

    it('should return error status when git commands fail', () => {
      mockExistsSync.mockReturnValue(true)
      mockExecSync.mockImplementation(() => {
        throw new Error('Git error')
      })

      const info = service.getRepoInfo('owner', 'repo')
      expect(info.exists).toBe(true)
      expect(info.status).toBe('error')
    })
  })

  describe('removeClone', () => {
    it('should return true when path does not exist', () => {
      mockExistsSync.mockReturnValue(false)
      const result = service.removeClone('owner', 'repo')
      expect(result).toBe(true)
    })

    it('should return false when removal fails', () => {
      mockExistsSync.mockReturnValue(true)
      mockRmSync.mockImplementation(() => {
        throw new Error('Permission denied')
      })

      const result = service.removeClone('owner', 'repo')
      expect(result).toBe(false)
    })
  })

  describe('listClones', () => {
    it('should return empty array when base path does not exist', () => {
      mockExistsSync.mockReturnValue(false)
      const clones = service.listClones()
      expect(clones).toEqual([])
    })

    // Note: Tests requiring require('fs').readdirSync mocking are skipped
    // as they require more complex setup. Integration tests cover this.
  })

  describe('cleanupOrphanedClones', () => {
    it('should return empty array when no clones exist', () => {
      mockExistsSync.mockReturnValue(false)
      const activeRepos = [{ owner: 'owner1', repo: 'repo1' }]
      const removed = service.cleanupOrphanedClones(activeRepos)
      expect(removed).toEqual([])
    })
  })

  describe('getCloneSize', () => {
    it('should return 0 when path does not exist', () => {
      mockExistsSync.mockReturnValue(false)
      const size = service.getCloneSize('owner', 'repo')
      expect(size).toBe(0)
    })

    it('should return size in bytes', () => {
      mockExistsSync.mockReturnValue(true)
      mockExecSync.mockReturnValue('1024\t/path/to/repo\n')

      const size = service.getCloneSize('owner', 'repo')
      expect(size).toBe(1024 * 1024) // 1024 KB = 1048576 bytes
    })

    it('should return 0 on error', () => {
      mockExistsSync.mockReturnValue(true)
      mockExecSync.mockImplementation(() => {
        throw new Error('du failed')
      })

      const size = service.getCloneSize('owner', 'repo')
      expect(size).toBe(0)
    })
  })

  describe('getTotalClonesSize', () => {
    it('should return empty result when no clones exist', () => {
      mockExistsSync.mockReturnValue(false)
      const result = service.getTotalClonesSize()
      expect(result.totalBytes).toBe(0)
      expect(result.clones).toHaveLength(0)
    })
  })

  describe('getBasePath', () => {
    it('should return the base path for clones', () => {
      const basePath = service.getBasePath()
      expect(basePath).toBe('/mock/home/.sync-tools/repos')
    })
  })
})
