/**
 * Mock for MondayService
 */
import { vi } from 'vitest'
import type { MondayItem } from '../monday.service'

export const mockMondayItem: MondayItem = {
  id: 'monday-item-1',
  name: 'Feature de autenticación',
  state: 'active',
  column_values: [
    { id: 'status', title: 'Status', text: 'En progreso', value: '{"index":1}' },
    { id: 'numbers', title: 'Progress', text: '50', value: '50' },
  ],
  group: { id: 'group1', title: 'Sprint 1' },
}

export const mockMondayItems: MondayItem[] = [
  mockMondayItem,
  {
    id: 'monday-item-2',
    name: 'Sistema de pagos',
    state: 'active',
    column_values: [{ id: 'status', title: 'Status', text: 'Pendiente', value: '{"index":0}' }],
    group: { id: 'group1', title: 'Sprint 1' },
  },
  {
    id: 'monday-item-3',
    name: 'Dashboard analytics',
    state: 'active',
    column_values: [{ id: 'status', title: 'Status', text: 'Completado', value: '{"index":2}' }],
    group: { id: 'group2', title: 'Sprint 2' },
  },
]

export const createMockMondayService = () => ({
  hasToken: vi.fn(() => true),
  getItem: vi.fn(async (itemId: string) => {
    return mockMondayItems.find((i) => i.id === itemId) || null
  }),
  getBoardItems: vi.fn(async () => mockMondayItems),
  updateItem: vi.fn(async () => ({ success: true })),
  createItem: vi.fn(async (_boardId: string, name: string) => ({
    id: `new-item-${Date.now()}`,
    name,
  })),
  createUpdate: vi.fn(async () => ({ success: true })),
  changeStatus: vi.fn(async () => ({ success: true })),
})

export const MockMondayService = vi.fn().mockImplementation(() => createMockMondayService())
