/**
 * Tests for Markdown Parser
 * Covers: parseMarkdownFile with sections, keywords, cleanup + nature gap
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as fs from 'fs'

vi.mock('fs', () => ({
  readFileSync: vi.fn(),
}))

import { parseMarkdownFile } from './markdown.parser'

const mockReadFile = vi.mocked(fs.readFileSync)

beforeEach(() => vi.clearAllMocks())

describe('parseMarkdownFile', () => {
  it('extrae secciones ## como features', () => {
    mockReadFile.mockReturnValue(`# Title
## Auth
Login and registration system
## Payments
Payment processing with Stripe`)
    const result = parseMarkdownFile('/test.md')
    expect(result.success).toBe(true)
    expect(result.features).toHaveLength(2)
    expect(result.features[0].name).toBe('Auth')
    expect(result.features[0].description).toContain('Login and registration')
    expect(result.features[1].name).toBe('Payments')
  })

  it('extrae keywords con "Keywords:" prefix', () => {
    mockReadFile.mockReturnValue(`## Auth
Login system
Keywords: auth, login, register`)
    const result = parseMarkdownFile('/test.md')
    expect(result.features[0].keywords).toEqual(['auth', 'login', 'register'])
  })

  it('extrae keywords con "Tags:" prefix', () => {
    mockReadFile.mockReturnValue(`## Auth
Tags: auth, login`)
    const result = parseMarkdownFile('/test.md')
    expect(result.features[0].keywords).toEqual(['auth', 'login'])
  })

  it('extrae keywords con "Palabras clave:" prefix', () => {
    mockReadFile.mockReturnValue(`## Auth
Palabras clave: autenticación, sesión`)
    const result = parseMarkdownFile('/test.md')
    expect(result.features[0].keywords).toEqual(['autenticación', 'sesión'])
  })

  it('genera keywords desde nombre si no hay línea Keywords', () => {
    mockReadFile.mockReturnValue(`## Auth Module
Login system description`)
    const result = parseMarkdownFile('/test.md')
    expect(result.features[0].keywords.length).toBeGreaterThan(0)
    expect(result.warnings.some((w) => w.includes('generados desde nombre'))).toBe(true)
  })

  it('retorna error si no hay secciones ##', () => {
    mockReadFile.mockReturnValue(`# Title only
Just text without level-2 headers`)
    const result = parseMarkdownFile('/test.md')
    expect(result.success).toBe(false)
    expect(result.errors[0]).toContain('No se encontraron secciones ##')
  })

  it('limpia formato markdown en descripción', () => {
    mockReadFile.mockReturnValue(`## Auth
- **Bold** item
- *Italic* item
- \`code\` item
- [Link text](http://example.com)`)
    const result = parseMarkdownFile('/test.md')
    expect(result.features[0].description).toContain('Bold item')
    expect(result.features[0].description).toContain('Italic item')
    expect(result.features[0].description).toContain('code item')
    expect(result.features[0].description).toContain('Link text')
    expect(result.features[0].description).not.toContain('**')
    expect(result.features[0].description).not.toContain('`')
    expect(result.features[0].description).not.toContain('http://example.com')
  })

  it('ignora contenido de headers ### dentro de secciones', () => {
    mockReadFile.mockReturnValue(`## Auth
Main content
### Sub-header
Sub content after sub-header`)
    const result = parseMarkdownFile('/test.md')
    // ### line itself is ignored, but content after it is included
    expect(result.features[0].description).toContain('Main content')
    expect(result.features[0].description).toContain('Sub content')
    expect(result.features[0].description).not.toContain('### Sub-header')
  })

  it('remueve línea de keywords de la descripción', () => {
    mockReadFile.mockReturnValue(`## Auth
Login system description
Keywords: auth, login`)
    const result = parseMarkdownFile('/test.md')
    expect(result.features[0].description).not.toContain('Keywords:')
    expect(result.features[0].description).toContain('Login system description')
  })

  it('source indica Markdown con nombre de sección', () => {
    mockReadFile.mockReturnValue(`## My Feature
Content`)
    const result = parseMarkdownFile('/test.md')
    expect(result.features[0].source).toBe('Markdown: ## My Feature')
  })

  it('retorna error si falla lectura del archivo', () => {
    mockReadFile.mockImplementation(() => {
      throw new Error('ENOENT')
    })
    const result = parseMarkdownFile('/nonexistent.md')
    expect(result.success).toBe(false)
    expect(result.errors[0]).toContain('Error leyendo archivo')
  })

  describe('GAP: nature no soportado', () => {
    it('no incluye campo nature en features', () => {
      mockReadFile.mockReturnValue(`## Login Screen
This is a pantalla`)
      const result = parseMarkdownFile('/test.md')
      expect(result.features[0].nature).toBeUndefined()
    })
  })
})
