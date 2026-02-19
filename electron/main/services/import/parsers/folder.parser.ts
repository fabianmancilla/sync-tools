import * as fs from 'fs'
import * as path from 'path'
import type { ParsedFeature, ParseResult } from '@shared/types'
import { parseMarkdownFile } from './markdown.parser'

const IGNORED_FOLDERS = new Set([
  'node_modules',
  '.git',
  '.svn',
  '.hg',
  'dist',
  'build',
  'out',
  '.next',
  '.nuxt',
  '__pycache__',
  '.venv',
  'venv',
  'env',
  '.idea',
  '.vscode',
  'coverage',
  '.cache',
  'tmp',
  'temp',
  'logs',
  '.DS_Store',
])

export function parseFolderPath(folderPath: string): ParseResult {
  const warnings: string[] = []
  const errors: string[] = []
  const features: ParsedFeature[] = []
  const featuresMap = new Map<string, ParsedFeature>()

  try {
    if (!fs.existsSync(folderPath)) {
      return {
        success: false,
        features: [],
        warnings: [],
        errors: ['La carpeta no existe'],
        sourceInfo: {
          type: 'folder',
          path: folderPath,
          parsedAt: new Date().toISOString(),
        },
      }
    }

    const stats = fs.statSync(folderPath)
    if (!stats.isDirectory()) {
      return {
        success: false,
        features: [],
        warnings: [],
        errors: ['La ruta no es una carpeta'],
        sourceInfo: {
          type: 'folder',
          path: folderPath,
          parsedAt: new Date().toISOString(),
        },
      }
    }

    // 1. Buscar y parsear README.md
    const readmePath = findReadme(folderPath)
    if (readmePath) {
      const readmeResult = parseMarkdownFile(readmePath)
      if (readmeResult.success) {
        for (const feature of readmeResult.features) {
          feature.source = `README: ${feature.source.replace('Markdown: ', '')}`
          featuresMap.set(feature.name.toLowerCase(), feature)
        }
        warnings.push(...readmeResult.warnings.map((w) => `README: ${w}`))
      } else if (readmeResult.errors.length > 0) {
        warnings.push(`README encontrado pero no se pudo parsear: ${readmeResult.errors[0]}`)
      }
    } else {
      warnings.push('No se encontró README.md en la carpeta')
    }

    // 2. Listar carpetas de primer nivel
    const entries = fs.readdirSync(folderPath, { withFileTypes: true })
    const folders = entries.filter(
      (entry) =>
        entry.isDirectory() && !IGNORED_FOLDERS.has(entry.name) && !entry.name.startsWith('.')
    )

    for (const folder of folders) {
      const folderName = folder.name
      const normalizedName = normalizeToFeatureName(folderName)
      const lowerName = normalizedName.toLowerCase()

      // Si ya existe del README, actualizar source
      if (featuresMap.has(lowerName)) {
        const existing = featuresMap.get(lowerName)!
        existing.source += ` + Carpeta: ${folderName}`
      } else {
        // Crear nueva feature desde carpeta
        const keywords = generateKeywordsFromName(folderName)
        featuresMap.set(lowerName, {
          name: normalizedName,
          description: `Feature detectada desde carpeta: ${folderName}`,
          keywords,
          source: `Carpeta: ${folderName}`,
        })
        warnings.push(`"${normalizedName}": Creada desde estructura de carpetas`)
      }
    }

    // Convertir map a array
    features.push(...featuresMap.values())

    return {
      success: features.length > 0,
      features,
      warnings,
      errors,
      sourceInfo: {
        type: 'folder',
        path: folderPath,
        parsedAt: new Date().toISOString(),
      },
    }
  } catch (err) {
    return {
      success: false,
      features: [],
      warnings: [],
      errors: [
        `Error leyendo carpeta: ${err instanceof Error ? err.message : 'Error desconocido'}`,
      ],
      sourceInfo: {
        type: 'folder',
        path: folderPath,
        parsedAt: new Date().toISOString(),
      },
    }
  }
}

function findReadme(folderPath: string): string | null {
  const possibleNames = ['README.md', 'readme.md', 'Readme.md', 'README.MD']

  for (const name of possibleNames) {
    const fullPath = path.join(folderPath, name)
    if (fs.existsSync(fullPath)) {
      return fullPath
    }
  }

  return null
}

function normalizeToFeatureName(folderName: string): string {
  // Convertir kebab-case o snake_case a Title Case
  return folderName
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim()
}

function generateKeywordsFromName(name: string): string[] {
  const words = name
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[-_]/g, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2)

  return [...new Set(words)]
}
