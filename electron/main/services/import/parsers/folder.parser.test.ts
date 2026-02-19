/**
 * Tests for Folder Parser
 * Covers: parseFolderPath with README + folders + ignored dirs + nature gap
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'

vi.mock('fs', () => ({
  existsSync: vi.fn(),
  statSync: vi.fn(),
  readdirSync: vi.fn(),
  readFileSync: vi.fn(),
}))

vi.mock('path', () => ({
  join: vi.fn((...args: string[]) => args.join('/')),
}))

import { parseFolderPath } from './folder.parser'

const mockExistsSync = vi.mocked(fs.existsSync)
const mockStatSync = vi.mocked(fs.statSync)
const mockReaddirSync = vi.mocked(fs.readdirSync)
const mockReadFileSync = vi.mocked(fs.readFileSync)

const README_WITH_FEATURES = `# Project
## Auth
Authentication module
## Payments
Payment processing`

function setupFolder(opts: {
  exists?: boolean
  isDir?: boolean
  readmeContent?: string | null
  folders?: string[]
}) {
  const { exists = true, isDir = true, readmeContent = null, folders = [] } = opts

  mockExistsSync.mockImplementation((p: fs.PathLike) => {
    const pathStr = String(p)
    if (pathStr === '/test-folder') return exists
    if (readmeContent && pathStr.includes('README.md')) return true
    return false
  })
  mockStatSync.mockReturnValue({ isDirectory: () => isDir } as fs.Stats)
  mockReaddirSync.mockReturnValue(
    folders.map(
      (name) =>
        ({
          name,
          isDirectory: () => true,
          isFile: () => false,
          isBlockDevice: () => false,
          isCharacterDevice: () => false,
          isFIFO: () => false,
          isSocket: () => false,
          isSymbolicLink: () => false,
          parentPath: '/test-folder',
          path: '/test-folder',
        }) as fs.Dirent
    )
  )
  if (readmeContent) {
    mockReadFileSync.mockReturnValue(readmeContent)
  } else {
    mockReadFileSync.mockImplementation(() => {
      throw new Error('ENOENT')
    })
  }
}

beforeEach(() => vi.clearAllMocks())

describe('parseFolderPath', () => {
  it('combina features de README + carpetas', () => {
    setupFolder({
      readmeContent: README_WITH_FEATURES,
      folders: ['auth', 'payments', 'notifications'],
    })
    const result = parseFolderPath('/test-folder')
    expect(result.success).toBe(true)
    // Auth y Payments del README, Notifications solo de carpeta
    expect(result.features.length).toBeGreaterThanOrEqual(3)
    // Auth debería tener source combinado (README + Carpeta)
    const auth = result.features.find((f) => f.name.toLowerCase() === 'auth')
    expect(auth?.source).toContain('README')
  })

  it('solo README sin carpetas', () => {
    setupFolder({
      readmeContent: README_WITH_FEATURES,
      folders: [],
    })
    const result = parseFolderPath('/test-folder')
    expect(result.success).toBe(true)
    expect(result.features).toHaveLength(2)
  })

  it('solo carpetas sin README', () => {
    setupFolder({
      readmeContent: null,
      folders: ['auth-module', 'user_management'],
    })
    const result = parseFolderPath('/test-folder')
    expect(result.success).toBe(true)
    expect(result.features).toHaveLength(2)
    expect(result.warnings.some((w) => w.includes('No se encontró README'))).toBe(true)
  })

  it('normaliza nombres de carpeta a Title Case', () => {
    setupFolder({
      readmeContent: null,
      folders: ['my-feature', 'another_module'],
    })
    const result = parseFolderPath('/test-folder')
    expect(result.features.find((f) => f.name === 'My Feature')).toBeDefined()
    expect(result.features.find((f) => f.name === 'Another Module')).toBeDefined()
  })

  it('ignora carpetas conocidas (node_modules, .git, dist)', () => {
    setupFolder({
      readmeContent: null,
      folders: ['src', 'node_modules', '.git', 'dist'],
    })
    const result = parseFolderPath('/test-folder')
    // Solo 'src' debería pasar
    expect(result.features).toHaveLength(1)
    expect(result.features[0].name).toBe('Src')
  })

  it('ignora carpetas ocultas (empiezan con .)', () => {
    setupFolder({
      readmeContent: null,
      folders: ['src', '.hidden', '.config'],
    })
    const result = parseFolderPath('/test-folder')
    expect(result.features).toHaveLength(1)
  })

  it('retorna error si carpeta no existe', () => {
    setupFolder({ exists: false })
    const result = parseFolderPath('/test-folder')
    expect(result.success).toBe(false)
    expect(result.errors[0]).toContain('no existe')
  })

  it('retorna error si ruta no es carpeta', () => {
    setupFolder({ isDir: false })
    const result = parseFolderPath('/test-folder')
    expect(result.success).toBe(false)
    expect(result.errors[0]).toContain('no es una carpeta')
  })

  it('fusiona feature de README y carpeta con mismo nombre', () => {
    setupFolder({
      readmeContent: `# Project\n## Auth\nAuthentication system`,
      folders: ['auth'],
    })
    const result = parseFolderPath('/test-folder')
    // Solo 1 feature Auth, con source combinado
    const authFeatures = result.features.filter((f) => f.name.toLowerCase() === 'auth')
    expect(authFeatures).toHaveLength(1)
    expect(authFeatures[0].source).toContain('Carpeta')
  })

  describe('GAP: nature no soportado', () => {
    it('no incluye campo nature en features de carpeta', () => {
      setupFolder({
        readmeContent: null,
        folders: ['my-feature'],
      })
      const result = parseFolderPath('/test-folder')
      expect(result.features[0].nature).toBeUndefined()
    })
  })
})
