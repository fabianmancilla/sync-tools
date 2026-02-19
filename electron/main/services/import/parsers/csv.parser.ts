import * as fs from 'fs'
import type { ParsedFeature, ParseResult } from '@shared/types'
import type {
  FeatureClassifiers,
  FeatureMetadata,
  ImportConfiguration,
} from '@shared/types/classifier.types'
import { isValidNature, type NodeNature } from '@shared/constants/nature.constants'

/**
 * Obtiene los headers de un archivo CSV
 */
export function getCsvHeaders(filePath: string): string[] {
  try {
    const content = fs.readFileSync(filePath, 'utf-8')
    const lines = content
      .split(/\r?\n/)
      .filter((line) => line.trim() !== '' && !line.trimStart().startsWith('#'))
    if (lines.length === 0) return []
    return parseCSVLine(lines[0])
  } catch {
    return []
  }
}

/**
 * Obtiene las primeras N filas de datos de un CSV (sin headers)
 */
export function getCsvSampleRows(filePath: string, count = 3): string[][] {
  try {
    const content = fs.readFileSync(filePath, 'utf-8')
    const lines = content
      .split(/\r?\n/)
      .filter((line) => line.trim() !== '' && !line.trimStart().startsWith('#'))
    if (lines.length <= 1) return []

    return lines.slice(1, 1 + count).map((line) => parseCSVLine(line))
  } catch {
    return []
  }
}

/**
 * Obtiene todas las filas de datos de un CSV (sin headers) para análisis de jerarquía
 */
export function getAllCsvRows(filePath: string): string[][] {
  try {
    const content = fs.readFileSync(filePath, 'utf-8')
    const lines = content
      .split(/\r?\n/)
      .filter((line) => line.trim() !== '' && !line.trimStart().startsWith('#'))
    if (lines.length <= 1) return []

    return lines.slice(1).map((line) => parseCSVLine(line))
  } catch {
    return []
  }
}

/**
 * Parsea un CSV usando detección automática de columnas (legacy)
 */
export function parseCsvFile(filePath: string): ParseResult {
  const warnings: string[] = []
  const errors: string[] = []
  const features: ParsedFeature[] = []

  try {
    const content = fs.readFileSync(filePath, 'utf-8')
    const lines = content
      .split(/\r?\n/)
      .filter((line) => line.trim() !== '' && !line.trimStart().startsWith('#'))

    if (lines.length === 0) {
      return {
        success: false,
        features: [],
        warnings: [],
        errors: ['El archivo CSV está vacío'],
        sourceInfo: {
          type: 'csv',
          path: filePath,
          parsedAt: new Date().toISOString(),
        },
      }
    }

    // Primera línea = headers
    const headers = parseCSVLine(lines[0]).map((h) => h.toLowerCase().trim())
    const nameIdx = headers.findIndex((h) => h === 'name' || h === 'nombre')
    const descIdx = headers.findIndex(
      (h) => h === 'description' || h === 'descripcion' || h === 'desc'
    )
    const keywordsIdx = headers.findIndex(
      (h) => h === 'keywords' || h === 'palabras clave' || h === 'tags'
    )
    const patternsIdx = headers.findIndex((h) => h === 'patterns' || h === 'patrones')

    if (nameIdx === -1) {
      return {
        success: false,
        features: [],
        warnings: [],
        errors: ['No se encontró columna "name" o "nombre" en el CSV'],
        sourceInfo: {
          type: 'csv',
          path: filePath,
          parsedAt: new Date().toISOString(),
        },
      }
    }

    // Procesar filas de datos
    for (let i = 1; i < lines.length; i++) {
      const lineNum = i + 1
      const values = parseCSVLine(lines[i])

      const name = values[nameIdx]?.trim() || ''
      if (name === '') {
        warnings.push(`Línea ${lineNum}: Campo "name" vacío, omitida`)
        continue
      }

      const description = descIdx !== -1 ? values[descIdx]?.trim() || '' : ''

      // Keywords separados por ; o ,
      let keywords: string[] = []
      if (keywordsIdx !== -1 && values[keywordsIdx]) {
        keywords = values[keywordsIdx]
          .split(/[;,]/)
          .map((k) => k.trim())
          .filter((k) => k !== '')
      }

      if (keywords.length === 0) {
        keywords = generateKeywordsFromName(name)
        warnings.push(`Línea ${lineNum}: Sin keywords, generados desde nombre`)
      }

      let patterns: string[] | undefined
      if (patternsIdx !== -1 && values[patternsIdx]) {
        patterns = values[patternsIdx]
          .split(/[;]/)
          .map((p) => p.trim())
          .filter((p) => p !== '')
        if (patterns.length === 0) patterns = undefined
      }

      features.push({
        name,
        description,
        keywords,
        patterns,
        source: `CSV: línea ${lineNum}`,
      })
    }

    return {
      success: features.length > 0,
      features,
      warnings,
      errors,
      sourceInfo: {
        type: 'csv',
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
        type: 'csv',
        path: filePath,
        parsedAt: new Date().toISOString(),
      },
    }
  }
}

// Parser CSV simple que maneja comillas
function parseCSVLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++ // skip escaped quote
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current)
      current = ''
    } else {
      current += char
    }
  }

  result.push(current)
  return result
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

/**
 * Normaliza un valor de texto a un NodeNature válido.
 * Soporta español e inglés, con variantes comunes.
 */
export function normalizeNatureValue(value: string): NodeNature | undefined {
  const normalized = value.toLowerCase().trim()

  const NATURE_MAP: Record<string, NodeNature> = {
    // Pantalla
    pantalla: 'pantalla',
    screen: 'pantalla',
    page: 'pantalla',
    pagina: 'pantalla',
    página: 'pantalla',
    view: 'pantalla',
    vista: 'pantalla',
    // Componente
    componente: 'componente',
    component: 'componente',
    widget: 'componente',
    // Acción
    accion: 'accion',
    acción: 'accion',
    action: 'accion',
    operation: 'accion',
    operacion: 'accion',
    operación: 'accion',
    // Flujo
    flujo: 'flujo',
    flow: 'flujo',
    workflow: 'flujo',
    process: 'flujo',
    proceso: 'flujo',
    // Estado
    estado: 'estado',
    state: 'estado',
    status: 'estado',
    condition: 'estado',
    condicion: 'estado',
    condición: 'estado',
    // Regla
    regla: 'regla',
    rule: 'regla',
    policy: 'regla',
    politica: 'regla',
    política: 'regla',
    constraint: 'regla',
    restriccion: 'regla',
    restricción: 'regla',
  }

  // Direct lookup
  if (NATURE_MAP[normalized]) return NATURE_MAP[normalized]

  // If already a valid nature key, use it
  if (isValidNature(normalized)) return normalized

  return undefined
}

/**
 * Parsea un CSV usando ImportConfiguration (nuevo formato unificado)
 */
export function parseCsvWithConfig(filePath: string, config: ImportConfiguration): ParseResult {
  const warnings: string[] = []
  const errors: string[] = []
  const features: ParsedFeature[] = []

  try {
    const content = fs.readFileSync(filePath, 'utf-8')
    const lines = content
      .split(/\r?\n/)
      .filter((line) => line.trim() !== '' && !line.trimStart().startsWith('#'))

    if (lines.length === 0) {
      return {
        success: false,
        features: [],
        warnings: [],
        errors: ['El archivo CSV está vacío'],
        sourceInfo: { type: 'csv', path: filePath, parsedAt: new Date().toISOString() },
      }
    }

    const headers = parseCSVLine(lines[0])

    // Encontrar índices de columnas básicas
    const nameIdx = headers.indexOf(config.nameColumn)
    const descIdx = config.descriptionColumn ? headers.indexOf(config.descriptionColumn) : -1
    const keywordsIdx = config.keywordsColumn ? headers.indexOf(config.keywordsColumn) : -1
    const patternsIdx = config.patternsColumn ? headers.indexOf(config.patternsColumn) : -1
    const natureIdx = config.natureColumn ? headers.indexOf(config.natureColumn) : -1

    if (nameIdx === -1) {
      return {
        success: false,
        features: [],
        warnings: [],
        errors: [`Columna de nombre "${config.nameColumn}" no encontrada en el CSV`],
        sourceInfo: { type: 'csv', path: filePath, parsedAt: new Date().toISOString() },
      }
    }

    // Mapear índices de clasificadores (mantener el orden de config.classifiers)
    const classifierIndices = config.classifiers
      .map((c) => ({
        name: c.name,
        displayName: c.displayName,
        index: headers.indexOf(c.csvColumn),
        orderIndex: c.orderIndex,
      }))
      .filter((c) => c.index !== -1)

    // Mapear índices de metadata
    const metadataIndices = config.metadata
      .map((m) => ({
        name: m,
        index: headers.indexOf(m),
      }))
      .filter((m) => m.index !== -1)

    // Procesar filas de datos
    for (let i = 1; i < lines.length; i++) {
      const lineNum = i + 1
      const values = parseCSVLine(lines[i])

      const name = values[nameIdx]?.trim() || ''
      if (name === '') {
        warnings.push(`Línea ${lineNum}: Campo "name" vacío, omitida`)
        continue
      }

      const description = descIdx !== -1 ? values[descIdx]?.trim() || '' : ''

      // Keywords
      let keywords: string[] = []
      if (keywordsIdx !== -1 && values[keywordsIdx]) {
        keywords = values[keywordsIdx]
          .split(/[;,]/)
          .map((k) => k.trim())
          .filter((k) => k !== '')
      }
      if (keywords.length === 0) {
        keywords = generateKeywordsFromName(name)
      }

      // Patterns
      let patterns: string[] | undefined
      if (patternsIdx !== -1 && values[patternsIdx]) {
        patterns = values[patternsIdx]
          .split(/[;]/)
          .map((p) => p.trim())
          .filter((p) => p !== '')
        if (patterns.length === 0) patterns = undefined
      }

      // Construir classifiers
      const classifiers: FeatureClassifiers = {}
      for (const c of classifierIndices) {
        const value = values[c.index]?.trim()
        if (value) {
          classifiers[c.name] = value
        }
      }

      // Construir metadata
      const metadata: FeatureMetadata = {}
      for (const m of metadataIndices) {
        const value = values[m.index]?.trim()
        if (value) {
          // Intentar parsear como número si es posible
          const numValue = parseFloat(value)
          if (!isNaN(numValue) && value === numValue.toString()) {
            metadata[m.name] = numValue
          } else if (value.toLowerCase() === 'true') {
            metadata[m.name] = true
          } else if (value.toLowerCase() === 'false') {
            metadata[m.name] = false
          } else {
            metadata[m.name] = value
          }
        }
      }

      // Nature
      let nature: NodeNature | undefined
      if (natureIdx !== -1 && values[natureIdx]?.trim()) {
        nature = normalizeNatureValue(values[natureIdx])
        if (!nature) {
          warnings.push(
            `Línea ${lineNum}: Naturaleza "${values[natureIdx]}" no reconocida, ignorada`
          )
        }
      }

      features.push({
        name,
        description,
        keywords,
        patterns,
        classifiers: Object.keys(classifiers).length > 0 ? classifiers : undefined,
        metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
        nature,
        source: `CSV: línea ${lineNum}`,
      })
    }

    return {
      success: features.length > 0,
      features,
      warnings,
      errors,
      sourceInfo: { type: 'csv', path: filePath, parsedAt: new Date().toISOString() },
    }
  } catch (err) {
    return {
      success: false,
      features: [],
      warnings: [],
      errors: [
        `Error leyendo archivo: ${err instanceof Error ? err.message : 'Error desconocido'}`,
      ],
      sourceInfo: { type: 'csv', path: filePath, parsedAt: new Date().toISOString() },
    }
  }
}
