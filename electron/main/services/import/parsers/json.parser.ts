import * as fs from 'fs'
import type { ParsedFeature, ParseResult } from '@shared/types'

interface JsonFeatureInput {
  name?: string
  description?: string
  keywords?: string | string[]
  patterns?: string[]
}

export function parseJsonFile(filePath: string): ParseResult {
  const warnings: string[] = []
  const errors: string[] = []
  const features: ParsedFeature[] = []

  try {
    const content = fs.readFileSync(filePath, 'utf-8')
    let data: unknown

    try {
      data = JSON.parse(content)
    } catch {
      return {
        success: false,
        features: [],
        warnings: [],
        errors: ['El archivo no es JSON válido'],
        sourceInfo: {
          type: 'json',
          path: filePath,
          parsedAt: new Date().toISOString(),
        },
      }
    }

    if (!Array.isArray(data)) {
      return {
        success: false,
        features: [],
        warnings: [],
        errors: ['El JSON debe ser un array de features'],
        sourceInfo: {
          type: 'json',
          path: filePath,
          parsedAt: new Date().toISOString(),
        },
      }
    }

    data.forEach((item: JsonFeatureInput, index: number) => {
      const lineRef = `Elemento ${index + 1}`

      if (!item || typeof item !== 'object') {
        warnings.push(`${lineRef}: No es un objeto válido, omitido`)
        return
      }

      if (!item.name || typeof item.name !== 'string' || item.name.trim() === '') {
        warnings.push(`${lineRef}: Falta campo "name" o está vacío, omitido`)
        return
      }

      const name = item.name.trim()
      const description = typeof item.description === 'string' ? item.description.trim() : ''

      // Keywords puede ser string separado por comas o array
      let keywords: string[] = []
      if (Array.isArray(item.keywords)) {
        keywords = item.keywords.filter(
          (k): k is string => typeof k === 'string' && k.trim() !== ''
        )
      } else if (typeof item.keywords === 'string') {
        keywords = item.keywords
          .split(',')
          .map((k) => k.trim())
          .filter((k) => k !== '')
      }

      // Si no hay keywords, generar desde el nombre
      if (keywords.length === 0) {
        keywords = generateKeywordsFromName(name)
        warnings.push(`${lineRef}: Sin keywords, generados desde nombre: ${keywords.join(', ')}`)
      }

      const patterns = Array.isArray(item.patterns)
        ? item.patterns.filter((p): p is string => typeof p === 'string')
        : []

      features.push({
        name,
        description,
        keywords,
        patterns: patterns.length > 0 ? patterns : undefined,
        source: `JSON: elemento ${index + 1}`,
      })
    })

    return {
      success: features.length > 0,
      features,
      warnings,
      errors,
      sourceInfo: {
        type: 'json',
        path: filePath,
        parsedAt: new Date().toISOString(),
      },
    }
  } catch (err) {
    return {
      success: false,
      features: [],
      warnings: [],
      errors: [
        `Error leyendo archivo: ${err instanceof Error ? err.message : 'Error desconocido'}`,
      ],
      sourceInfo: {
        type: 'json',
        path: filePath,
        parsedAt: new Date().toISOString(),
      },
    }
  }
}

function generateKeywordsFromName(name: string): string[] {
  // Divide camelCase, PascalCase, kebab-case, snake_case
  const words = name
    .replace(/([a-z])([A-Z])/g, '$1 $2') // camelCase -> camel Case
    .replace(/[-_]/g, ' ') // kebab-case y snake_case
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2) // ignorar palabras muy cortas

  return [...new Set(words)]
}
