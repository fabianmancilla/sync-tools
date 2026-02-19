import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('fs', () => ({
  statSync: vi.fn(() => ({ size: 1024 })),
}))

vi.mock('electron', () => ({
  nativeImage: {
    createFromPath: vi.fn(() => ({
      getSize: () => ({ width: 800, height: 600 }),
      resize: vi.fn().mockReturnThis(),
      toJPEG: vi.fn(() => Buffer.from('fake-jpeg-data')),
    })),
  },
}))

const mockChatStream = vi.fn()
const mockIsAvailable = vi.fn()
const mockGetProviderCapabilities = vi.fn()

vi.mock('./ai/ai.service', () => ({
  getAIService: vi.fn(() => ({
    isAvailable: mockIsAvailable,
    chatStream: mockChatStream,
    getProviderCapabilities: mockGetProviderCapabilities,
  })),
}))

vi.mock('./feature.service', () => ({
  FeatureService: {
    create: vi.fn((projectId: string, data: { name: string }) => ({
      id: `feat-${data.name.toLowerCase().replace(/\s/g, '-')}`,
      ...data,
    })),
  },
}))

vi.mock('../../../shared/lib/json-utils', () => ({
  extractJSON: vi.fn((text: string) => {
    try {
      return JSON.parse(text)
    } catch {
      return null
    }
  }),
}))

import { statSync } from 'fs'
import { MockupAnalysisService } from './mockup-analysis.service'
import { FeatureService } from './feature.service'

describe('MockupAnalysisService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockIsAvailable.mockResolvedValue(true)
    mockGetProviderCapabilities.mockReturnValue({ supportsVision: true })
  })

  describe('analyze', () => {
    it('rechaza formato de imagen no soportado', async () => {
      const result = await MockupAnalysisService.analyze({
        projectId: 'p1',
        imagePath: '/test/mockup.bmp',
      })
      expect(result.success).toBe(false)
      expect(result.error).toContain('no soportado')
    })

    it('rechaza si no hay IA configurada', async () => {
      mockIsAvailable.mockResolvedValue(false)

      const result = await MockupAnalysisService.analyze({
        projectId: 'p1',
        imagePath: '/test/mockup.png',
      })
      expect(result.success).toBe(false)
      expect(result.error).toContain('proveedor de IA')
    })

    it('rechaza si el proveedor no soporta visión', async () => {
      mockGetProviderCapabilities.mockReturnValue({ supportsVision: false })

      const result = await MockupAnalysisService.analyze({
        projectId: 'p1',
        imagePath: '/test/mockup.png',
      })
      expect(result.success).toBe(false)
      expect(result.error).toContain('soporte de visión')
    })

    it('rechaza imagen mayor a 10MB', async () => {
      vi.mocked(statSync).mockReturnValue({ size: 15 * 1024 * 1024 } as ReturnType<typeof statSync>)

      const result = await MockupAnalysisService.analyze({
        projectId: 'p1',
        imagePath: '/test/mockup.png',
      })
      expect(result.success).toBe(false)
      expect(result.error).toContain('demasiado grande')
      expect(result.error).toContain('MB')
    })

    it('retorna elementos cuando el LLM responde correctamente', async () => {
      vi.mocked(statSync).mockReturnValue({ size: 1024 } as ReturnType<typeof statSync>)

      const aiResponse = JSON.stringify({
        elements: [
          { name: 'Pantalla Login', nature: 'pantalla', description: 'Formulario de login' },
          { name: 'Botón Enviar', nature: 'accion' },
        ],
      })

      mockChatStream.mockImplementation(
        async (_msgs: unknown, _opts: unknown, onChunk: (c: string) => void) => {
          onChunk(aiResponse)
          return { success: true }
        }
      )

      const result = await MockupAnalysisService.analyze({
        projectId: 'p1',
        imagePath: '/test/mockup.png',
      })

      expect(result.success).toBe(true)
      expect(result.elements).toHaveLength(2)
      expect(result.elements![0].name).toBe('Pantalla Login')
      expect(result.elements![0].nature).toBe('pantalla')
    })

    it('maneja respuesta de LLM no parseable', async () => {
      vi.mocked(statSync).mockReturnValue({ size: 1024 } as ReturnType<typeof statSync>)
      mockChatStream.mockImplementation(
        async (_msgs: unknown, _opts: unknown, onChunk: (c: string) => void) => {
          onChunk('esto no es JSON válido')
          return { success: true }
        }
      )

      const result = await MockupAnalysisService.analyze({
        projectId: 'p1',
        imagePath: '/test/mockup.png',
      })
      expect(result.success).toBe(false)
      expect(result.error).toContain('interpretar')
    })
  })

  describe('createFromElements', () => {
    it('crea features recursivamente', () => {
      const elements = [
        {
          name: 'Header',
          nature: 'componente' as const,
          children: [
            { name: 'Logo', nature: 'componente' as const },
            { name: 'Navegación', nature: 'componente' as const },
          ],
        },
        { name: 'Botón Enviar', nature: 'accion' as const },
      ]

      const result = MockupAnalysisService.createFromElements('p1', elements, 'parent-1')

      expect(result.success).toBe(true)
      expect(result.createdFeatureIds).toHaveLength(4)
      expect(FeatureService.create).toHaveBeenCalledTimes(4)

      // Primer feature creado con parent-1
      expect(FeatureService.create).toHaveBeenCalledWith(
        'p1',
        expect.objectContaining({ name: 'Header', parentFeatureId: 'parent-1' }),
        expect.objectContaining({ skipActivityLog: true })
      )
    })

    it('valida naturalezas inválidas a componente', () => {
      const elements = [{ name: 'Elemento', nature: 'invalido' as any }]

      const result = MockupAnalysisService.createFromElements('p1', elements)

      expect(result.success).toBe(true)
      expect(FeatureService.create).toHaveBeenCalledWith(
        'p1',
        expect.objectContaining({ nature: 'componente' }),
        expect.anything()
      )
    })

    it('limita a 15 elementos', () => {
      const elements = Array.from({ length: 20 }, (_, i) => ({
        name: `Elem ${i}`,
        nature: 'componente' as const,
      }))

      const result = MockupAnalysisService.createFromElements('p1', elements)

      expect(result.success).toBe(true)
      expect(result.createdFeatureIds).toHaveLength(15)
    })
  })
})
