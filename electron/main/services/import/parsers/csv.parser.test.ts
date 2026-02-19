/**
 * Tests for CSV Parser
 * Covers: normalizeNatureValue, parseCsvFile (legacy), parseCsvWithConfig
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as fs from 'fs'
import type { ImportConfiguration } from '@shared/types/classifier.types'

vi.mock('fs', () => ({
  readFileSync: vi.fn(),
}))

import {
  normalizeNatureValue,
  getCsvHeaders,
  getCsvSampleRows,
  getAllCsvRows,
  parseCsvFile,
  parseCsvWithConfig,
} from './csv.parser'

const mockReadFile = vi.mocked(fs.readFileSync)

// --- Fixtures ---

const BASIC_CSV = `name,description,keywords
Auth,Login system,"auth,login"
Payments,Payment processing,"payments,stripe"`

const CSV_NO_KEYWORDS = `name,description
Auth Module,Login system
Payments,Payment processing`

const CSV_WITH_PATTERNS = `name,description,keywords,patterns
Auth,Login system,"auth,login","src/auth/**;src/login/**"
Payments,Payments,"pay",`

const CSV_EMPTY = ``

const CSV_NO_NAME = `description,keywords
Some desc,keyword1`

const CSV_EMPTY_NAMES = `name,description
Auth,Login system
,Empty name here
Payments,Payment system`

const CSV_QUOTED_FIELDS = `name,description,keywords
"Auth, Module","A ""quoted"" desc","auth,login"
Simple,No quotes,simple`

const CSV_WITH_NATURE = `name,description,naturaleza
Login Screen,Pantalla de login,pantalla
Submit Button,Boton de envio,componente
Validate Form,Validar formulario,accion
Checkout Flow,Flujo de checkout,flujo
Error State,Estado de error,estado
Password Rule,Regla de password,regla`

const CSV_WITH_HIERARCHY = `module,section,name,description,nature
Auth,Login,Login Form,Formulario de login,pantalla
Auth,Register,Register Form,Formulario de registro,pantalla
Payments,Checkout,Checkout Page,Pagina de checkout,pantalla
Payments,Checkout,Pay Button,Boton de pago,accion`

const CSV_WITH_METADATA = `name,description,priority,hours,blocked
Task A,Desc A,Alta,5,true
Task B,Desc B,Baja,3,false`

const CSV_INVALID_NATURE = `name,nature
Login,pantalla
Button,invalid_nature
Flow,flujo`

// --- Tests ---

describe('normalizeNatureValue', () => {
  describe('valores directos en español', () => {
    it('pantalla', () => expect(normalizeNatureValue('pantalla')).toBe('pantalla'))
    it('componente', () => expect(normalizeNatureValue('componente')).toBe('componente'))
    it('accion', () => expect(normalizeNatureValue('accion')).toBe('accion'))
    it('flujo', () => expect(normalizeNatureValue('flujo')).toBe('flujo'))
    it('estado', () => expect(normalizeNatureValue('estado')).toBe('estado'))
    it('regla', () => expect(normalizeNatureValue('regla')).toBe('regla'))
  })

  describe('valores en inglés', () => {
    it('screen → pantalla', () => expect(normalizeNatureValue('screen')).toBe('pantalla'))
    it('component → componente', () => expect(normalizeNatureValue('component')).toBe('componente'))
    it('action → accion', () => expect(normalizeNatureValue('action')).toBe('accion'))
    it('flow → flujo', () => expect(normalizeNatureValue('flow')).toBe('flujo'))
    it('state → estado', () => expect(normalizeNatureValue('state')).toBe('estado'))
    it('rule → regla', () => expect(normalizeNatureValue('rule')).toBe('regla'))
  })

  describe('sinónimos', () => {
    it('page → pantalla', () => expect(normalizeNatureValue('page')).toBe('pantalla'))
    it('view → pantalla', () => expect(normalizeNatureValue('view')).toBe('pantalla'))
    it('vista → pantalla', () => expect(normalizeNatureValue('vista')).toBe('pantalla'))
    it('widget → componente', () => expect(normalizeNatureValue('widget')).toBe('componente'))
    it('workflow → flujo', () => expect(normalizeNatureValue('workflow')).toBe('flujo'))
    it('process → flujo', () => expect(normalizeNatureValue('process')).toBe('flujo'))
    it('policy → regla', () => expect(normalizeNatureValue('policy')).toBe('regla'))
    it('constraint → regla', () => expect(normalizeNatureValue('constraint')).toBe('regla'))
    it('operation → accion', () => expect(normalizeNatureValue('operation')).toBe('accion'))
    it('condition → estado', () => expect(normalizeNatureValue('condition')).toBe('estado'))
    it('status → estado', () => expect(normalizeNatureValue('status')).toBe('estado'))
  })

  describe('con acentos', () => {
    it('acción → accion', () => expect(normalizeNatureValue('acción')).toBe('accion'))
    it('página → pantalla', () => expect(normalizeNatureValue('página')).toBe('pantalla'))
    it('política → regla', () => expect(normalizeNatureValue('política')).toBe('regla'))
    it('condición → estado', () => expect(normalizeNatureValue('condición')).toBe('estado'))
    it('restricción → regla', () => expect(normalizeNatureValue('restricción')).toBe('regla'))
  })

  describe('normalización de mayúsculas y espacios', () => {
    it('PANTALLA → pantalla', () => expect(normalizeNatureValue('PANTALLA')).toBe('pantalla'))
    it(' screen → pantalla (con espacios)', () =>
      expect(normalizeNatureValue(' screen ')).toBe('pantalla'))
    it('Component → componente', () => expect(normalizeNatureValue('Component')).toBe('componente'))
  })

  describe('valores inválidos', () => {
    it('valor no reconocido → undefined', () =>
      expect(normalizeNatureValue('invalid')).toBeUndefined())
    it('string vacío → undefined', () => expect(normalizeNatureValue('')).toBeUndefined())
    it('número → undefined', () => expect(normalizeNatureValue('123')).toBeUndefined())
  })
})

describe('getCsvHeaders', () => {
  beforeEach(() => vi.clearAllMocks())

  it('extrae headers correctamente', () => {
    mockReadFile.mockReturnValue(BASIC_CSV)
    expect(getCsvHeaders('/test.csv')).toEqual(['name', 'description', 'keywords'])
  })

  it('retorna array vacío si CSV vacío', () => {
    mockReadFile.mockReturnValue('')
    expect(getCsvHeaders('/test.csv')).toEqual([])
  })

  it('retorna array vacío si error de lectura', () => {
    mockReadFile.mockImplementation(() => {
      throw new Error('ENOENT')
    })
    expect(getCsvHeaders('/test.csv')).toEqual([])
  })
})

describe('getCsvSampleRows', () => {
  beforeEach(() => vi.clearAllMocks())

  it('retorna N primeras filas sin headers', () => {
    mockReadFile.mockReturnValue(BASIC_CSV)
    const rows = getCsvSampleRows('/test.csv', 2)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toEqual(['Auth', 'Login system', 'auth,login'])
  })

  it('retorna vacío si solo hay headers', () => {
    mockReadFile.mockReturnValue('name,description')
    expect(getCsvSampleRows('/test.csv')).toEqual([])
  })
})

describe('getAllCsvRows', () => {
  beforeEach(() => vi.clearAllMocks())

  it('retorna todas las filas sin headers', () => {
    mockReadFile.mockReturnValue(BASIC_CSV)
    const rows = getAllCsvRows('/test.csv')
    expect(rows).toHaveLength(2)
  })

  it('retorna vacío si solo headers', () => {
    mockReadFile.mockReturnValue('name')
    expect(getAllCsvRows('/test.csv')).toEqual([])
  })
})

describe('parseCsvFile (legacy)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('parsea CSV básico correctamente', () => {
    mockReadFile.mockReturnValue(BASIC_CSV)
    const result = parseCsvFile('/test.csv')
    expect(result.success).toBe(true)
    expect(result.features).toHaveLength(2)
    expect(result.features[0].name).toBe('Auth')
    expect(result.features[0].description).toBe('Login system')
    expect(result.features[0].keywords).toEqual(['auth', 'login'])
    expect(result.features[0].source).toBe('CSV: línea 2')
  })

  it('genera keywords desde nombre si no hay columna', () => {
    mockReadFile.mockReturnValue(CSV_NO_KEYWORDS)
    const result = parseCsvFile('/test.csv')
    expect(result.success).toBe(true)
    expect(result.features[0].keywords.length).toBeGreaterThan(0)
    expect(result.warnings.some((w) => w.includes('generados desde nombre'))).toBe(true)
  })

  it('retorna error si no hay columna name', () => {
    mockReadFile.mockReturnValue(CSV_NO_NAME)
    const result = parseCsvFile('/test.csv')
    expect(result.success).toBe(false)
    expect(result.errors[0]).toContain('No se encontró columna "name"')
  })

  it('retorna error si CSV vacío', () => {
    mockReadFile.mockReturnValue(CSV_EMPTY)
    const result = parseCsvFile('/test.csv')
    expect(result.success).toBe(false)
    expect(result.errors[0]).toContain('vacío')
  })

  it('omite filas con nombre vacío y genera warning', () => {
    mockReadFile.mockReturnValue(CSV_EMPTY_NAMES)
    const result = parseCsvFile('/test.csv')
    expect(result.features).toHaveLength(2)
    expect(result.warnings.some((w) => w.includes('Campo "name" vacío'))).toBe(true)
  })

  it('maneja campos con comillas correctamente', () => {
    mockReadFile.mockReturnValue(CSV_QUOTED_FIELDS)
    const result = parseCsvFile('/test.csv')
    expect(result.features[0].name).toBe('Auth, Module')
    expect(result.features[0].description).toBe('A "quoted" desc')
  })

  it('parsea patterns separados por punto y coma', () => {
    mockReadFile.mockReturnValue(CSV_WITH_PATTERNS)
    const result = parseCsvFile('/test.csv')
    expect(result.features[0].patterns).toEqual(['src/auth/**', 'src/login/**'])
    // Fila sin patterns -> undefined
    expect(result.features[1].patterns).toBeUndefined()
  })

  it('retorna error si falla lectura del archivo', () => {
    mockReadFile.mockImplementation(() => {
      throw new Error('ENOENT: no such file')
    })
    const result = parseCsvFile('/nonexistent.csv')
    expect(result.success).toBe(false)
    expect(result.errors[0]).toContain('Error leyendo archivo')
  })
})

describe('parseCsvWithConfig', () => {
  beforeEach(() => vi.clearAllMocks())

  const basicConfig: ImportConfiguration = {
    nameColumn: 'name',
    descriptionColumn: 'description',
    classifiers: [],
    metadata: [],
  }

  it('parsea con config básica (solo nameColumn)', () => {
    mockReadFile.mockReturnValue(BASIC_CSV)
    const result = parseCsvWithConfig('/test.csv', {
      nameColumn: 'name',
      classifiers: [],
      metadata: [],
    })
    expect(result.success).toBe(true)
    expect(result.features).toHaveLength(2)
    expect(result.features[0].name).toBe('Auth')
  })

  it('parsea config completa con name+desc+keywords', () => {
    mockReadFile.mockReturnValue(BASIC_CSV)
    const result = parseCsvWithConfig('/test.csv', {
      ...basicConfig,
      keywordsColumn: 'keywords',
    })
    expect(result.features[0].keywords).toEqual(['auth', 'login'])
  })

  it('parsea con natureColumn y normaliza valores', () => {
    mockReadFile.mockReturnValue(CSV_WITH_NATURE)
    const result = parseCsvWithConfig('/test.csv', {
      nameColumn: 'name',
      descriptionColumn: 'description',
      natureColumn: 'naturaleza',
      classifiers: [],
      metadata: [],
    })
    expect(result.success).toBe(true)
    expect(result.features).toHaveLength(6)
    expect(result.features[0].nature).toBe('pantalla')
    expect(result.features[1].nature).toBe('componente')
    expect(result.features[2].nature).toBe('accion')
    expect(result.features[3].nature).toBe('flujo')
    expect(result.features[4].nature).toBe('estado')
    expect(result.features[5].nature).toBe('regla')
  })

  it('genera warning para nature no reconocida', () => {
    mockReadFile.mockReturnValue(CSV_INVALID_NATURE)
    const result = parseCsvWithConfig('/test.csv', {
      nameColumn: 'name',
      natureColumn: 'nature',
      classifiers: [],
      metadata: [],
    })
    expect(result.features[0].nature).toBe('pantalla')
    expect(result.features[1].nature).toBeUndefined()
    expect(result.features[2].nature).toBe('flujo')
    expect(result.warnings.some((w) => w.includes('invalid_nature'))).toBe(true)
  })

  it('parsea con classifiers jerárquicos', () => {
    mockReadFile.mockReturnValue(CSV_WITH_HIERARCHY)
    const result = parseCsvWithConfig('/test.csv', {
      nameColumn: 'name',
      descriptionColumn: 'description',
      natureColumn: 'nature',
      classifiers: [
        {
          csvColumn: 'module',
          name: 'module',
          displayName: 'Módulo',
          orderIndex: 0,
          enabled: true,
        },
        {
          csvColumn: 'section',
          name: 'section',
          displayName: 'Sección',
          orderIndex: 1,
          enabled: true,
        },
      ],
      metadata: [],
    })
    expect(result.success).toBe(true)
    expect(result.features[0].classifiers).toEqual({ module: 'Auth', section: 'Login' })
    expect(result.features[2].classifiers).toEqual({ module: 'Payments', section: 'Checkout' })
  })

  it('parsea con metadata y detecta tipos', () => {
    mockReadFile.mockReturnValue(CSV_WITH_METADATA)
    const result = parseCsvWithConfig('/test.csv', {
      nameColumn: 'name',
      descriptionColumn: 'description',
      classifiers: [],
      metadata: ['priority', 'hours', 'blocked'],
    })
    expect(result.features[0].metadata).toEqual({ priority: 'Alta', hours: 5, blocked: true })
    expect(result.features[1].metadata).toEqual({ priority: 'Baja', hours: 3, blocked: false })
  })

  it('retorna error si nameColumn no existe en CSV', () => {
    mockReadFile.mockReturnValue(BASIC_CSV)
    const result = parseCsvWithConfig('/test.csv', {
      nameColumn: 'nonexistent',
      classifiers: [],
      metadata: [],
    })
    expect(result.success).toBe(false)
    expect(result.errors[0]).toContain('Columna de nombre "nonexistent" no encontrada')
  })

  it('ignora columnas opcionales inexistentes silenciosamente', () => {
    mockReadFile.mockReturnValue(BASIC_CSV)
    const result = parseCsvWithConfig('/test.csv', {
      nameColumn: 'name',
      descriptionColumn: 'nonexistent_desc',
      natureColumn: 'nonexistent_nature',
      classifiers: [],
      metadata: [],
    })
    expect(result.success).toBe(true)
    expect(result.features[0].description).toBe('')
    expect(result.features[0].nature).toBeUndefined()
  })

  it('retorna error si CSV vacío', () => {
    mockReadFile.mockReturnValue(CSV_EMPTY)
    const result = parseCsvWithConfig('/test.csv', basicConfig)
    expect(result.success).toBe(false)
    expect(result.errors[0]).toContain('vacío')
  })

  it('retorna error si falla lectura', () => {
    mockReadFile.mockImplementation(() => {
      throw new Error('ENOENT')
    })
    const result = parseCsvWithConfig('/nonexistent.csv', basicConfig)
    expect(result.success).toBe(false)
    expect(result.errors[0]).toContain('Error leyendo archivo')
  })
})
