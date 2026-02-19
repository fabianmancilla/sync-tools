import {
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
} from 'fs'
import { join, basename, extname, relative } from 'path'
import { shell } from 'electron'
import { spawn } from 'child_process'
import { ProjectService } from './project.service'
import {
  FOLDER_STRUCTURE,
  IMAGE_EXTENSIONS,
  DOC_EXTENSIONS,
} from '../../../shared/constants/project-folder.constants'
import type {
  ProjectFile,
  FolderStructure,
  SetFolderResult,
  ManifestEntry,
  StaleDocInfo,
} from '../../../shared/types/project-folder.types'

function categorizeFile(relativePath: string, ext: string): ProjectFile['category'] {
  const lower = ext.toLowerCase().replace('.', '')
  if (relativePath.startsWith(FOLDER_STRUCTURE.CONFIG_DIR)) return 'config'
  if (IMAGE_EXTENSIONS.has(lower)) return 'mockup'
  if (DOC_EXTENSIONS.has(lower)) return 'doc'
  return 'other'
}

export class ProjectFolderService {
  /**
   * Set (link) an existing folder as the project folder.
   * Validates the path exists and updates the DB.
   */
  static setFolder(projectId: string, folderPath: string): SetFolderResult {
    if (!existsSync(folderPath)) {
      return { success: false, error: 'La carpeta no existe' }
    }

    const stat = statSync(folderPath)
    if (!stat.isDirectory()) {
      return { success: false, error: 'La ruta no es un directorio' }
    }

    this.ensureStructure(folderPath)

    const updated = ProjectService.update(projectId, { folderPath })
    if (!updated) {
      return { success: false, error: 'Proyecto no encontrado' }
    }

    return { success: true, folderPath }
  }

  /**
   * Create a new folder at basePath/projectName and link it.
   */
  static createFolder(projectId: string, basePath: string, projectName: string): SetFolderResult {
    if (!existsSync(basePath)) {
      return { success: false, error: 'La ruta base no existe' }
    }

    const safeName = projectName.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\s\-_]/g, '').trim() || 'proyecto'
    const folderPath = join(basePath, safeName)

    if (existsSync(folderPath)) {
      // Folder already exists — just link it
      this.ensureStructure(folderPath)
      const updated = ProjectService.update(projectId, { folderPath })
      if (!updated) return { success: false, error: 'Proyecto no encontrado' }
      return { success: true, folderPath }
    }

    try {
      mkdirSync(folderPath, { recursive: true })
      this.ensureStructure(folderPath)

      const updated = ProjectService.update(projectId, { folderPath })
      if (!updated) return { success: false, error: 'Proyecto no encontrado' }

      return { success: true, folderPath }
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Error al crear carpeta',
      }
    }
  }

  /**
   * Ensure the internal directory structure exists.
   */
  static ensureStructure(folderPath: string): void {
    const dirs = [
      FOLDER_STRUCTURE.DOCS_DIR,
      FOLDER_STRUCTURE.MOCKUPS_DIR,
      FOLDER_STRUCTURE.CONFIG_DIR,
    ]
    for (const dir of dirs) {
      const fullPath = join(folderPath, dir)
      if (!existsSync(fullPath)) {
        mkdirSync(fullPath, { recursive: true })
      }
    }

    // Initialize manifest if missing
    const manifestPath = join(folderPath, FOLDER_STRUCTURE.MANIFEST_FILE)
    if (!existsSync(manifestPath)) {
      writeFileSync(manifestPath, JSON.stringify({ entries: [] }, null, 2), 'utf-8')
    }
  }

  /**
   * List all files in the project folder, categorized.
   */
  static listFiles(folderPath: string): FolderStructure {
    if (!existsSync(folderPath)) {
      return { folderPath, files: [], totalFiles: 0, hasDocs: false, hasMockups: false }
    }

    const files: ProjectFile[] = []

    const walk = (dir: string) => {
      const entries = readdirSync(dir, { withFileTypes: true })
      for (const entry of entries) {
        const fullPath = join(dir, entry.name)
        const relPath = relative(folderPath, fullPath)

        if (entry.isDirectory()) {
          // Skip hidden dirs except .sync-tools
          if (entry.name.startsWith('.') && entry.name !== '.sync-tools') continue
          walk(fullPath)
        } else {
          // Skip hidden files
          if (entry.name.startsWith('.')) continue

          const ext = extname(entry.name).replace('.', '')
          const stat = statSync(fullPath)

          files.push({
            name: entry.name,
            path: relPath,
            absolutePath: fullPath,
            type: 'file',
            extension: ext || undefined,
            size: stat.size,
            modifiedAt: stat.mtime.toISOString(),
            category: categorizeFile(relPath, ext),
          })
        }
      }
    }

    walk(folderPath)

    return {
      folderPath,
      files: files.sort((a, b) => {
        // Sort by category, then by name
        if (a.category !== b.category) {
          const order = { doc: 0, mockup: 1, config: 2, other: 3 }
          return order[a.category] - order[b.category]
        }
        return a.name.localeCompare(b.name)
      }),
      totalFiles: files.length,
      hasDocs: files.some((f) => f.category === 'doc'),
      hasMockups: files.some((f) => f.category === 'mockup'),
    }
  }

  /**
   * Open a file with the system default application.
   */
  static async openFile(absolutePath: string): Promise<string> {
    return shell.openPath(absolutePath)
  }

  /**
   * Open a file in VSCode.
   */
  static openInEditor(absolutePath: string): void {
    spawn('code', [absolutePath], { detached: true, stdio: 'ignore' }).unref()
  }

  /**
   * Write a document (markdown) to the project folder.
   */
  static writeDocument(folderPath: string, relativePath: string, content: string): string {
    const fullPath = join(folderPath, relativePath)
    const dir = join(fullPath, '..')
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true })
    }
    writeFileSync(fullPath, content, 'utf-8')
    return fullPath
  }

  /**
   * Import a mockup image: copy to the mockups/ directory.
   * Returns the destination absolute path.
   */
  static importMockup(folderPath: string, sourcePath: string): string {
    const mockupsDir = join(folderPath, FOLDER_STRUCTURE.MOCKUPS_DIR)
    if (!existsSync(mockupsDir)) {
      mkdirSync(mockupsDir, { recursive: true })
    }

    let destName = basename(sourcePath)
    let destPath = join(mockupsDir, destName)

    // Handle name collisions
    let counter = 1
    while (existsSync(destPath)) {
      const ext = extname(destName)
      const nameWithoutExt = destName.replace(ext, '')
      destPath = join(mockupsDir, `${nameWithoutExt}-${counter}${ext}`)
      counter++
    }

    copyFileSync(sourcePath, destPath)
    return destPath
  }

  /**
   * Read the manifest file.
   */
  static getManifest(folderPath: string): ManifestEntry[] {
    const manifestPath = join(folderPath, FOLDER_STRUCTURE.MANIFEST_FILE)
    if (!existsSync(manifestPath)) return []

    try {
      const raw = readFileSync(manifestPath, 'utf-8')
      const data = JSON.parse(raw)
      return data.entries || []
    } catch {
      return []
    }
  }

  /**
   * Add or update an entry in the manifest.
   */
  static updateManifest(folderPath: string, entry: ManifestEntry): void {
    const entries = this.getManifest(folderPath)
    const idx = entries.findIndex((e) => e.relativePath === entry.relativePath)
    if (idx >= 0) {
      entries[idx] = entry
    } else {
      entries.push(entry)
    }

    const manifestPath = join(folderPath, FOLDER_STRUCTURE.MANIFEST_FILE)
    writeFileSync(manifestPath, JSON.stringify({ entries }, null, 2), 'utf-8')
  }

  /**
   * Check which generated docs are stale (features changed since generation).
   */
  static checkStaleness(
    folderPath: string,
    currentTreeHash: string,
    currentFeatureCount: number
  ): StaleDocInfo[] {
    const entries = this.getManifest(folderPath)
    const stale: StaleDocInfo[] = []

    for (const entry of entries) {
      if (!entry.sourceTreeHash) continue

      if (entry.sourceTreeHash !== currentTreeHash) {
        const countDiff =
          entry.sourceFeatureCount != null
            ? Math.abs(currentFeatureCount - entry.sourceFeatureCount)
            : 0
        const reason =
          countDiff > 0
            ? `El mapa del proyecto cambió (${countDiff} elemento${countDiff !== 1 ? 's' : ''} ${currentFeatureCount > (entry.sourceFeatureCount || 0) ? 'agregado' : 'eliminado'}${countDiff !== 1 ? 's' : ''})`
            : 'El mapa del proyecto fue modificado desde la generación'
        stale.push({
          relativePath: entry.relativePath,
          docType: entry.docType,
          generatedAt: entry.generatedAt,
          reason,
        })
      }
    }

    return stale
  }
}
