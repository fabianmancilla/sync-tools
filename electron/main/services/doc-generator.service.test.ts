import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('fs', () => ({
  existsSync: vi.fn(() => true),
  mkdirSync: vi.fn(),
  readFileSync: vi.fn(() => '{"entries":[]}'),
  writeFileSync: vi.fn(),
}))

vi.mock('./feature.service', () => ({
  FeatureService: {
    list: vi.fn(() => []),
  },
}))

vi.mock('./project-folder.service', () => ({
  ProjectFolderService: {
    writeDocument: vi.fn((_folder: string, _rel: string, _content: string) => '/test/output.md'),
    updateManifest: vi.fn(),
  },
}))

const mockIsAvailable = vi.fn()
const mockComplete = vi.fn()

vi.mock('./ai/ai.service', () => ({
  getAIService: vi.fn(() => ({
    isAvailable: mockIsAvailable,
    complete: mockComplete,
  })),
}))

import { FeatureService } from './feature.service'
import { ProjectFolderService } from './project-folder.service'
import { DocGeneratorService, computeTreeHash } from './doc-generator.service'
import type { LocalFeature } from '../../../shared/types/feature.types'

function makeFeature(overrides: Partial<LocalFeature> = {}): LocalFeature {
  return {
    id: overrides.id || `f-${Math.random().toString(36).slice(2, 8)}`,
    projectId: 'p1',
    name: overrides.name || 'Feature',
    description: overrides.description || '',
    status: overrides.status || 'active',
    keywords: overrides.keywords || [],
    parentFeatureId: overrides.parentFeatureId || null,
    nature: overrides.nature || null,
    metadata: overrides.metadata || null,
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
    sortOrder: overrides.sortOrder || 0,
  }
}

describe('computeTreeHash', () => {
  it('genera un hash MD5 consistente', () => {
    const features = [
      makeFeature({ name: 'A', nature: 'pantalla', status: 'active' }),
      makeFeature({ name: 'B', nature: 'componente', status: 'completed' }),
    ]
    const hash1 = computeTreeHash(features)
    const hash2 = computeTreeHash(features)

    expect(hash1).toBe(hash2)
    expect(hash1).toMatch(/^[a-f0-9]{32}$/)
  })

  it('cambia cuando los features cambian', () => {
    const features1 = [makeFeature({ name: 'A', nature: 'pantalla', status: 'active' })]
    const features2 = [makeFeature({ name: 'A', nature: 'pantalla', status: 'completed' })]

    expect(computeTreeHash(features1)).not.toBe(computeTreeHash(features2))
  })

  it('es independiente del orden de los features', () => {
    const a = makeFeature({ name: 'A', nature: 'pantalla', status: 'active' })
    const b = makeFeature({ name: 'B', nature: 'componente', status: 'active' })

    expect(computeTreeHash([a, b])).toBe(computeTreeHash([b, a]))
  })
})

describe('DocGeneratorService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockIsAvailable.mockResolvedValue(false)
  })

  it('retorna error si el proyecto no tiene elementos', async () => {
    vi.mocked(FeatureService.list).mockReturnValue([])

    const result = await DocGeneratorService.generate({
      projectId: 'p1',
      projectName: 'Test',
      folderPath: '/test',
      docType: 'prd',
    })

    expect(result.success).toBe(false)
    expect(result.error).toContain('no tiene elementos')
  })

  it('retorna error para tipo de documento desconocido', async () => {
    vi.mocked(FeatureService.list).mockReturnValue([
      makeFeature({ name: 'Módulo Auth', parentFeatureId: null }),
    ])

    const result = await DocGeneratorService.generate({
      projectId: 'p1',
      projectName: 'Test',
      folderPath: '/test',
      docType: 'unknown-type' as any,
    })

    expect(result.success).toBe(false)
    expect(result.error).toContain('no soportado')
  })

  describe('genera PRD', () => {
    it('genera markdown válido con estructura del proyecto', async () => {
      vi.mocked(FeatureService.list).mockReturnValue([
        makeFeature({ id: 'mod1', name: 'Auth', parentFeatureId: null }),
        makeFeature({
          id: 'f1',
          name: 'Login',
          parentFeatureId: 'mod1',
          nature: 'pantalla',
          status: 'completed',
        }),
        makeFeature({
          id: 'f2',
          name: 'Registrar',
          parentFeatureId: 'mod1',
          nature: 'accion',
          status: 'active',
        }),
      ])

      const result = await DocGeneratorService.generate({
        projectId: 'p1',
        projectName: 'Mi App',
        folderPath: '/test',
        docType: 'prd',
      })

      expect(result.success).toBe(true)
      expect(result.markdown).toContain('# PRD: Mi App')
      expect(result.markdown).toContain('Auth')
      expect(result.markdown).toContain('Estructura del Proyecto')

      // Guarda en manifest con hash
      expect(ProjectFolderService.updateManifest).toHaveBeenCalledWith(
        '/test',
        expect.objectContaining({
          docType: 'prd',
          sourceFeatureCount: 3,
          sourceTreeHash: expect.stringMatching(/^[a-f0-9]{32}$/),
        })
      )
    })
  })

  describe('genera Tech Spec', () => {
    it('genera markdown con arquitectura funcional', async () => {
      vi.mocked(FeatureService.list).mockReturnValue([
        makeFeature({ id: 'mod1', name: 'Pagos', parentFeatureId: null }),
        makeFeature({
          id: 'f1',
          name: 'Pantalla Checkout',
          parentFeatureId: 'mod1',
          nature: 'pantalla',
        }),
        makeFeature({ id: 'f2', name: 'Procesar Pago', parentFeatureId: 'mod1', nature: 'accion' }),
        makeFeature({
          id: 'f3',
          name: 'Estado Transacción',
          parentFeatureId: 'mod1',
          nature: 'estado',
        }),
      ])

      const result = await DocGeneratorService.generate({
        projectId: 'p1',
        projectName: 'Test',
        folderPath: '/test',
        docType: 'tech-spec',
      })

      expect(result.success).toBe(true)
      expect(result.markdown).toContain('Especificacion Tecnica')
      expect(result.markdown).toContain('Pagos')
      expect(result.markdown).toContain('Pantallas')
      expect(result.markdown).toContain('Acciones')
    })
  })

  describe('genera User Stories', () => {
    it('genera historias desde pantallas y acciones', async () => {
      vi.mocked(FeatureService.list).mockReturnValue([
        makeFeature({ id: 'mod1', name: 'Auth', parentFeatureId: null }),
        makeFeature({
          id: 'f1',
          name: 'Pantalla Login',
          parentFeatureId: 'mod1',
          nature: 'pantalla',
          description: 'Autenticación del usuario',
        }),
        makeFeature({
          id: 'f2',
          name: 'Registrar usuario',
          parentFeatureId: 'mod1',
          nature: 'accion',
        }),
      ])

      const result = await DocGeneratorService.generate({
        projectId: 'p1',
        projectName: 'Test',
        folderPath: '/test',
        docType: 'user-stories',
      })

      expect(result.success).toBe(true)
      expect(result.markdown).toContain('Historias de Usuario')
      expect(result.markdown).toContain('Como')
      expect(result.markdown).toContain('quiero')
    })
  })

  describe('genera API Spec', () => {
    it('infiere endpoints desde acciones', async () => {
      vi.mocked(FeatureService.list).mockReturnValue([
        makeFeature({ id: 'mod1', name: 'Usuarios', parentFeatureId: null }),
        makeFeature({ id: 'f1', name: 'Crear usuario', parentFeatureId: 'mod1', nature: 'accion' }),
        makeFeature({
          id: 'f2',
          name: 'Eliminar usuario',
          parentFeatureId: 'mod1',
          nature: 'accion',
        }),
      ])

      const result = await DocGeneratorService.generate({
        projectId: 'p1',
        projectName: 'Test',
        folderPath: '/test',
        docType: 'api-spec',
      })

      expect(result.success).toBe(true)
      expect(result.markdown).toContain('POST')
      expect(result.markdown).toContain('DELETE')
      expect(result.markdown).toContain('/api/')
    })
  })

  describe('genera Module Brief', () => {
    it('retorna error sin moduleId', async () => {
      vi.mocked(FeatureService.list).mockReturnValue([
        makeFeature({ id: 'mod1', name: 'Auth', parentFeatureId: null }),
      ])

      const result = await DocGeneratorService.generate({
        projectId: 'p1',
        projectName: 'Test',
        folderPath: '/test',
        docType: 'module-brief',
      })

      expect(result.success).toBe(false)
      expect(result.error).toContain('moduleId')
    })

    it('genera brief para un módulo específico', async () => {
      vi.mocked(FeatureService.list).mockReturnValue([
        makeFeature({ id: 'mod1', name: 'Auth', parentFeatureId: null }),
        makeFeature({
          id: 'f1',
          name: 'Login',
          parentFeatureId: 'mod1',
          nature: 'pantalla',
          status: 'completed',
        }),
        makeFeature({
          id: 'f2',
          name: 'Validar credenciales',
          parentFeatureId: 'mod1',
          nature: 'accion',
        }),
      ])

      const result = await DocGeneratorService.generate({
        projectId: 'p1',
        projectName: 'Test',
        folderPath: '/test',
        docType: 'module-brief',
        moduleId: 'mod1',
      })

      expect(result.success).toBe(true)
      expect(result.markdown).toContain('Auth')
      expect(result.markdown).toContain('Cobertura')
      expect(result.markdown).toContain('Completados')
    })
  })
})
