/**
 * Tests for CsvAnalyzerService
 * Covers: extractJSON (static), generateHierarchyPreview (static), analyze (heuristic fallback)
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock csv parser functions
const mockGetHeaders = vi.fn(() => [] as string[])
const mockGetSampleRows = vi.fn(() => [] as string[][])
const mockGetAllRows = vi.fn(() => [] as string[][])

vi.mock('../import/parsers/csv.parser', () => ({
  getCsvHeaders: (...args: unknown[]) => mockGetHeaders(...args),
  getCsvSampleRows: (...args: unknown[]) => mockGetSampleRows(...args),
  getAllCsvRows: (...args: unknown[]) => mockGetAllRows(...args),
}))

// Mock AI service as not available (forces heuristic fallback)
vi.mock('./ai.service', () => ({
  getAIService: vi.fn(() => ({
    isAvailable: vi.fn(async () => false),
    complete: vi.fn(),
    getProviderType: vi.fn(() => 'mock'),
  })),
}))

import { CsvAnalyzerService } from './csv-analyzer.service'

beforeEach(() => vi.clearAllMocks())

// --- extractJSON tests ---

describe('extractJSON', () => {
  it('parsea JSON limpio', () => {
    const result = CsvAnalyzerService.extractJSON('{"a": 1, "b": "hello"}')
    expect(result).toEqual({ a: 1, b: 'hello' })
  })

  it('extrae JSON de bloque markdown ```json', () => {
    const raw = 'Aquí está el resultado:\n```json\n{"columns": [{"mapping": "name"}]}\n```\nFin.'
    const result = CsvAnalyzerService.extractJSON(raw)
    expect(result.columns[0].mapping).toBe('name')
  })

  it('extrae JSON con texto alrededor', () => {
    const raw = 'La respuesta es: {"a": 1} y eso es todo.'
    const result = CsvAnalyzerService.extractJSON(raw)
    expect(result).toEqual({ a: 1 })
  })

  it('repara JSON con trailing comma', () => {
    const result = CsvAnalyzerService.extractJSON('{"a": 1, "b": 2,}')
    expect(result).toEqual({ a: 1, b: 2 })
  })

  it('repara JSON con comentarios de línea', () => {
    const result = CsvAnalyzerService.extractJSON('{"a": 1, // este es el valor\n"b": 2}')
    expect(result).toEqual({ a: 1, b: 2 })
  })

  it('repara JSON con Python booleans', () => {
    const result = CsvAnalyzerService.extractJSON('{"a": True, "b": False, "c": None}')
    expect(result).toEqual({ a: true, b: false, c: null })
  })

  it('repara JSON con ellipsis en arrays', () => {
    const result = CsvAnalyzerService.extractJSON('{"arr": [1, 2, 3, ...]}')
    expect(result).toEqual({ arr: [1, 2, 3] })
  })

  it('lanza error para contenido no-JSON', () => {
    expect(() => CsvAnalyzerService.extractJSON('esto no es json')).toThrow()
  })

  it('parsea JSON con braces anidados', () => {
    const result = CsvAnalyzerService.extractJSON('{"a": {"b": {"c": 1}}}')
    expect(result.a.b.c).toBe(1)
  })

  it('maneja strings que contienen braces', () => {
    const result = CsvAnalyzerService.extractJSON('{"a": "val{ue}", "b": "te}st"}')
    expect(result.a).toBe('val{ue}')
    expect(result.b).toBe('te}st')
  })

  it('parsea JSON con newlines dentro de strings', () => {
    const raw = '{"a": "line1\nline2"}'
    const result = CsvAnalyzerService.extractJSON(raw)
    expect(result.a).toContain('line')
  })
})

// --- generateHierarchyPreview tests ---

describe('generateHierarchyPreview', () => {
  it('genera nodos raíz para 1 nivel de jerarquía', () => {
    const headers = ['module', 'name']
    const rows = [
      ['Auth', 'Login'],
      ['Auth', 'Register'],
      ['Payments', 'Checkout'],
    ]
    const result = CsvAnalyzerService.generateHierarchyPreview(['module'], rows, headers)
    expect(result).toHaveLength(2)
    expect(result[0].value).toBe('Auth')
    expect(result[0].featureCount).toBe(2)
    expect(result[1].value).toBe('Payments')
    expect(result[1].featureCount).toBe(1)
  })

  it('genera árbol anidado para 2 niveles', () => {
    const headers = ['module', 'section', 'name']
    const rows = [
      ['Auth', 'Login', 'Form'],
      ['Auth', 'Register', 'Form'],
      ['Payments', 'Checkout', 'Cart'],
    ]
    const result = CsvAnalyzerService.generateHierarchyPreview(['module', 'section'], rows, headers)
    expect(result).toHaveLength(2) // Auth, Payments
    expect(result[0].children).toHaveLength(2) // Login, Register
    expect(result[0].children[0].value).toBe('Login')
    expect(result[1].children).toHaveLength(1) // Checkout
  })

  it('limita a 20 valores por nivel', () => {
    const headers = ['category', 'name']
    const rows = Array.from({ length: 25 }, (_, i) => [`Cat${i}`, `Item${i}`])
    const result = CsvAnalyzerService.generateHierarchyPreview(['category'], rows, headers)
    expect(result).toHaveLength(20)
  })

  it('retorna array vacío para input vacío', () => {
    expect(CsvAnalyzerService.generateHierarchyPreview([], [], [])).toEqual([])
  })

  it('incluye classifier en cada nodo', () => {
    const headers = ['module', 'name']
    const rows = [['Auth', 'Login']]
    const result = CsvAnalyzerService.generateHierarchyPreview(['module'], rows, headers)
    expect(result[0].classifier).toBe('module')
  })
})

// --- analyze (heuristic mode) tests ---

describe('analyze (heuristic fallback)', () => {
  function setupCsv(headers: string[], rows: string[][]) {
    mockGetHeaders.mockReturnValue(headers)
    mockGetAllRows.mockReturnValue(rows)
    mockGetSampleRows.mockReturnValue(rows.slice(0, 3))
  }

  it('detecta columnas típicas (name, description, module, status)', async () => {
    setupCsv(
      ['name', 'description', 'module', 'status'],
      [
        ['Login', 'Login form', 'Auth', 'active'],
        ['Register', 'Register form', 'Auth', 'pending'],
        ['Checkout', 'Checkout page', 'Payments', 'active'],
      ]
    )
    const result = await CsvAnalyzerService.analyze('/test.csv')
    expect(result.success).toBe(true)
    expect(result.aiUsed).toBe(false)

    const nameCol = result.columns.find((c) => c.csvColumn === 'name')
    expect(nameCol?.suggestedMapping).toBe('name')

    const descCol = result.columns.find((c) => c.csvColumn === 'description')
    expect(descCol?.suggestedMapping).toBe('description')
  })

  it('detecta columna nature ("naturaleza")', async () => {
    setupCsv(
      ['nombre', 'naturaleza'],
      [
        ['Login', 'pantalla'],
        ['Button', 'componente'],
      ]
    )
    const result = await CsvAnalyzerService.analyze('/test.csv')
    const natureCol = result.columns.find((c) => c.csvColumn === 'naturaleza')
    expect(natureCol?.suggestedMapping).toBe('nature')
  })

  it('clasificador con alta cardinalidad se degrada a metadata', async () => {
    setupCsv(
      ['name', 'module'],
      // 5 filas, 4 valores únicos de module → cardinalidad 0.8 > 0.5
      [
        ['A', 'Mod1'],
        ['B', 'Mod2'],
        ['C', 'Mod3'],
        ['D', 'Mod4'],
        ['E', 'Mod1'],
      ]
    )
    const result = await CsvAnalyzerService.analyze('/test.csv')
    const moduleCol = result.columns.find((c) => c.csvColumn === 'module')
    expect(moduleCol?.suggestedMapping).toBe('metadata')
    expect(result.aiWarnings.some((w) => w.includes('Cardinalidad muy alta'))).toBe(true)
  })

  it('clasificador con valores técnicos se degrada a metadata', async () => {
    setupCsv(
      ['name', 'type'],
      [
        ['A', 'frontend'],
        ['B', 'backend'],
        ['C', 'api'],
        ['D', 'frontend'],
        ['E', 'backend'],
        ['F', 'api'],
        ['G', 'frontend'],
        ['H', 'backend'],
        ['I', 'api'],
        ['J', 'frontend'],
      ]
    )
    const result = await CsvAnalyzerService.analyze('/test.csv')
    const typeCol = result.columns.find((c) => c.csvColumn === 'type')
    expect(typeCol?.suggestedMapping).toBe('metadata')
  })

  it('ordena clasificadores por cardinalidad (menos únicos = menor orderIndex)', async () => {
    setupCsv(
      ['name', 'section', 'module'],
      [
        // module: 2 únicos (Auth, Payments), section: 3 únicos (Login, Register, Checkout)
        ['A', 'Login', 'Auth'],
        ['B', 'Register', 'Auth'],
        ['C', 'Checkout', 'Payments'],
        ['D', 'Login', 'Auth'],
        ['E', 'Register', 'Auth'],
        ['F', 'Checkout', 'Payments'],
      ]
    )
    const result = await CsvAnalyzerService.analyze('/test.csv')
    const classifiers = result.columns
      .filter((c) => c.suggestedMapping === 'classifier')
      .sort((a, b) => (a.hierarchyOrder ?? 99) - (b.hierarchyOrder ?? 99))

    if (classifiers.length >= 2) {
      // module (2 únicos) debería tener menor hierarchyOrder que section (3 únicos)
      const moduleOrder = classifiers.find((c) => c.csvColumn === 'module')?.hierarchyOrder ?? 99
      const sectionOrder = classifiers.find((c) => c.csvColumn === 'section')?.hierarchyOrder ?? 99
      expect(moduleOrder).toBeLessThan(sectionOrder)
    }
  })

  it('retorna error para CSV vacío', async () => {
    setupCsv([], [])
    const result = await CsvAnalyzerService.analyze('/test.csv')
    expect(result.success).toBe(false)
    expect(result.error).toContain('vacío')
  })

  it('asigna columna name por defecto si ninguna matchea', async () => {
    setupCsv(
      ['columna_rara', 'otra_columna'],
      [
        ['Valor1', 'Desc1'],
        ['Valor2', 'Desc2'],
      ]
    )
    const result = await CsvAnalyzerService.analyze('/test.csv')
    const nameCol = result.columns.find((c) => c.suggestedMapping === 'name')
    expect(nameCol).toBeDefined()
  })

  it('genera hierarchyPreview cuando hay clasificadores', async () => {
    setupCsv(
      ['name', 'module'],
      [
        ['Login', 'Auth'],
        ['Register', 'Auth'],
        ['Checkout', 'Payments'],
        ['Cart', 'Payments'],
        ['Login2', 'Auth'],
        ['Register2', 'Auth'],
      ]
    )
    const result = await CsvAnalyzerService.analyze('/test.csv')
    if (result.columns.some((c) => c.suggestedMapping === 'classifier')) {
      expect(result.hierarchyPreview.length).toBeGreaterThan(0)
    }
  })

  it('incluye warning cuando IA no está disponible', async () => {
    setupCsv(['name'], [['A'], ['B']])
    const result = await CsvAnalyzerService.analyze('/test.csv')
    expect(result.aiWarnings.some((w) => w.includes('IA no configurada'))).toBe(true)
  })

  it('genera advertencia para clasificadores con cardinalidad moderada y valores numéricos', async () => {
    setupCsv(
      ['name', 'fase'],
      [
        ['A', '1'],
        ['B', '2'],
        ['C', '3'],
        ['D', '1'],
        ['E', '2'],
        ['F', '3'],
      ]
    )
    const result = await CsvAnalyzerService.analyze('/test.csv')
    // "fase" matchea como classifier, cardinalidad 0.5 > 0.3 → warning de cardinalidad moderada
    // (el check de numéricos es else-if, no se alcanza si cardinalidad > 0.3)
    const faseCol = result.columns.find((c) => c.csvColumn === 'fase')
    expect(faseCol?.suggestedMapping).toBe('classifier')
    expect(faseCol?.stats.isNumericOnly).toBe(true)
    expect(
      result.aiWarnings.some((w) => w.includes('fase') && w.includes('Cardinalidad moderada'))
    ).toBe(true)
  })
})
