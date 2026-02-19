import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('fs', () => ({
  existsSync: vi.fn(() => true),
  mkdirSync: vi.fn(),
  readdirSync: vi.fn(() => []),
  statSync: vi.fn(() => ({
    isDirectory: () => true,
    isFile: () => true,
    size: 1024,
    mtimeMs: Date.now(),
  })),
  readFileSync: vi.fn(() => '{"entries":[]}'),
  writeFileSync: vi.fn(),
  copyFileSync: vi.fn(),
}))

vi.mock('electron', () => ({
  shell: { openPath: vi.fn(), openExternal: vi.fn() },
}))

vi.mock('child_process', () => ({
  spawn: vi.fn(() => ({ unref: vi.fn() })),
}))

vi.mock('./project.service', () => ({
  ProjectService: {
    update: vi.fn(),
  },
}))

import { existsSync, readFileSync, writeFileSync } from 'fs'
import { ProjectFolderService } from './project-folder.service'
import type { ManifestEntry } from '../../../shared/types/project-folder.types'

describe('ProjectFolderService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getManifest', () => {
    it('retorna array vacío si el manifest no existe', () => {
      vi.mocked(existsSync).mockReturnValue(false)
      const result = ProjectFolderService.getManifest('/test/folder')
      expect(result).toEqual([])
    })

    it('retorna entries del manifest existente', () => {
      const entries: ManifestEntry[] = [
        {
          relativePath: 'docs/prd.md',
          generatedAt: '2024-01-01',
          generatedBy: 'ai',
          docType: 'prd',
        },
      ]
      vi.mocked(existsSync).mockReturnValue(true)
      vi.mocked(readFileSync).mockReturnValue(JSON.stringify({ entries }))

      const result = ProjectFolderService.getManifest('/test/folder')
      expect(result).toHaveLength(1)
      expect(result[0].relativePath).toBe('docs/prd.md')
    })

    it('retorna vacío si el manifest está corrupto', () => {
      vi.mocked(existsSync).mockReturnValue(true)
      vi.mocked(readFileSync).mockReturnValue('invalid json{{{')

      const result = ProjectFolderService.getManifest('/test/folder')
      expect(result).toEqual([])
    })
  })

  describe('updateManifest', () => {
    it('agrega una nueva entry al manifest', () => {
      vi.mocked(existsSync).mockReturnValue(true)
      vi.mocked(readFileSync).mockReturnValue('{"entries":[]}')

      const entry: ManifestEntry = {
        relativePath: 'docs/prd.md',
        generatedAt: '2024-01-01',
        generatedBy: 'ai',
        docType: 'prd',
      }

      ProjectFolderService.updateManifest('/test/folder', entry)

      expect(writeFileSync).toHaveBeenCalledWith(
        expect.stringContaining('manifest.json'),
        expect.stringContaining('docs/prd.md'),
        'utf-8'
      )
    })

    it('reemplaza entry existente con mismo relativePath', () => {
      const existing: ManifestEntry[] = [
        {
          relativePath: 'docs/prd.md',
          generatedAt: '2024-01-01',
          generatedBy: 'ai',
          docType: 'prd',
        },
      ]
      vi.mocked(existsSync).mockReturnValue(true)
      vi.mocked(readFileSync).mockReturnValue(JSON.stringify({ entries: existing }))

      const updated: ManifestEntry = {
        relativePath: 'docs/prd.md',
        generatedAt: '2024-06-01',
        generatedBy: 'ai',
        docType: 'prd',
        sourceTreeHash: 'abc123',
      }

      ProjectFolderService.updateManifest('/test/folder', updated)

      const written = vi.mocked(writeFileSync).mock.calls[0][1] as string
      const parsed = JSON.parse(written)
      expect(parsed.entries).toHaveLength(1)
      expect(parsed.entries[0].sourceTreeHash).toBe('abc123')
    })
  })

  describe('checkStaleness', () => {
    it('retorna vacío si no hay entries con hash', () => {
      vi.mocked(existsSync).mockReturnValue(true)
      vi.mocked(readFileSync).mockReturnValue(
        JSON.stringify({
          entries: [{ relativePath: 'docs/prd.md', generatedAt: '2024-01-01', generatedBy: 'ai' }],
        })
      )

      const result = ProjectFolderService.checkStaleness('/test', 'newhash', 10)
      expect(result).toEqual([])
    })

    it('detecta documentos desactualizados cuando el hash cambió', () => {
      vi.mocked(existsSync).mockReturnValue(true)
      vi.mocked(readFileSync).mockReturnValue(
        JSON.stringify({
          entries: [
            {
              relativePath: 'docs/prd.md',
              generatedAt: '2024-01-01',
              generatedBy: 'ai',
              docType: 'prd',
              sourceTreeHash: 'oldhash',
              sourceFeatureCount: 10,
            },
          ],
        })
      )

      const result = ProjectFolderService.checkStaleness('/test', 'newhash', 12)
      expect(result).toHaveLength(1)
      expect(result[0].relativePath).toBe('docs/prd.md')
      expect(result[0].reason).toContain('2')
    })

    it('no marca como stale si el hash coincide', () => {
      vi.mocked(existsSync).mockReturnValue(true)
      vi.mocked(readFileSync).mockReturnValue(
        JSON.stringify({
          entries: [
            {
              relativePath: 'docs/prd.md',
              generatedAt: '2024-01-01',
              generatedBy: 'ai',
              sourceTreeHash: 'samehash',
              sourceFeatureCount: 10,
            },
          ],
        })
      )

      const result = ProjectFolderService.checkStaleness('/test', 'samehash', 10)
      expect(result).toEqual([])
    })

    it('indica razón genérica si feature count no cambió pero hash sí', () => {
      vi.mocked(existsSync).mockReturnValue(true)
      vi.mocked(readFileSync).mockReturnValue(
        JSON.stringify({
          entries: [
            {
              relativePath: 'docs/prd.md',
              generatedAt: '2024-01-01',
              generatedBy: 'ai',
              sourceTreeHash: 'oldhash',
              sourceFeatureCount: 10,
            },
          ],
        })
      )

      const result = ProjectFolderService.checkStaleness('/test', 'newhash', 10)
      expect(result).toHaveLength(1)
      expect(result[0].reason).toContain('modificado')
    })
  })
})
