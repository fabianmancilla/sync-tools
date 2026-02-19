/**
 * Vitest setup file - configures mocks for all tests
 */
import { vi, beforeEach, afterEach } from 'vitest'

// Mock Electron modules
vi.mock('electron', () => ({
  BrowserWindow: {
    getAllWindows: vi.fn(() => []),
  },
  app: {
    getPath: vi.fn(() => '/tmp/sync-tools-test'),
  },
}))

// Mock database service
vi.mock('../database.service', () => ({
  databaseService: {
    getDb: vi.fn(() => ({
      prepare: vi.fn(() => ({
        run: vi.fn(),
        get: vi.fn(),
        all: vi.fn(() => []),
      })),
    })),
  },
}))

// Reset all mocks between tests
beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  vi.restoreAllMocks()
})
