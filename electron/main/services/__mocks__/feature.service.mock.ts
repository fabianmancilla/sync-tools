/**
 * Mock for FeatureService
 */
import { vi } from 'vitest'
import type { LocalFeature } from '../../../../shared/types/feature.types'

export const mockFeature: LocalFeature = {
  id: 'feature-1',
  name: 'Autenticación de usuarios',
  description: 'Sistema de login y registro',
  keywords: ['auth', 'login', 'registro', 'usuarios'],
  path: 'src/features/auth',
  status: 'active',
  progress: 50,
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-15T00:00:00.000Z',
  mondayItemId: 'monday-item-1',
  mondayItemName: 'Feature de autenticación',
  classifiers: {
    type: 'feature',
    priority: 'high',
  },
  metadata: {
    complexity: 'medium',
  },
}

export const mockFeatureUnlinked: LocalFeature = {
  id: 'feature-2',
  name: 'Sistema de pagos',
  description: 'Integración con pasarela de pago',
  keywords: ['pagos', 'stripe', 'checkout'],
  path: 'src/features/payments',
  status: 'active',
  progress: 25,
  createdAt: '2024-01-02T00:00:00.000Z',
  updatedAt: '2024-01-10T00:00:00.000Z',
  classifiers: {},
  metadata: {},
}

export const mockFeatures: LocalFeature[] = [
  mockFeature,
  mockFeatureUnlinked,
  {
    id: 'feature-3',
    name: 'Dashboard de analytics',
    description: 'Panel de métricas y reportes',
    keywords: ['analytics', 'dashboard', 'metricas'],
    path: 'src/features/analytics',
    status: 'completed',
    progress: 100,
    createdAt: '2024-01-03T00:00:00.000Z',
    updatedAt: '2024-01-12T00:00:00.000Z',
    mondayItemId: 'monday-item-3',
    mondayItemName: 'Dashboard analytics',
    classifiers: {},
    metadata: {},
  },
]

export const createMockFeatureService = () => ({
  get: vi.fn((projectId: string, featureId: string) => {
    return mockFeatures.find((f) => f.id === featureId) || null
  }),
  list: vi.fn((projectId: string) => mockFeatures),
  create: vi.fn((projectId: string, data: Partial<LocalFeature>) => ({
    ...mockFeatureUnlinked,
    ...data,
    id: `feature-${Date.now()}`,
  })),
  update: vi.fn((projectId: string, featureId: string, updates: Partial<LocalFeature>) => {
    const feature = mockFeatures.find((f) => f.id === featureId)
    if (!feature) return null
    return { ...feature, ...updates }
  }),
  delete: vi.fn(() => true),
})

export const MockFeatureService = createMockFeatureService()
