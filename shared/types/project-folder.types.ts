// Project Folder Types

export interface ProjectFile {
  name: string
  path: string // relative path from project folder root
  absolutePath: string
  type: 'file' | 'directory'
  extension?: string
  size?: number
  modifiedAt?: string
  category: 'doc' | 'mockup' | 'config' | 'other'
}

export interface FolderStructure {
  folderPath: string
  files: ProjectFile[]
  totalFiles: number
  hasDocs: boolean
  hasMockups: boolean
}

export interface SetFolderResult {
  success: boolean
  folderPath?: string
  error?: string
}

export interface ManifestEntry {
  relativePath: string
  generatedAt: string
  generatedBy: 'ai' | 'user' | 'import'
  docType?: string
  sourceFeatureId?: string
  sourceFeatureCount?: number
  sourceTreeHash?: string
}

export interface StaleDocInfo {
  relativePath: string
  docType?: string
  generatedAt: string
  reason: string
}
