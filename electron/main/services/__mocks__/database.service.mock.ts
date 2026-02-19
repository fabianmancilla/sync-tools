/**
 * Mock for DatabaseService
 */
import { vi } from 'vitest'

interface MockDbRow {
  [key: string]: unknown
}

// In-memory storage for mock database
const mockTables: Map<string, MockDbRow[]> = new Map()

export const resetMockDatabase = () => {
  mockTables.clear()
}

export const getMockTableData = (tableName: string): MockDbRow[] => {
  return mockTables.get(tableName) || []
}

export const setMockTableData = (tableName: string, data: MockDbRow[]) => {
  mockTables.set(tableName, data)
}

export const createMockPreparedStatement = (queryType: 'run' | 'get' | 'all' = 'all') => ({
  run: vi.fn((...args: unknown[]) => {
    return { changes: 1, lastInsertRowid: Date.now() }
  }),
  get: vi.fn((...args: unknown[]) => {
    // Return first item from relevant table or null
    return null
  }),
  all: vi.fn((...args: unknown[]) => {
    return []
  }),
})

export const createMockDb = () => ({
  prepare: vi.fn((sql: string) => {
    const stmt = createMockPreparedStatement()

    // Customize behavior based on SQL query
    if (sql.includes('SELECT') && sql.includes('sync_conflicts')) {
      stmt.all = vi.fn(() => getMockTableData('sync_conflicts'))
      stmt.get = vi.fn(() => getMockTableData('sync_conflicts')[0] || null)
    }

    if (sql.includes('SELECT') && sql.includes('homologation_reports')) {
      stmt.all = vi.fn(() => getMockTableData('homologation_reports'))
      stmt.get = vi.fn(() => getMockTableData('homologation_reports')[0] || null)
    }

    if (sql.includes('SELECT name FROM sqlite_master')) {
      stmt.get = vi.fn(() => ({ name: 'homologation_reports' }))
    }

    return stmt
  }),
  exec: vi.fn(),
  close: vi.fn(),
})

export const createMockDatabaseService = () => ({
  getDb: vi.fn(() => createMockDb()),
  close: vi.fn(),
})

export const mockDatabaseService = createMockDatabaseService()
