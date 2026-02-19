// Document Generator Types

import type { DocType } from '../constants/project-folder.constants'

export interface DocGenerationParams {
  projectId: string
  projectName: string
  folderPath: string
  docType: DocType
  moduleId?: string // For module-brief
  includeAI?: boolean // Whether to enrich with LLM
}

export interface DocGenerationResult {
  success: boolean
  error?: string
  filePath?: string // Absolute path of generated file
  relativePath?: string // Relative path from folder root
  markdown?: string // Generated content
}
