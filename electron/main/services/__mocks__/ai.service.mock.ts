/**
 * Mock for AIService
 */
import { vi } from 'vitest'

export interface MockAIResponse {
  success: boolean
  content: string
  provider?: string
  tokensUsed?: number
}

// Default successful homologation response
export const mockHomologationResponse: MockAIResponse = {
  success: true,
  content: JSON.stringify([
    {
      localFeatureId: 'feature-2',
      action: 'link',
      mondayItemId: 'monday-item-2',
      confidence: 0.85,
      reason: 'Coincidencia por nombre: Sistema de pagos',
      enrichmentSuggestions: [
        {
          field: 'description',
          suggestedValue: 'Integración completa con Stripe para procesar pagos',
          source: 'monday',
        },
      ],
    },
  ]),
  provider: 'openai',
  tokensUsed: 500,
}

// Mock code analysis response
export const mockCodeAnalysisResponse: MockAIResponse = {
  success: true,
  content: JSON.stringify({
    progress: 65,
    confidence: 0.9,
    indicators: [
      { type: 'tests', weight: 0.3, value: 0.7, reason: '70% de tests pasando' },
      { type: 'implementation', weight: 0.5, value: 0.6, reason: '60% del código implementado' },
      { type: 'documentation', weight: 0.2, value: 0.5, reason: 'Documentación parcial' },
    ],
    summary: 'Feature en buen progreso, falta completar edge cases',
  }),
  provider: 'anthropic',
  tokensUsed: 300,
}

let mockResponse = mockHomologationResponse

export const setMockAIResponse = (response: MockAIResponse) => {
  mockResponse = response
}

export const resetMockAIResponse = () => {
  mockResponse = mockHomologationResponse
}

export const createMockAIService = () => ({
  complete: vi.fn(async (prompt: string) => mockResponse),
  analyzeCode: vi.fn(async () => mockCodeAnalysisResponse),
  isConfigured: vi.fn(() => true),
})

export const MockAIService = {
  getInstance: vi.fn(() => createMockAIService()),
}
