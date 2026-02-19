/**
 * Tests for JSON Parser
 * Covers: parseJsonFile with all edge cases + nature gap documentation
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as fs from 'fs'

vi.mock('fs', () => ({
  readFileSync: vi.fn(),
}))

import { parseJsonFile } from './json.parser'

const mockReadFile = vi.mocked(fs.readFileSync)

beforeEach(() => vi.clearAllMocks())

describe('parseJsonFile', () => {
  it('parsea array de features con todos los campos', () => {
    mockReadFile.mockReturnValue(
      JSON.stringify([
        { name: 'Auth', description: 'Login system', keywords: ['auth', 'login'] },
        { name: 'Payments', description: 'Payments', keywords: ['payments'] },
      ])
    )
    const result = parseJsonFile('/test.json')
    expect(result.success).toBe(true)
    expect(result.features).toHaveLength(2)
    expect(result.features[0]).toMatchObject({
      name: 'Auth',
      description: 'Login system',
      keywords: ['auth', 'login'],
    })
    expect(result.features[0].source).toBe('JSON: elemento 1')
  })

  it('keywords como string CSV se splitean', () => {
    mockReadFile.mockReturnValue(
      JSON.stringify([{ name: 'Auth', keywords: 'auth,login,register' }])
    )
    const result = parseJsonFile('/test.json')
    expect(result.features[0].keywords).toEqual(['auth', 'login', 'register'])
  })

  it('genera keywords desde nombre si no hay keywords', () => {
    mockReadFile.mockReturnValue(JSON.stringify([{ name: 'Auth Module', description: 'Test' }]))
    const result = parseJsonFile('/test.json')
    expect(result.features[0].keywords.length).toBeGreaterThan(0)
    expect(result.warnings.some((w) => w.includes('Sin keywords'))).toBe(true)
  })

  it('omite elementos sin name con warning', () => {
    mockReadFile.mockReturnValue(
      JSON.stringify([{ description: 'No name here' }, { name: 'Valid', description: 'Has name' }])
    )
    const result = parseJsonFile('/test.json')
    expect(result.features).toHaveLength(1)
    expect(result.warnings.some((w) => w.includes('Falta campo "name"'))).toBe(true)
  })

  it('omite elementos con name vacío', () => {
    mockReadFile.mockReturnValue(
      JSON.stringify([
        { name: '', description: 'Empty name' },
        { name: '  ', description: 'Whitespace name' },
      ])
    )
    const result = parseJsonFile('/test.json')
    expect(result.features).toHaveLength(0)
  })

  it('omite elementos no-objeto con warning', () => {
    mockReadFile.mockReturnValue(JSON.stringify([null, 42, 'string', { name: 'Valid' }]))
    const result = parseJsonFile('/test.json')
    expect(result.features).toHaveLength(1)
    expect(result.warnings.filter((w) => w.includes('No es un objeto válido'))).toHaveLength(3)
  })

  it('retorna error si JSON malformado', () => {
    mockReadFile.mockReturnValue('{ not valid json [')
    const result = parseJsonFile('/test.json')
    expect(result.success).toBe(false)
    expect(result.errors[0]).toContain('no es JSON válido')
  })

  it('retorna error si JSON no es array', () => {
    mockReadFile.mockReturnValue(JSON.stringify({ name: 'single object' }))
    const result = parseJsonFile('/test.json')
    expect(result.success).toBe(false)
    expect(result.errors[0]).toContain('debe ser un array')
  })

  it('retorna success:false si array vacío produce 0 features', () => {
    mockReadFile.mockReturnValue('[]')
    const result = parseJsonFile('/test.json')
    expect(result.success).toBe(false)
    expect(result.features).toHaveLength(0)
  })

  it('incluye patterns como array de strings', () => {
    mockReadFile.mockReturnValue(
      JSON.stringify([{ name: 'Auth', patterns: ['src/auth/**', 'lib/auth.ts'] }])
    )
    const result = parseJsonFile('/test.json')
    expect(result.features[0].patterns).toEqual(['src/auth/**', 'lib/auth.ts'])
  })

  it('patterns vacío resulta en undefined', () => {
    mockReadFile.mockReturnValue(JSON.stringify([{ name: 'Auth', patterns: [] }]))
    const result = parseJsonFile('/test.json')
    expect(result.features[0].patterns).toBeUndefined()
  })

  it('retorna error si falla lectura del archivo', () => {
    mockReadFile.mockImplementation(() => {
      throw new Error('ENOENT')
    })
    const result = parseJsonFile('/nonexistent.json')
    expect(result.success).toBe(false)
    expect(result.errors[0]).toContain('Error leyendo archivo')
  })

  it('description ausente resulta en string vacío', () => {
    mockReadFile.mockReturnValue(JSON.stringify([{ name: 'Auth' }]))
    const result = parseJsonFile('/test.json')
    expect(result.features[0].description).toBe('')
  })

  describe('GAP: nature no soportado', () => {
    it('no incluye campo nature aunque esté en el JSON', () => {
      mockReadFile.mockReturnValue(
        JSON.stringify([{ name: 'Login', description: 'Login screen', nature: 'pantalla' }])
      )
      const result = parseJsonFile('/test.json')
      expect(result.features[0].nature).toBeUndefined()
    })
  })
})
