/**
 * CsvAnalyzerService - Servicio unificado de análisis de CSV
 *
 * Combina la lógica de ColumnMapperService y HierarchyAnalyzerService
 * en una sola llamada a IA con feedback de progreso.
 */

import { getAIService } from './ai.service'
import {
  extractJSON as extractJSONShared,
  repairJSON as repairJSONShared,
} from '../../../../shared/lib/json-utils'
import { getCsvHeaders, getCsvSampleRows, getAllCsvRows } from '../import/parsers/csv.parser'
import type {
  CsvAnalysisResult,
  AnalyzedColumn,
  AnalysisStage,
  HierarchyNode,
  ColumnStats,
  SuggestedClassifier,
} from '../../../../shared/types/classifier.types'
import {
  detectColumnMapping,
  hasOnlyNumericValues,
  hasTechnicalValues,
  type ColumnMappingTarget,
} from '../../../../shared/constants/import-patterns'

// Prompt unificado para análisis completo
const CSV_ANALYSIS_PROMPT = `Eres un experto en análisis de datos CSV para proyectos de software. Analiza las columnas y sus valores para:

1. **MAPEAR** cada columna a su función:
   - "name": Nombre/título de la feature (EXACTAMENTE UNA, obligatoria)
   - "description": Descripción o detalle
   - "keywords": Tags o palabras clave
   - "patterns": Rutas de archivos (globs)
   - "nature": Naturaleza del nodo (pantalla, componente, acción, flujo, estado, regla)
   - "classifier": Columnas que AGRUPAN features (módulo, sección, fase)
   - "metadata": Datos útiles por feature (priority, status, estimate)
   - "ignore": IDs técnicos, timestamps

2. **DETECTAR JERARQUÍA** entre clasificadores:
   - Ordenar de general a específico (menos valores = nivel superior)
   - Máximo 4-5 niveles útiles

3. **ADVERTIR** sobre problemas:
   - Valores numéricos sin contexto (ej: fase = "1,2,3" → sugerir nombres)
   - Demasiados valores únicos (>100) para clasificador
   - Columnas técnicas en lugar de semánticas (frontend/backend → metadata)

REGLAS CLAVE:
- Si "estimate/estimado/estimación" tiene valores como "2-3h", "1-2h" → ES METADATA, no jerarquía
- Si "type/tipo" tiene valores técnicos (frontend, backend) → ES METADATA
- Si una columna tiene >100 valores únicos → probablemente METADATA o IGNORE
- Prioriza CONTENIDO sobre nombre de columna

COLUMNAS Y ESTADÍSTICAS:
{columnsWithStats}

MUESTRA DE DATOS (primeras filas):
{sampleData}

RESPONDE ÚNICAMENTE con JSON válido:
{
  "columns": [
    {
      "csvColumn": "nombre_original",
      "mapping": "name|description|keywords|patterns|nature|classifier|metadata|ignore",
      "confidence": 0.95,
      "reasoning": "explicación breve",
      "hierarchyOrder": 0
    }
  ],
  "suggestedHierarchy": ["module", "section"],
  "suggestedMetadata": ["priority", "estimate"],
  "warnings": [
    { "column": "fase", "message": "Valores numéricos sin contexto", "suggestion": "Usar nombres como 'MVP', 'v1.0'" }
  ],
  "overallConfidence": 0.85
}`

export class CsvAnalyzerService {
  /**
   * Analiza un CSV completo: mapeo de columnas + detección de jerarquía
   */
  static async analyze(
    filePath: string,
    onStageChange?: (stage: AnalysisStage) => void,
    skipAI?: boolean
  ): Promise<CsvAnalysisResult> {
    // 1. Leer y parsear CSV
    onStageChange?.('reading')
    const { headers, rows, sampleRows } = await this.readCsv(filePath)

    if (headers.length === 0) {
      onStageChange?.('error')
      return {
        success: false,
        columns: [],
        suggestedHierarchy: [],
        suggestedMetadata: [],
        hierarchyPreview: [],
        aiUsed: false,
        aiWarnings: [],
        overallConfidence: 0,
        totalRows: 0,
        headers: [],
        sampleRows: [],
        error: 'CSV vacío o sin columnas',
      }
    }

    // 2. Calcular estadísticas por columna
    onStageChange?.('statistics')
    const columnStats = this.calculateColumnStats(headers, rows)

    // 3. Clasificar columnas (IA o heurístico)
    onStageChange?.('ai-classification')
    let result: CsvAnalysisResult

    const aiService = getAIService()
    const aiAvailable = skipAI ? false : await aiService.isAvailable()

    if (aiAvailable) {
      try {
        result = await this.classifyWithAI(aiService, headers, columnStats, sampleRows, rows)
      } catch (err) {
        const errorDetail = err instanceof Error ? err.message : String(err)
        console.error('[CsvAnalyzer] Error en IA, usando heurístico:', errorDetail)
        result = this.heuristicAnalysis(headers, columnStats, rows)
        result.aiWarnings.unshift(
          `Error en análisis con IA — se usó análisis heurístico como respaldo (${errorDetail})`
        )
      }
    } else {
      result = this.heuristicAnalysis(headers, columnStats, rows)
      if (!skipAI) {
        result.aiWarnings.unshift(
          'IA no configurada — Configura un proveedor en Ajustes → IA para análisis más preciso'
        )
      }
    }

    // 4. Agregar datos del CSV al resultado
    result.totalRows = rows.length
    result.headers = headers
    result.sampleRows = sampleRows.slice(0, 5)

    // Logging diagnóstico omitido (fue console.log de desarrollo)

    // 5. Generar preview de jerarquía
    onStageChange?.('hierarchy-detection')
    const classifierColumns = result.columns
      .filter((c) => c.suggestedMapping === 'classifier' && c.hierarchyOrder !== undefined)
      .sort((a, b) => (a.hierarchyOrder ?? 0) - (b.hierarchyOrder ?? 0))

    if (classifierColumns.length > 0) {
      result.hierarchyPreview = this.generateHierarchyPreview(
        classifierColumns.map((c) => c.csvColumn),
        rows,
        headers
      )
    }

    return result
  }

  /**
   * Lee y parsea un archivo CSV usando el parser existente
   */
  private static async readCsv(
    filePath: string
  ): Promise<{ headers: string[]; rows: string[][]; sampleRows: string[][] }> {
    const headers = getCsvHeaders(filePath)
    const rows = getAllCsvRows(filePath)
    const sampleRows = getCsvSampleRows(filePath, 10)

    return { headers, rows, sampleRows }
  }

  /**
   * Calcula estadísticas por columna
   */
  private static calculateColumnStats(headers: string[], rows: string[][]): ColumnStats[] {
    return headers.map((header, idx) => {
      const values = rows.map((row) => row[idx]?.trim() || '').filter((v) => v)
      const uniqueValues = [...new Set(values)]
      const emptyCount = rows.length - values.length

      return {
        column: header,
        totalRows: rows.length,
        uniqueCount: uniqueValues.length,
        cardinality: uniqueValues.length / Math.max(rows.length, 1),
        samples: uniqueValues.slice(0, 10),
        isEmpty: emptyCount > rows.length * 0.5,
      }
    })
  }

  /**
   * Clasificación de columnas usando IA (el caller ya verificó disponibilidad)
   */
  private static async classifyWithAI(
    aiService: ReturnType<typeof getAIService>,
    headers: string[],
    columnStats: ColumnStats[],
    sampleRows: string[][],
    _allRows: string[][]
  ): Promise<CsvAnalysisResult> {
    // Limitar columnas para el prompt (max 30 columnas)
    const limitedStats = columnStats.slice(0, 30)

    // Formatear estadísticas para el prompt
    const statsText = limitedStats
      .map((s) => {
        const isNumeric = hasOnlyNumericValues(s.samples)
        const isTechnical = hasTechnicalValues(s.samples)
        const flags = [isNumeric ? 'NUMÉRICO' : '', isTechnical ? 'TÉCNICO' : '']
          .filter(Boolean)
          .join(', ')
        // Limitar samples a 3 y truncar valores largos
        const samples = s.samples.slice(0, 3).map((v) => v.substring(0, 30))

        return `- "${s.column}": ${s.uniqueCount} únicos, ${s.isEmpty ? 'VACÍO, ' : ''}${flags ? `[${flags}], ` : ''}ej: [${samples.join(', ')}]`
      })
      .join('\n')

    // Formatear muestra de datos (solo 2 filas, truncadas)
    const sampleText = sampleRows
      .slice(0, 2)
      .map((row, i) => {
        const cells = row
          .slice(0, 15) // Max 15 columnas en la muestra
          .map((v, j) => `${headers[j]}="${v.substring(0, 25)}${v.length > 25 ? '...' : ''}"`)
          .join(', ')
        return `Fila ${i + 1}: ${cells}${row.length > 15 ? '...' : ''}`
      })
      .join('\n')

    const prompt = CSV_ANALYSIS_PROMPT.replace('{columnsWithStats}', statsText).replace(
      '{sampleData}',
      sampleText
    )

    const aiResult = await aiService.complete(prompt, {
      temperature: 0.2,
      maxTokens: 4096,
      timeout: 90_000,
    })
    if (!aiResult.success || !aiResult.content) {
      throw new Error(aiResult.error || 'IA no retornó contenido')
    }

    // Parsear respuesta
    try {
      const parsed = this.extractJSON(aiResult.content)

      // Procesar columnas
      const columns: AnalyzedColumn[] = headers.map((header) => {
        const stats = columnStats.find((s) => s.column === header)!
        const aiColumn = parsed.columns?.find(
          (c: { csvColumn: string }) =>
            c.csvColumn.toLowerCase() === header.toLowerCase() || c.csvColumn === header
        )

        if (aiColumn) {
          const validatedMapping = this.validateMapping(aiColumn.mapping)
          return {
            csvColumn: header,
            normalizedName: this.normalizeColumnName(header),
            displayName: this.formatDisplayName(header),
            suggestedMapping: validatedMapping,
            confidence: Math.max(0, Math.min(1, aiColumn.confidence || 0.5)),
            reasoning: aiColumn.reasoning,
            stats: {
              uniqueCount: stats.uniqueCount,
              cardinality: stats.cardinality,
              samples: stats.samples,
              isEmpty: stats.isEmpty,
              isNumericOnly: hasOnlyNumericValues(stats.samples),
              hasTechnicalValues: hasTechnicalValues(stats.samples),
            },
            hierarchyOrder: validatedMapping === 'classifier' ? aiColumn.hierarchyOrder : undefined,
          }
        }

        // Fallback heurístico para columnas no analizadas
        const detected = detectColumnMapping(header)
        return {
          csvColumn: header,
          normalizedName: this.normalizeColumnName(header),
          displayName: this.formatDisplayName(header),
          suggestedMapping: detected?.target || 'ignore',
          confidence: detected?.confidence || 0.3,
          stats: {
            uniqueCount: stats.uniqueCount,
            cardinality: stats.cardinality,
            samples: stats.samples,
            isEmpty: stats.isEmpty,
            isNumericOnly: hasOnlyNumericValues(stats.samples),
            hasTechnicalValues: hasTechnicalValues(stats.samples),
          },
        }
      })

      // Asegurar exactamente una columna de nombre
      this.ensureNameColumn(columns)

      // Validación post-IA: rescatar clasificadores obvios que la IA no detectó
      this.rescueObviousClassifiers(columns)

      // Extraer warnings
      const aiWarnings: string[] = []
      if (parsed.warnings && Array.isArray(parsed.warnings)) {
        for (const w of parsed.warnings) {
          if (typeof w === 'object' && w.column && w.message) {
            aiWarnings.push(`${w.column}: ${w.message}${w.suggestion ? ` (${w.suggestion})` : ''}`)
          }
        }
      }

      return {
        success: true,
        columns,
        suggestedHierarchy: parsed.suggestedHierarchy || [],
        suggestedMetadata: parsed.suggestedMetadata || [],
        hierarchyPreview: [],
        aiUsed: true,
        aiProvider: aiService.getProviderType(),
        aiWarnings,
        overallConfidence: parsed.overallConfidence || 0.8,
        totalRows: 0,
        headers: [],
        sampleRows: [],
      }
    } catch (parseError) {
      throw new Error(
        `Error parseando respuesta de IA: ${parseError instanceof Error ? parseError.message : String(parseError)}`
      )
    }
  }

  /**
   * Extrae JSON de la respuesta de IA, tolerando texto extra y reparando errores comunes de LLMs.
   * Delega a shared/lib/json-utils.ts
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static extractJSON(raw: string): any {
    return extractJSONShared(raw)
  }

  /**
   * Repara errores comunes que los LLMs generan en JSON.
   * Delega a shared/lib/json-utils.ts
   */
  static repairJSON(json: string): string {
    return repairJSONShared(json)
  }

  /**
   * Análisis heurístico (fallback)
   */
  private static heuristicAnalysis(
    headers: string[],
    columnStats: ColumnStats[],
    _allRows: string[][]
  ): CsvAnalysisResult {
    const aiWarnings: string[] = []
    const suggestedHierarchy: string[] = []
    const suggestedMetadata: string[] = []
    let classifierOrder = 0

    const columns: AnalyzedColumn[] = headers.map((header) => {
      const stats = columnStats.find((s) => s.column === header)!
      const isNumeric = hasOnlyNumericValues(stats.samples)
      const isTechnical = hasTechnicalValues(stats.samples)

      // Detectar mapeo por patrones
      const detected = detectColumnMapping(header)
      let mapping: ColumnMappingTarget = detected?.target || 'ignore'
      let confidence = detected?.confidence || 0.3
      let hierarchyOrder: number | undefined

      // Ajustes basados en contenido
      if (mapping === 'classifier') {
        // Verificar si realmente debería ser metadata usando cardinalidad
        // (cardinalidad > 0.5 = más de la mitad de filas tienen valores únicos → no agrupa bien)
        if (stats.cardinality > 0.5) {
          mapping = 'metadata'
          confidence = 0.7
          aiWarnings.push(
            `${header}: Cardinalidad muy alta (${stats.uniqueCount}/${stats.totalRows} únicos), clasificado como metadata`
          )
        } else if (stats.cardinality > 0.3) {
          // Cardinalidad media: mantener como classifier pero con advertencia
          confidence -= 0.15
          aiWarnings.push(
            `${header}: Cardinalidad moderada (${stats.uniqueCount} valores únicos). Verifica que agrupa correctamente.`
          )
        } else if (isTechnical) {
          mapping = 'metadata'
          confidence = 0.75
          suggestedMetadata.push(header)
        } else if (isNumeric && stats.samples.every((s) => /^\d+$/.test(s))) {
          // Solo números sin contexto
          aiWarnings.push(
            `${header}: Contiene solo números (${stats.samples.slice(0, 3).join(', ')}). Considera usar nombres descriptivos.`
          )
          // Aún puede ser classifier pero con menor confianza
          confidence -= 0.2
        }

        if (mapping === 'classifier') {
          hierarchyOrder = classifierOrder++
          suggestedHierarchy.push(header)
        }
      }

      if (mapping === 'metadata') {
        suggestedMetadata.push(header)
      }

      return {
        csvColumn: header,
        normalizedName: this.normalizeColumnName(header),
        displayName: this.formatDisplayName(header),
        suggestedMapping: mapping,
        confidence,
        stats: {
          uniqueCount: stats.uniqueCount,
          cardinality: stats.cardinality,
          samples: stats.samples,
          isEmpty: stats.isEmpty,
          isNumericOnly: isNumeric,
          hasTechnicalValues: isTechnical,
        },
        hierarchyOrder,
      }
    })

    // Asegurar exactamente una columna de nombre
    this.ensureNameColumn(columns)

    // Ordenar clasificadores por cardinalidad (menos valores = nivel más alto)
    const classifiers = columns.filter((c) => c.suggestedMapping === 'classifier')
    classifiers.sort((a, b) => a.stats.uniqueCount - b.stats.uniqueCount)
    classifiers.forEach((c, idx) => {
      c.hierarchyOrder = idx
    })

    // Reconstruir suggestedHierarchy en orden correcto
    const orderedHierarchy = classifiers.map((c) => c.csvColumn)

    // Calcular confianza promedio
    const avgConfidence =
      columns.length > 0 ? columns.reduce((sum, c) => sum + c.confidence, 0) / columns.length : 0

    return {
      success: true,
      columns,
      suggestedHierarchy: orderedHierarchy,
      suggestedMetadata: [...new Set(suggestedMetadata)],
      hierarchyPreview: [],
      aiUsed: false,
      aiWarnings,
      overallConfidence: avgConfidence,
      totalRows: 0,
      headers: [],
      sampleRows: [],
    }
  }

  /**
   * Asegura que exactamente una columna esté mapeada a 'name'
   */
  private static ensureNameColumn(columns: AnalyzedColumn[]): void {
    const nameColumns = columns.filter((c) => c.suggestedMapping === 'name')

    if (nameColumns.length === 0) {
      // Buscar la primera columna que no sea ignore, classifier o metadata
      const candidate =
        columns.find(
          (c) =>
            c.suggestedMapping !== 'ignore' &&
            c.suggestedMapping !== 'classifier' &&
            c.suggestedMapping !== 'metadata'
        ) || columns[0]

      if (candidate) {
        candidate.suggestedMapping = 'name'
        candidate.confidence = 0.5
        candidate.reasoning = 'Asignado como nombre por defecto'
      }
    } else if (nameColumns.length > 1) {
      // Mantener solo la primera, cambiar las demás a description
      for (let i = 1; i < nameColumns.length; i++) {
        nameColumns[i].suggestedMapping = 'description'
        nameColumns[i].confidence *= 0.8
      }
    }
  }

  /**
   * Validación post-IA: si la IA no detectó ningún clasificador,
   * rescata columnas que por patrón y cardinalidad son claramente jerárquicas.
   */
  private static rescueObviousClassifiers(columns: AnalyzedColumn[]): void {
    const hasAnyClassifier = columns.some((c) => c.suggestedMapping === 'classifier')
    if (hasAnyClassifier) return

    // No hay clasificadores — buscar candidatos obvios
    let classifierOrder = 0
    for (const col of columns) {
      // Solo rescatar columnas que no sean name/description/keywords/patterns/nature
      if (['name', 'description', 'keywords', 'patterns', 'nature'].includes(col.suggestedMapping))
        continue

      const detected = detectColumnMapping(col.csvColumn)
      if (
        detected?.target === 'classifier' &&
        col.stats.cardinality < 0.3 &&
        !col.stats.hasTechnicalValues
      ) {
        col.suggestedMapping = 'classifier'
        col.hierarchyOrder = classifierOrder++
        col.confidence = Math.max(col.confidence, 0.7)
        col.reasoning = `Rescatado: patrón "${col.csvColumn}" con cardinalidad baja (${col.stats.cardinality.toFixed(3)})`
      }
    }

    // Reordenar por cardinalidad (menos valores = nivel más alto)
    const classifiers = columns.filter((c) => c.suggestedMapping === 'classifier')
    classifiers.sort((a, b) => a.stats.uniqueCount - b.stats.uniqueCount)
    classifiers.forEach((c, idx) => {
      c.hierarchyOrder = idx
    })
  }

  /**
   * Genera preview de árbol de jerarquía.
   * Acepta string[] (nombres de columnas) o SuggestedClassifier[] (objetos con metadata).
   */
  static generateHierarchyPreview(
    input: string[] | SuggestedClassifier[],
    rows: string[][],
    headers: string[]
  ): HierarchyNode[] {
    if (input.length === 0) return []

    let classifierColumns: string[]

    if (typeof input[0] === 'string') {
      classifierColumns = input as string[]
    } else {
      const sorted = [...(input as SuggestedClassifier[])]
        .filter((c) => c.isHierarchical)
        .sort((a, b) => a.orderIndex - b.orderIndex)
      classifierColumns = sorted.map((c) => c.csvColumn)
    }

    if (classifierColumns.length === 0) return []

    const columnIndices = classifierColumns.map((col) => headers.indexOf(col))

    return this.buildTree(classifierColumns, columnIndices, rows, 0, {})
  }

  /**
   * Construye árbol recursivamente
   */
  private static buildTree(
    classifiers: string[],
    columnIndices: number[],
    rows: string[][],
    level: number,
    parentPath: Record<string, string>
  ): HierarchyNode[] {
    if (level >= classifiers.length) return []

    const classifier = classifiers[level]
    const columnIdx = columnIndices[level]

    // Filtrar filas que coinciden con el path del padre
    const filteredRows = rows.filter((row) => {
      for (const [key, value] of Object.entries(parentPath)) {
        const idx = columnIndices[classifiers.indexOf(key)]
        if (row[idx] !== value) return false
      }
      return true
    })

    // Obtener valores únicos para este nivel
    const uniqueValues = [
      ...new Set(filteredRows.map((row) => row[columnIdx]?.trim()).filter((v) => v)),
    ]

    // Limitar a 20 valores para el preview
    const limitedValues = uniqueValues.slice(0, 20)

    return limitedValues.map((value) => {
      const newPath = { ...parentPath, [classifier]: value }
      const featureCount = filteredRows.filter((row) => row[columnIdx]?.trim() === value).length
      const children = this.buildTree(classifiers, columnIndices, rows, level + 1, newPath)

      return {
        value,
        classifier,
        children,
        featureCount,
      }
    })
  }

  /**
   * Valida que el mapeo sea válido
   */
  private static validateMapping(mapping: string): ColumnMappingTarget {
    const validMappings: ColumnMappingTarget[] = [
      'name',
      'description',
      'keywords',
      'patterns',
      'nature',
      'classifier',
      'metadata',
      'ignore',
    ]
    const normalized = mapping?.toLowerCase().trim()
    return validMappings.includes(normalized as ColumnMappingTarget)
      ? (normalized as ColumnMappingTarget)
      : 'ignore'
  }

  /**
   * Normaliza nombre de columna a snake_case
   */
  private static normalizeColumnName(name: string): string {
    return name
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/-/g, '_')
      .replace(/[^a-z0-9_]/g, '')
  }

  /**
   * Formatea nombre para display (Title Case)
   */
  private static formatDisplayName(name: string): string {
    return name
      .replace(/_/g, ' ')
      .replace(/-/g, ' ')
      .split(' ')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')
  }
}
