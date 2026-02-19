/**
 * HomologationService
 * Servicio para sugerir y aplicar matches automáticos entre features locales e items Monday usando IA
 */

import { MondayService, type MondayItem } from '../monday.service'
import { FeatureService } from '../feature.service'
import { ProjectService } from '../project.service'
import { databaseService } from '../database.service'
import { AIService } from '../ai/ai.service'
import type { LocalFeature } from '../../../../shared/types/feature.types'
import type {
  HomologationSuggestion,
  HomologationReport,
  HomologationStats,
  HomologationApplyResult,
  HomologationBulkApplyResult,
  HomologationAnalyzeParams,
  HomologationApplyParams,
  HomologationBulkApplyParams,
  HomologationAction,
  EnrichmentSuggestion,
} from '../../../../shared/types/homologation.types'

interface HomologationReportRow {
  id: string
  project_id: string
  analyzed_at: string
  suggestions: string // JSON
  stats: string // JSON
  model_used: string | null
  analysis_time: number | null
}

function generateSuggestionId(): string {
  return `sug-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

function generateReportId(): string {
  return `homolog-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

// Prompt para análisis de homologación con IA
const HOMOLOGATION_PROMPT = `Analiza la correspondencia entre features locales e items de Monday.

FEATURES LOCALES (sin vincular):
{localFeatures}

ITEMS MONDAY (sin vincular):
{mondayItems}

Para cada feature local, determina la mejor acción:
- "link": Vincular con un item Monday existente (especifica mondayItemId)
- "create": Crear nuevo item en Monday (no existe equivalente)
- "merge": La feature local corresponde a múltiples items Monday (especifica mergeTargets)
- "ignore": Feature que no necesita sincronización con Monday

Responde SOLO con un array JSON válido (sin markdown, sin backticks):
[
  {
    "localFeatureId": "<id de la feature local>",
    "action": "link" | "create" | "merge" | "ignore",
    "mondayItemId": "<id del item Monday si action=link>",
    "confidence": <0-1, qué tan seguro estás>,
    "reason": "<explicación breve en español>",
    "enrichmentSuggestions": [
      {
        "field": "<campo a enriquecer: description, keywords, status>",
        "suggestedValue": "<valor sugerido>",
        "source": "local" | "monday" | "inferred"
      }
    ],
    "mergeTargets": [
      { "mondayItemId": "<id>", "mondayItemName": "<nombre>" }
    ]
  }
]

Criterios para matching:
- Similitud en nombres (considerando sinónimos y variaciones)
- Keywords que coincidan con palabras del nombre/descripción Monday
- Contexto semántico similar
- Evitar falsos positivos: si no hay match claro, sugiere "create" o "ignore"
- Un item Monday solo puede vincularse a una feature local (no duplicar sugerencias)`

export class HomologationService {
  private static instance: HomologationService | null = null
  private aiService: AIService

  private constructor() {
    this.aiService = AIService.getInstance()
  }

  static getInstance(): HomologationService {
    if (!HomologationService.instance) {
      HomologationService.instance = new HomologationService()
    }
    return HomologationService.instance
  }

  /**
   * Analiza features locales y items Monday para sugerir matches
   */
  async analyze(params: HomologationAnalyzeParams): Promise<HomologationReport> {
    const startTime = Date.now()
    const { projectId, includeLinked = false, minConfidence = 0 } = params

    const project = ProjectService.get(projectId)
    if (!project) {
      throw new Error('Proyecto no encontrado')
    }

    if (!project.mondayBoardId) {
      throw new Error('Proyecto no tiene board de Monday configurado')
    }

    const mondayService = new MondayService(project.mondayToken || undefined)
    if (!mondayService.hasToken()) {
      throw new Error('Token de Monday no configurado')
    }

    // Obtener features locales
    const allFeatures = FeatureService.list(projectId)
    const localFeatures = includeLinked ? allFeatures : allFeatures.filter((f) => !f.mondayItemId)

    if (localFeatures.length === 0) {
      return this.createEmptyReport(projectId, allFeatures.length, startTime)
    }

    // Obtener items de Monday
    const allMondayItems = await mondayService.getBoardItems(project.mondayBoardId, 500)

    // Filtrar items ya vinculados
    const linkedItemIds = new Set(
      allFeatures.filter((f) => f.mondayItemId).map((f) => f.mondayItemId!)
    )
    const unlinkedMondayItems = allMondayItems.filter((item) => !linkedItemIds.has(item.id))

    // Si no hay items para vincular, crear reporte vacío
    if (unlinkedMondayItems.length === 0 && !includeLinked) {
      return this.createEmptyReport(
        projectId,
        allFeatures.length,
        startTime,
        localFeatures.length,
        0
      )
    }

    // Preparar contexto para IA
    const localFeaturesContext = localFeatures
      .map(
        (f) =>
          `- ID: ${f.id}
  Nombre: ${f.name}
  Keywords: [${f.keywords.join(', ')}]
  Descripción: ${f.description || '(sin descripción)'}
  Progreso: ${f.progress}%
  Status: ${f.status}`
      )
      .join('\n\n')

    const mondayItemsContext = unlinkedMondayItems
      .map((item) => {
        const statusCol = item.column_values.find((c) => c.id === 'status' || c.title === 'Status')
        return `- ID: ${item.id}
  Nombre: ${item.name}
  Estado: ${item.state}
  Status: ${statusCol?.text || 'N/A'}
  Grupo: ${item.group?.title || 'N/A'}`
      })
      .join('\n\n')

    // Construir prompt
    const prompt = HOMOLOGATION_PROMPT.replace(
      '{localFeatures}',
      localFeaturesContext || '(No hay features sin vincular)'
    ).replace('{mondayItems}', mondayItemsContext || '(No hay items sin vincular)')

    // Llamar a IA
    const result = await this.aiService.complete(prompt, {
      temperature: 0.3,
      maxTokens: 2000,
    })

    let suggestions: HomologationSuggestion[] = []

    if (result.success && result.content) {
      try {
        const parsed = this.parseJsonResponse(result.content)

        if (Array.isArray(parsed)) {
          suggestions = parsed
            .map((item) => this.validateSuggestion(item, localFeatures, unlinkedMondayItems))
            .filter((s): s is HomologationSuggestion => s !== null)
        }
      } catch (error) {
        console.error('Error parsing homologation response:', error, result.content)
      }
    }

    // Filtrar por confianza mínima
    if (minConfidence > 0) {
      suggestions = suggestions.filter((s) => s.confidence >= minConfidence)
    }

    // Calcular estadísticas
    const stats = this.calculateStats(allFeatures, allMondayItems, suggestions)

    const analysisTime = Date.now() - startTime

    const report: HomologationReport = {
      projectId,
      analyzedAt: new Date().toISOString(),
      suggestions,
      stats,
      modelUsed: result.provider,
      analysisTime,
    }

    // Guardar reporte en DB
    this.saveReport(report)

    return report
  }

  /**
   * Aplica una sugerencia de homologación
   */
  async apply(params: HomologationApplyParams): Promise<HomologationApplyResult> {
    const { projectId, suggestionId, overrideAction, createOptions } = params

    // Obtener reporte más reciente
    const report = this.getReport(projectId)
    if (!report) {
      return {
        suggestionId,
        success: false,
        action: 'ignore',
        featureId: '',
        error: 'No hay reporte de homologación disponible',
      }
    }

    // Buscar sugerencia
    const suggestion = report.suggestions.find((s) => s.id === suggestionId)
    if (!suggestion) {
      return {
        suggestionId,
        success: false,
        action: 'ignore',
        featureId: '',
        error: 'Sugerencia no encontrada',
      }
    }

    const action = overrideAction || suggestion.action

    try {
      switch (action) {
        case 'link':
          return await this.applyLink(projectId, suggestion)

        case 'create':
          return await this.applyCreate(projectId, suggestion, createOptions)

        case 'merge':
          // Merge requiere intervención manual por ahora
          return {
            suggestionId,
            success: false,
            action: 'merge',
            featureId: suggestion.localFeatureId,
            error: 'Merge requiere intervención manual',
          }

        case 'ignore':
          return {
            suggestionId,
            success: true,
            action: 'ignore',
            featureId: suggestion.localFeatureId,
          }

        default:
          return {
            suggestionId,
            success: false,
            action,
            featureId: suggestion.localFeatureId,
            error: `Acción no soportada: ${action}`,
          }
      }
    } catch (error) {
      return {
        suggestionId,
        success: false,
        action,
        featureId: suggestion.localFeatureId,
        error: error instanceof Error ? error.message : 'Error desconocido',
      }
    }
  }

  /**
   * Aplica múltiples sugerencias de homologación
   */
  async bulkApply(params: HomologationBulkApplyParams): Promise<HomologationBulkApplyResult> {
    const { projectId, suggestionIds, filterActions } = params

    const results: HomologationApplyResult[] = []
    let successful = 0
    let failed = 0

    for (const suggestionId of suggestionIds) {
      // Si hay filtro de acciones, verificar antes de aplicar
      if (filterActions && filterActions.length > 0) {
        const report = this.getReport(projectId)
        const suggestion = report?.suggestions.find((s) => s.id === suggestionId)
        if (suggestion && !filterActions.includes(suggestion.action)) {
          continue // Saltar esta sugerencia
        }
      }

      const result = await this.apply({ projectId, suggestionId })
      results.push(result)

      if (result.success) {
        successful++
      } else {
        failed++
      }
    }

    return {
      total: results.length,
      successful,
      failed,
      results,
    }
  }

  /**
   * Obtiene el reporte más reciente de homologación
   */
  getReport(projectId: string): HomologationReport | null {
    const db = databaseService.getDb()

    // Verificar si la tabla existe
    const tableExists = db
      .prepare(
        `
      SELECT name FROM sqlite_master
      WHERE type='table' AND name='homologation_reports'
    `
      )
      .get()

    if (!tableExists) {
      this.ensureTableExists()
    }

    const row = db
      .prepare(
        `
      SELECT * FROM homologation_reports
      WHERE project_id = ?
      ORDER BY analyzed_at DESC
      LIMIT 1
    `
      )
      .get(projectId) as HomologationReportRow | undefined

    if (!row) return null

    return {
      projectId: row.project_id,
      analyzedAt: row.analyzed_at,
      suggestions: JSON.parse(row.suggestions),
      stats: JSON.parse(row.stats),
      modelUsed: row.model_used ?? undefined,
      analysisTime: row.analysis_time ?? undefined,
    }
  }

  /**
   * Aplica acción de vincular feature con item Monday
   */
  private async applyLink(
    projectId: string,
    suggestion: HomologationSuggestion
  ): Promise<HomologationApplyResult> {
    if (!suggestion.mondayItemId) {
      return {
        suggestionId: suggestion.id,
        success: false,
        action: 'link',
        featureId: suggestion.localFeatureId,
        error: 'mondayItemId no especificado',
      }
    }

    // Actualizar feature con el vínculo
    FeatureService.update(projectId, suggestion.localFeatureId, {
      mondayItemId: suggestion.mondayItemId,
      mondayItemName: suggestion.mondayItemName,
    })

    // Aplicar sugerencias de enriquecimiento si las hay
    if (suggestion.enrichmentSuggestions?.length) {
      await this.applyEnrichments(
        projectId,
        suggestion.localFeatureId,
        suggestion.mondayItemId,
        suggestion.enrichmentSuggestions
      )
    }

    return {
      suggestionId: suggestion.id,
      success: true,
      action: 'link',
      featureId: suggestion.localFeatureId,
      mondayItemId: suggestion.mondayItemId,
    }
  }

  /**
   * Aplica acción de crear nuevo item en Monday
   */
  private async applyCreate(
    projectId: string,
    suggestion: HomologationSuggestion,
    createOptions?: HomologationApplyParams['createOptions']
  ): Promise<HomologationApplyResult> {
    const project = ProjectService.get(projectId)
    if (!project?.mondayBoardId) {
      return {
        suggestionId: suggestion.id,
        success: false,
        action: 'create',
        featureId: suggestion.localFeatureId,
        error: 'Board de Monday no configurado',
      }
    }

    const mondayService = new MondayService(project.mondayToken || undefined)
    if (!mondayService.hasToken()) {
      return {
        suggestionId: suggestion.id,
        success: false,
        action: 'create',
        featureId: suggestion.localFeatureId,
        error: 'Token de Monday no configurado',
      }
    }

    // Obtener feature para usar su nombre
    const feature = FeatureService.get(projectId, suggestion.localFeatureId)
    if (!feature) {
      return {
        suggestionId: suggestion.id,
        success: false,
        action: 'create',
        featureId: suggestion.localFeatureId,
        error: 'Feature no encontrada',
      }
    }

    // Crear item en Monday
    const columnValues = createOptions?.columnValues || {}

    // Mapear status si hay configuración
    if (createOptions?.initialStatus) {
      columnValues.status = { label: createOptions.initialStatus }
    }

    const createdItem = await mondayService.createItem(
      project.mondayBoardId,
      feature.name,
      Object.keys(columnValues).length > 0 ? columnValues : undefined,
      createOptions?.groupId
    )

    // Vincular feature con el nuevo item
    FeatureService.update(projectId, suggestion.localFeatureId, {
      mondayItemId: createdItem.id,
      mondayItemName: feature.name,
    })

    return {
      suggestionId: suggestion.id,
      success: true,
      action: 'create',
      featureId: suggestion.localFeatureId,
      mondayItemId: createdItem.id,
      createdItemId: createdItem.id,
    }
  }

  /**
   * Aplica sugerencias de enriquecimiento
   */
  private async applyEnrichments(
    projectId: string,
    featureId: string,
    mondayItemId: string,
    enrichments: EnrichmentSuggestion[]
  ): Promise<void> {
    const project = ProjectService.get(projectId)
    if (!project) return

    const _mondayService = new MondayService(project.mondayToken || undefined)

    for (const enrichment of enrichments) {
      try {
        if (enrichment.source === 'monday' || enrichment.source === 'inferred') {
          // Actualizar feature local
          const updates: Record<string, unknown> = {}

          switch (enrichment.field) {
            case 'description':
              updates.description = enrichment.suggestedValue
              break
            case 'keywords':
              // Parsear keywords si es string
              const keywords =
                typeof enrichment.suggestedValue === 'string'
                  ? enrichment.suggestedValue.split(',').map((k) => k.trim())
                  : enrichment.suggestedValue
              updates.keywords = keywords
              break
          }

          if (Object.keys(updates).length > 0) {
            FeatureService.update(projectId, featureId, updates)
          }
        } else if (enrichment.source === 'local') {
          // TODO: Actualizar Monday (requiere mapping de columnas)
        }
      } catch (error) {
        console.error('Error aplicando enriquecimiento:', error)
      }
    }
  }

  /**
   * Guarda un reporte de homologación
   */
  private saveReport(report: HomologationReport): void {
    const db = databaseService.getDb()

    this.ensureTableExists()

    const id = generateReportId()

    db.prepare(
      `
      INSERT INTO homologation_reports
      (id, project_id, analyzed_at, suggestions, stats, model_used, analysis_time)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      id,
      report.projectId,
      report.analyzedAt,
      JSON.stringify(report.suggestions),
      JSON.stringify(report.stats),
      report.modelUsed || null,
      report.analysisTime || null
    )

    // Limpiar reportes antiguos (mantener últimos 10)
    db.prepare(
      `
      DELETE FROM homologation_reports
      WHERE project_id = ? AND id NOT IN (
        SELECT id FROM homologation_reports
        WHERE project_id = ?
        ORDER BY analyzed_at DESC
        LIMIT 10
      )
    `
    ).run(report.projectId, report.projectId)
  }

  /**
   * Asegura que la tabla de reportes existe
   */
  private ensureTableExists(): void {
    const db = databaseService.getDb()

    db.prepare(
      `
      CREATE TABLE IF NOT EXISTS homologation_reports (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        analyzed_at TEXT NOT NULL,
        suggestions TEXT NOT NULL,
        stats TEXT NOT NULL,
        model_used TEXT,
        analysis_time INTEGER,
        FOREIGN KEY (project_id) REFERENCES projects(id)
      )
    `
    ).run()

    // Crear índice si no existe
    db.prepare(
      `
      CREATE INDEX IF NOT EXISTS idx_homologation_reports_project
      ON homologation_reports(project_id, analyzed_at DESC)
    `
    ).run()
  }

  /**
   * Crea un reporte vacío
   */
  private createEmptyReport(
    projectId: string,
    totalFeatures: number,
    startTime: number,
    unlinkedFeatures = 0,
    unlinkedMondayItems = 0
  ): HomologationReport {
    return {
      projectId,
      analyzedAt: new Date().toISOString(),
      suggestions: [],
      stats: {
        totalLocalFeatures: totalFeatures,
        totalMondayItems: 0,
        linkedFeatures: totalFeatures - unlinkedFeatures,
        unlinkedFeatures,
        unlinkedMondayItems,
        suggestedLinks: 0,
        suggestedCreations: 0,
        suggestedMerges: 0,
        suggestedIgnores: 0,
        averageConfidence: 0,
      },
      analysisTime: Date.now() - startTime,
    }
  }

  /**
   * Calcula estadísticas del análisis
   */
  private calculateStats(
    allFeatures: LocalFeature[],
    allMondayItems: MondayItem[],
    suggestions: HomologationSuggestion[]
  ): HomologationStats {
    const linkedFeatures = allFeatures.filter((f) => f.mondayItemId).length
    const linkedItemIds = new Set(
      allFeatures.filter((f) => f.mondayItemId).map((f) => f.mondayItemId!)
    )

    const stats: HomologationStats = {
      totalLocalFeatures: allFeatures.length,
      totalMondayItems: allMondayItems.length,
      linkedFeatures,
      unlinkedFeatures: allFeatures.length - linkedFeatures,
      unlinkedMondayItems: allMondayItems.filter((i) => !linkedItemIds.has(i.id)).length,
      suggestedLinks: suggestions.filter((s) => s.action === 'link').length,
      suggestedCreations: suggestions.filter((s) => s.action === 'create').length,
      suggestedMerges: suggestions.filter((s) => s.action === 'merge').length,
      suggestedIgnores: suggestions.filter((s) => s.action === 'ignore').length,
      averageConfidence:
        suggestions.length > 0
          ? suggestions.reduce((sum, s) => sum + s.confidence, 0) / suggestions.length
          : 0,
    }

    return stats
  }

  /**
   * Parsea respuesta JSON de la IA
   */
  private parseJsonResponse(content: string): unknown {
    let cleaned = content.trim()

    // Limpiar posibles backticks de markdown
    if (cleaned.startsWith('```json')) {
      cleaned = cleaned.slice(7)
    } else if (cleaned.startsWith('```')) {
      cleaned = cleaned.slice(3)
    }
    if (cleaned.endsWith('```')) {
      cleaned = cleaned.slice(0, -3)
    }
    cleaned = cleaned.trim()

    return JSON.parse(cleaned)
  }

  /**
   * Valida y enriquece una sugerencia de la IA
   */
  private validateSuggestion(
    item: Record<string, unknown>,
    localFeatures: LocalFeature[],
    mondayItems: MondayItem[]
  ): HomologationSuggestion | null {
    // Verificar que la feature local existe
    const feature = localFeatures.find((f) => f.id === item.localFeatureId)
    if (!feature) return null

    // Validar action
    const validActions: HomologationAction[] = ['link', 'create', 'merge', 'ignore']
    const action = validActions.includes(item.action as HomologationAction)
      ? (item.action as HomologationAction)
      : 'ignore'

    // Si es link, verificar que el item Monday existe
    let mondayItemId: string | undefined
    let mondayItemName: string | undefined

    if (action === 'link' && item.mondayItemId) {
      const mondayItem = mondayItems.find((m) => m.id === item.mondayItemId)
      if (mondayItem) {
        mondayItemId = mondayItem.id
        mondayItemName = mondayItem.name
      } else {
        // Item Monday no encontrado, cambiar a create
        return {
          id: generateSuggestionId(),
          localFeatureId: feature.id,
          localFeatureName: feature.name,
          localFeatureProgress: feature.progress,
          localFeatureKeywords: feature.keywords,
          action: 'create',
          confidence: Math.max(0, ((item.confidence as number) || 0.5) - 0.2),
          reason: `Item Monday sugerido no encontrado. Se recomienda crear nuevo item.`,
          enrichmentSuggestions: [],
        }
      }
    }

    // Validar merge targets
    let mergeTargets: Array<{ mondayItemId: string; mondayItemName: string }> | undefined

    if (action === 'merge' && Array.isArray(item.mergeTargets)) {
      mergeTargets = (item.mergeTargets as Array<Record<string, string>>)
        .map((t) => {
          const mondayItem = mondayItems.find((m) => m.id === t.mondayItemId)
          return mondayItem
            ? { mondayItemId: mondayItem.id, mondayItemName: mondayItem.name }
            : null
        })
        .filter((t): t is { mondayItemId: string; mondayItemName: string } => t !== null)

      if (mergeTargets.length === 0) {
        mergeTargets = undefined
      }
    }

    // Validar enrichment suggestions
    const enrichmentSuggestions: EnrichmentSuggestion[] = []

    if (Array.isArray(item.enrichmentSuggestions)) {
      for (const e of item.enrichmentSuggestions as Array<Record<string, unknown>>) {
        if (e.field && e.suggestedValue) {
          enrichmentSuggestions.push({
            field: String(e.field),
            currentValue: e.currentValue ? String(e.currentValue) : undefined,
            suggestedValue: String(e.suggestedValue),
            source: (['local', 'monday', 'inferred'].includes(String(e.source))
              ? String(e.source)
              : 'inferred') as 'local' | 'monday' | 'inferred',
            confidence: typeof e.confidence === 'number' ? e.confidence : 0.5,
          })
        }
      }
    }

    return {
      id: generateSuggestionId(),
      localFeatureId: feature.id,
      localFeatureName: feature.name,
      localFeatureProgress: feature.progress,
      localFeatureKeywords: feature.keywords,
      action,
      mondayItemId,
      mondayItemName,
      confidence: Math.min(1, Math.max(0, (item.confidence as number) || 0.5)),
      reason: String(item.reason || 'Sin razón especificada'),
      enrichmentSuggestions,
      mergeTargets,
    }
  }
}

// Export singleton getter
export const getHomologationService = () => HomologationService.getInstance()
