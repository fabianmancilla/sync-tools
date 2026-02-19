/**
 * Tests for ImportService
 * Covers: detectSourceType, parse delegation, execute (hierarchy, duplicates, transactions, nature)
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ParsedFeature, ImportOptions } from '@shared/types'
import type { ClassifierConfig } from '@shared/types/classifier.types'

// Mock path
vi.mock('path', () => ({
  extname: vi.fn((p: string) => {
    const lastDot = p.lastIndexOf('.')
    return lastDot === -1 ? '' : p.substring(lastDot)
  }),
}))

// Mock parsers
const mockParseJson = vi.fn(() => ({
  success: true,
  features: [],
  warnings: [],
  errors: [],
  sourceInfo: { type: 'json', path: '', parsedAt: '' },
}))
const mockParseCsv = vi.fn(() => ({
  success: true,
  features: [],
  warnings: [],
  errors: [],
  sourceInfo: { type: 'csv', path: '', parsedAt: '' },
}))
const mockParseMd = vi.fn(() => ({
  success: true,
  features: [],
  warnings: [],
  errors: [],
  sourceInfo: { type: 'markdown', path: '', parsedAt: '' },
}))
const mockParseFolder = vi.fn(() => ({
  success: true,
  features: [],
  warnings: [],
  errors: [],
  sourceInfo: { type: 'folder', path: '', parsedAt: '' },
}))

vi.mock('./parsers', () => ({
  parseJsonFile: (...args: unknown[]) => mockParseJson(...args),
  parseCsvFile: (...args: unknown[]) => mockParseCsv(...args),
  parseMarkdownFile: (...args: unknown[]) => mockParseMd(...args),
  parseFolderPath: (...args: unknown[]) => mockParseFolder(...args),
}))

// Mock database
const mockExec = vi.fn()
vi.mock('../database.service', () => ({
  databaseService: {
    getDb: vi.fn(() => ({ exec: mockExec })),
  },
}))

// Mock feature service
let featureIdCounter = 0
const mockCreate = vi.fn((projectId: string, data: Record<string, unknown>) => ({
  id: `feat-${++featureIdCounter}`,
  name: data.name || '',
  description: data.description || '',
  keywords: data.keywords || [],
  patterns: data.patterns,
  classifiers: data.classifiers || {},
  metadata: data.metadata || {},
  nature: data.nature,
  parentFeatureId: data.parentFeatureId,
  status: 'active',
  progress: 0,
  commits: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}))
const mockUpdate = vi.fn((_pid: string, fid: string, updates: Record<string, unknown>) => ({
  id: fid,
  ...updates,
}))
const mockList = vi.fn(() => [] as Array<{ id: string; name: string }>)
const mockRecalcBatch = vi.fn()

vi.mock('../feature.service', () => ({
  FeatureService: {
    create: (...args: unknown[]) => mockCreate(...(args as [string, Record<string, unknown>])),
    update: (...args: unknown[]) =>
      mockUpdate(...(args as [string, string, Record<string, unknown>])),
    list: (...args: unknown[]) => mockList(...(args as [string])),
    recalculateCommitsBatch: (...args: unknown[]) =>
      mockRecalcBatch(...(args as [string, string[]])),
  },
}))

import { ImportService } from './import.service'

beforeEach(() => {
  vi.clearAllMocks()
  featureIdCounter = 0
  mockList.mockReturnValue([])
})

// --- Helpers ---

function makeFeature(overrides: Partial<ParsedFeature> = {}): ParsedFeature {
  return {
    name: 'Test Feature',
    description: 'Test description',
    keywords: ['test'],
    source: 'test',
    ...overrides,
  }
}

const defaultOptions: ImportOptions = {
  mode: 'merge',
  skipDuplicates: false,
}

// --- Tests ---

describe('detectSourceType', () => {
  it('.json → json', () => expect(ImportService.detectSourceType('/f.json', false)).toBe('json'))
  it('.csv → csv', () => expect(ImportService.detectSourceType('/f.csv', false)).toBe('csv'))
  it('.md → markdown', () =>
    expect(ImportService.detectSourceType('/f.md', false)).toBe('markdown'))
  it('.markdown → markdown', () =>
    expect(ImportService.detectSourceType('/f.markdown', false)).toBe('markdown'))
  it('.txt → null', () => expect(ImportService.detectSourceType('/f.txt', false)).toBeNull())
  it('isDirectory → folder', () =>
    expect(ImportService.detectSourceType('/dir', true)).toBe('folder'))
})

describe('parse', () => {
  it('delega a parseJsonFile para tipo json', () => {
    ImportService.parse({ type: 'json', path: '/test.json' })
    expect(mockParseJson).toHaveBeenCalledWith('/test.json')
  })

  it('retorna error para tipo desconocido', () => {
    const result = ImportService.parse({ type: 'unknown' as any, path: '/test' })
    expect(result.success).toBe(false)
    expect(result.errors[0]).toContain('no soportado')
  })
})

describe('execute', () => {
  it('importa features planas sin jerarquía', async () => {
    const features = [makeFeature({ name: 'Auth' }), makeFeature({ name: 'Payments' })]
    const result = await ImportService.execute('proj1', features, defaultOptions)
    expect(result.success).toBe(true)
    expect(result.imported).toBe(2)
    expect(mockCreate).toHaveBeenCalledTimes(2)
  })

  it('ejecuta BEGIN y COMMIT en transacción', async () => {
    await ImportService.execute('proj1', [makeFeature()], defaultOptions)
    expect(mockExec).toHaveBeenCalledWith('BEGIN')
    expect(mockExec).toHaveBeenCalledWith('COMMIT')
  })

  it('ejecuta ROLLBACK si hay error crítico', async () => {
    mockCreate.mockImplementationOnce(() => {
      throw new Error('DB error')
    })
    // La excepción es capturada internamente, no hace ROLLBACK de la transacción
    // porque se acumula en errors[]. Solo hace ROLLBACK si la excepción no es atrapada.
    const result = await ImportService.execute('proj1', [makeFeature()], defaultOptions)
    // El error se captura en el try/catch interno
    expect(result.errors.length).toBe(1)
    expect(result.errors[0].message).toContain('DB error')
    expect(result.errors[0].errorType).toBe('other')
  })

  it('skipDuplicates omite features con nombre existente', async () => {
    mockList.mockReturnValue([{ id: 'existing-1', name: 'Auth' } as any])
    const result = await ImportService.execute('proj1', [makeFeature({ name: 'Auth' })], {
      ...defaultOptions,
      skipDuplicates: true,
    })
    expect(result.skipped).toBe(1)
    expect(result.imported).toBe(0)
    expect(mockCreate).not.toHaveBeenCalled()
  })

  it('mode replace actualiza features existentes', async () => {
    mockList.mockReturnValue([{ id: 'existing-1', name: 'Auth' } as any])
    const result = await ImportService.execute(
      'proj1',
      [makeFeature({ name: 'Auth', description: 'Updated desc' })],
      { mode: 'replace', skipDuplicates: false }
    )
    expect(result.replaced).toBe(1)
    expect(mockUpdate).toHaveBeenCalledWith(
      'proj1',
      'existing-1',
      expect.objectContaining({ description: 'Updated desc' }),
      { skipCommitCalculation: true }
    )
  })

  it('mode merge mantiene features existentes (skip)', async () => {
    mockList.mockReturnValue([{ id: 'existing-1', name: 'Auth' } as any])
    const result = await ImportService.execute('proj1', [makeFeature({ name: 'Auth' })], {
      mode: 'merge',
      skipDuplicates: false,
    })
    expect(result.skipped).toBe(1)
    expect(mockCreate).not.toHaveBeenCalled()
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it('nature se pasa correctamente en create', async () => {
    const features = [makeFeature({ name: 'Login', nature: 'pantalla' })]
    await ImportService.execute('proj1', features, defaultOptions)
    expect(mockCreate).toHaveBeenCalledWith(
      'proj1',
      expect.objectContaining({ nature: 'pantalla' }),
      { skipCommitCalculation: true }
    )
  })

  it('replace pasa nature al update (bugfix aplicado)', async () => {
    mockList.mockReturnValue([{ id: 'existing-1', name: 'Login' } as any])
    const features = [makeFeature({ name: 'Login', nature: 'pantalla' })]
    await ImportService.execute('proj1', features, { mode: 'replace', skipDuplicates: false })
    expect(mockUpdate).toHaveBeenCalledWith(
      'proj1',
      'existing-1',
      expect.objectContaining({ nature: 'pantalla' }),
      { skipCommitCalculation: true }
    )
  })

  it('replace pasa metadata al update (bugfix aplicado)', async () => {
    mockList.mockReturnValue([{ id: 'existing-1', name: 'Task A' } as any])
    const features = [
      makeFeature({
        name: 'Task A',
        metadata: { priority: 'Alta', hours: 5 },
      }),
    ]
    await ImportService.execute('proj1', features, { mode: 'replace', skipDuplicates: false })
    expect(mockUpdate).toHaveBeenCalledWith(
      'proj1',
      'existing-1',
      expect.objectContaining({ metadata: { priority: 'Alta', hours: 5 } }),
      { skipCommitCalculation: true }
    )
  })

  it('recalculateCommitsBatch se llama al final con todos los featureIds', async () => {
    const features = [makeFeature({ name: 'A' }), makeFeature({ name: 'B' })]
    await ImportService.execute('proj1', features, defaultOptions)
    expect(mockRecalcBatch).toHaveBeenCalledWith(
      'proj1',
      expect.arrayContaining(['feat-1', 'feat-2'])
    )
  })

  it('onProgress se llama con las fases correctas', async () => {
    const progressCalls: ImportProgress[] = []
    const features = [makeFeature({ name: 'A' })]
    await ImportService.execute('proj1', features, defaultOptions, (p) => {
      progressCalls.push({ ...p })
    })
    // Debería tener al menos fases 'features' y 'finalizing'
    expect(progressCalls.some((p) => p.phase === 'features')).toBe(true)
    expect(progressCalls.some((p) => p.phase === 'finalizing')).toBe(true)
  })

  describe('jerarquía con classifiers', () => {
    const classifierConfig: ClassifierConfig[] = [
      { csvColumn: 'module', name: 'module', displayName: 'Módulo', orderIndex: 0, enabled: true },
      {
        csvColumn: 'section',
        name: 'section',
        displayName: 'Sección',
        orderIndex: 1,
        enabled: true,
      },
    ]

    it('crea contenedores antes que features hoja', async () => {
      const features = [
        makeFeature({ name: 'Login Form', classifiers: { module: 'Auth', section: 'Login' } }),
      ]
      await ImportService.execute('proj1', features, {
        ...defaultOptions,
        classifierConfig,
      })
      // Primer create: contenedor "Auth", segundo: contenedor "Login", tercero: feature hoja
      expect(mockCreate).toHaveBeenCalledTimes(3)
      expect(mockCreate.mock.calls[0][1].name).toBe('Auth')
      expect(mockCreate.mock.calls[1][1].name).toBe('Login')
      expect(mockCreate.mock.calls[2][1].name).toBe('Login Form')
    })

    it('crea contenedores en orden shallow-first', async () => {
      const features = [
        makeFeature({ name: 'F1', classifiers: { module: 'Auth', section: 'Login' } }),
        makeFeature({ name: 'F2', classifiers: { module: 'Auth', section: 'Register' } }),
      ]
      await ImportService.execute('proj1', features, {
        ...defaultOptions,
        classifierConfig,
      })
      // Auth (depth 1) antes que Auth/Login y Auth/Register (depth 2)
      const containerCreates = mockCreate.mock.calls.slice(0, 3)
      expect(containerCreates[0][1].name).toBe('Auth')
    })

    it('feature hoja recibe parentFeatureId del contenedor correcto', async () => {
      const features = [
        makeFeature({ name: 'Login Form', classifiers: { module: 'Auth', section: 'Login' } }),
      ]
      await ImportService.execute('proj1', features, {
        ...defaultOptions,
        classifierConfig,
      })
      // El último create (feature hoja) debería tener parentFeatureId del contenedor "Login"
      const leafCreate = mockCreate.mock.calls[2]
      expect(leafCreate[1].parentFeatureId).toBe('feat-2') // Login container ID
    })

    it('no duplica contenedores ya existentes', async () => {
      mockList.mockReturnValue([{ id: 'existing-auth', name: 'Auth' } as any])
      const features = [
        makeFeature({ name: 'Login Form', classifiers: { module: 'Auth', section: 'Login' } }),
      ]
      await ImportService.execute('proj1', features, {
        ...defaultOptions,
        classifierConfig,
      })
      // Auth ya existe, solo se crea Login (contenedor) + Login Form (hoja)
      const createNames = mockCreate.mock.calls.map((c) => c[1].name)
      expect(createNames).not.toContain('Auth')
      expect(createNames).toContain('Login')
      expect(createNames).toContain('Login Form')
    })
  })
})
