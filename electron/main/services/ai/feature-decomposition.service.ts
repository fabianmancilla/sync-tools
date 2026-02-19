/**
 * FeatureDecompositionService
 * Servicio para descomponer features grandes en sub-tareas usando IA local
 */

import { databaseService } from '../database.service'
import { FeatureService } from '../feature.service'
import { ProjectService } from '../project.service'
import { MondayService } from '../monday.service'
import { AIService } from './ai.service'
import {
  buildFeatureTree,
  findNodeInTree,
  getAncestorChain,
} from '../../../../shared/lib/feature-tree'
import {
  getHierarchyLevel,
  type HierarchyLevelConfig,
} from '../../../../shared/constants/hierarchy.constants'
import { getNatureConfig, isValidNature } from '../../../../shared/constants/nature.constants'
import type { NodeNature } from '../../../../shared/constants/nature.constants'
import type { LocalFeature } from '../../../../shared/types/feature.types'
import type {
  DecompositionResult,
  SuggestedSubtask,
  DecomposeFeatureParams,
  CreateSubtasksParams,
  CreateSubtasksResult,
  FeatureRelationship,
  GetRelationshipsResult,
  LinkParentParams,
  RelationshipOperationResult,
} from '../../../../shared/types/ai-analysis.types'

interface RelationshipRow {
  id: string
  project_id: string
  parent_feature_id: string
  child_feature_id: string
  relationship_type: string
  created_at: string
}

function generateRelationshipId(): string {
  return `rel-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

interface DecompositionContext {
  feature: LocalFeature
  level: HierarchyLevelConfig
  projectName: string
  projectDescription: string
  existingChildren: LocalFeature[]
  siblings: LocalFeature[]
  ancestors: LocalFeature[]
  recentCommits: string
}

/**
 * Construye criterios, convenciones de nombrado y ejemplos adaptados al nivel jerárquico.
 */
function getLevelGuidance(depth: number): {
  criteria: string
  naming: string
  examples: string
  antiPatterns: string
} {
  if (depth === 0) {
    // Módulo → Vistas
    return {
      criteria: [
        '1. Cada vista representa una pantalla, sección funcional o flujo principal del módulo',
        '2. Agrupa funcionalidades por área de responsabilidad (entrada, visualización, configuración)',
        '3. Piensa en vistas como: pantallas de usuario, flujos de datos, configuraciones, dashboards',
      ].join('\n'),
      naming: [
        '- Usa SUSTANTIVOS o frases nominales: "Login", "Registro de usuario", "Dashboard principal", "Configuración de perfil"',
        '- Los nombres describen QUÉ ES la vista, no qué hace',
      ].join('\n'),
      examples:
        '"Login", "Registro de usuario", "Lista de productos", "Detalle de pedido", "Dashboard de métricas", "Configuración general"',
      antiPatterns:
        'NO uses verbos como inicio del nombre (mal: "Implementar login", "Configurar perfil"). NO generes tareas de desarrollo.',
    }
  } else if (depth === 1) {
    // Vista → Bloques
    return {
      criteria: [
        '1. Cada bloque es una sección visual o funcional concreta DENTRO de la vista',
        '2. Identifica componentes de interfaz: formularios, tablas, paneles, headers, sidebars, cards, modales',
        '3. Separa por responsabilidad visual: zona de entrada, zona de contenido, zona de acciones, zona de navegación',
      ].join('\n'),
      naming: [
        '- Usa SUSTANTIVOS que describan la sección de UI: "Formulario de login", "Tabla de usuarios", "Panel de filtros", "Header de navegación"',
        '- El nombre describe QUÉ ES el bloque visualmente, no una tarea a realizar',
      ].join('\n'),
      examples:
        '"Formulario de login", "Tabla de resultados", "Panel lateral de filtros", "Barra de acciones", "Card de resumen", "Modal de confirmación", "Breadcrumb de navegación"',
      antiPatterns:
        'NO uses verbos como inicio del nombre (mal: "Configurar autenticación", "Integrar componentes", "Desarrollar interfaz"). Los bloques NO son tareas ni acciones de desarrollo.',
    }
  } else if (depth === 2) {
    // Bloque → Elementos
    return {
      criteria: [
        '1. Cada elemento es una pieza específica del bloque: un campo, un botón, una validación, un flujo interno',
        '2. Nivel de granularidad: un componente UI concreto, una regla de negocio, o una interacción',
        '3. Puede ser implementable en 1-3 días de trabajo',
      ].join('\n'),
      naming: [
        '- Usa nombres específicos: "Campo de email", "Botón de envío", "Validación de contraseña", "Flujo de recuperación"',
        '- Permite verbos solo si describen una acción del USUARIO (no del desarrollador): "Enviar formulario", "Filtrar por fecha"',
      ].join('\n'),
      examples:
        '"Campo de email", "Selector de fecha", "Botón de guardar", "Validación de formato", "Indicador de carga", "Mensaje de error", "Autocompletado de dirección"',
      antiPatterns:
        'NO uses jerga de desarrollo (mal: "Implementar validación", "Agregar handler", "Crear componente"). Describe desde la perspectiva del producto.',
    }
  } else {
    // Elemento → Sub-elementos
    return {
      criteria: [
        '1. Cada sub-elemento es una unidad de trabajo específica y completable',
        '2. Debe ser completable en 1-3 días de trabajo',
        '3. Los sub-elementos deben ser independientes cuando sea posible',
      ].join('\n'),
      naming: [
        '- A este nivel sí puedes usar verbos de implementación: "Validar formato de email", "Manejar estado de error"',
        '- Mantén nombres concisos y accionables',
      ].join('\n'),
      examples:
        '"Validar formato de email", "Estado de carga del botón", "Mensaje de éxito", "Retry en caso de fallo", "Animación de transición"',
      antiPatterns:
        'NO generes pasos demasiado granulares ni genéricos (mal: "Hacer pruebas", "Revisar código", "Actualizar dependencias").',
    }
  }
}

/**
 * Construye el system prompt con rol, reglas y formato de respuesta.
 * Separado del user prompt para mayor efectividad con modelos locales.
 */
function buildDecompositionSystemPrompt(depth: number): string {
  const level = getHierarchyLevel(depth)
  const childLevelConfig = getHierarchyLevel(Math.min(depth + 1, 3))
  const childLabel = level.childLabel
  const guidance = getLevelGuidance(depth)

  return [
    `Eres un arquitecto de producto que define la ESTRUCTURA interna de un proyecto de software.`,
    `Tu tarea: dado un ${level.displayName.toLowerCase()}, proponer sus ${childLabel} (${childLevelConfig.displayNamePlural.toLowerCase()}).`,
    ``,
    `REGLA FUNDAMENTAL: NO generes tareas de desarrollo, tickets ni acciones de programador.`,
    `Estás definiendo PARTES ESTRUCTURALES del producto (qué contiene), no trabajo por hacer.`,
    ``,
    `CRITERIOS PARA ${childLabel.toUpperCase()}:`,
    guidance.criteria,
    ``,
    `CONVENCIONES DE NOMBRE:`,
    guidance.naming,
    `Ejemplos correctos: ${guidance.examples}`,
    guidance.antiPatterns,
    ``,
    `NATURALEZA — asigna una a cada ${childLevelConfig.displayName.toLowerCase()}:`,
    `- "pantalla": pantalla o vista completa`,
    `- "componente": sección visual/UI`,
    `- "accion": acción del usuario o sistema`,
    `- "flujo": secuencia de pasos`,
    `- "estado": estados posibles (activo, error, cargando)`,
    `- "regla": regla de negocio o validación`,
    ``,
    `FORMATO: responde SOLO con JSON válido (sin markdown, sin backticks):`,
    `{`,
    `  "items": [`,
    `    {`,
    `      "name": "<nombre según convenciones>",`,
    `      "description": "<qué es y qué contiene>",`,
    `      "suggestedNature": "<pantalla|componente|accion|flujo|estado|regla>",`,
    `      "estimatedEffort": "<small|medium|large>",`,
    `      "dependencies": []`,
    `    }`,
    `  ],`,
    `  "reasoning": "<breve explicación>",`,
    `  "confidence": 0.8`,
    `}`,
  ].join('\n')
}

/**
 * Construye el user prompt con los datos contextuales del nodo a descomponer.
 */
function buildDecompositionUserPrompt(ctx: DecompositionContext): string {
  const {
    feature,
    level,
    projectName,
    projectDescription,
    existingChildren,
    siblings,
    ancestors,
    recentCommits,
  } = ctx
  const childLabel = level.childLabel
  const natureDisplay = feature.nature ? getNatureConfig(feature.nature).displayName : null

  const parts: string[] = []

  // Proyecto
  parts.push(`PROYECTO: ${projectName}`)
  if (projectDescription) parts.push(`Descripción: ${projectDescription}`)
  parts.push('')

  // Nodo a descomponer
  parts.push(`${level.displayName.toUpperCase()} A DESCOMPONER:`)
  parts.push(`Nombre: ${feature.name}`)
  if (natureDisplay) parts.push(`Naturaleza: ${natureDisplay}`)
  parts.push(`Descripción: ${feature.description || '(sin descripción)'}`)
  if (feature.keywords.length > 0) parts.push(`Keywords: ${feature.keywords.join(', ')}`)
  parts.push(`Progreso: ${feature.progress}%`)
  parts.push('')

  // Ubicación jerárquica
  if (ancestors.length > 0) {
    const breadcrumb = ancestors
      .map((a, i) => {
        const ancestorLevel = getHierarchyLevel(i)
        return `${ancestorLevel.displayName} "${a.name}"`
      })
      .join(' > ')
    parts.push(`UBICACIÓN: ${breadcrumb} > ${level.displayName} "${feature.name}"`)
    parts.push('')
  }

  // Hermanos
  if (siblings.length > 0) {
    parts.push(`${level.displayNamePlural.toUpperCase()} HERMANOS:`)
    for (const s of siblings.slice(0, 8)) {
      const sNature = s.nature ? getNatureConfig(s.nature).displayName : ''
      parts.push(`- ${s.name}${sNature ? ` [${sNature}]` : ''} (${s.progress}%)`)
    }
    parts.push('')
  }

  // Hijos existentes
  if (existingChildren.length > 0) {
    const childLevelLabel = childLabel.charAt(0).toUpperCase() + childLabel.slice(1)
    parts.push(`${childLevelLabel.toUpperCase()} YA EXISTENTES (${existingChildren.length}):`)
    for (const c of existingChildren.slice(0, 10)) {
      const cNature = c.nature ? getNatureConfig(c.nature).displayName : ''
      const desc = c.description ? ` — ${c.description.slice(0, 80)}` : ''
      parts.push(`- ${c.name}${cNature ? ` [${cNature}]` : ''}${desc}`)
    }
    parts.push(`\nCOMPLEMENTA los ${childLabel} existentes, NO los dupliques.`)
    parts.push('')
  }

  // Commits
  if (recentCommits) {
    parts.push(`COMMITS RECIENTES:\n${recentCommits}`)
    parts.push('')
  }

  // Instrucción final
  const min = existingChildren.length > 0 ? 2 : 3
  parts.push(`Propón entre ${min} y 8 ${childLabel} para este ${level.displayName.toLowerCase()}.`)

  return parts.join('\n')
}

export class FeatureDecompositionService {
  private static instance: FeatureDecompositionService | null = null
  private aiService: AIService

  private constructor() {
    this.aiService = AIService.getInstance()
  }

  static getInstance(): FeatureDecompositionService {
    if (!FeatureDecompositionService.instance) {
      FeatureDecompositionService.instance = new FeatureDecompositionService()
    }
    return FeatureDecompositionService.instance
  }

  /**
   * Descompone una feature en subtareas sugeridas usando IA
   */
  async decompose(params: DecomposeFeatureParams): Promise<DecompositionResult | null> {
    const { projectId, featureId } = params

    // Obtener feature
    const feature = FeatureService.get(projectId, featureId)
    if (!feature) {
      return null
    }

    // Obtener contexto completo del proyecto
    const project = ProjectService.get(projectId)
    const allFeatures = FeatureService.list(projectId)

    // Nivel jerárquico via árbol
    const tree = buildFeatureTree(allFeatures)
    const node = findNodeInTree(tree, featureId)
    const depth = node?.depth ?? 0
    const level = getHierarchyLevel(depth)

    // Hijos existentes (para complementar, NO para early return)
    const existingChildren = allFeatures.filter((f) => f.parentFeatureId === featureId)

    // Hermanos (mismo parent)
    const siblings = feature.parentFeatureId
      ? allFeatures.filter(
          (f) => f.parentFeatureId === feature.parentFeatureId && f.id !== featureId
        )
      : allFeatures.filter((f) => !f.parentFeatureId && f.id !== featureId)

    // Ancestros
    const ancestors = getAncestorChain(allFeatures, featureId)

    // Commits recientes
    const recentCommits = feature.commits
      .slice(0, 10)
      .map((c) => `- [${c.shortHash}] ${c.message} (${c.author}, ${c.date})`)
      .join('\n')

    // Construir prompts separados (system + user) para mayor efectividad
    const systemPrompt = buildDecompositionSystemPrompt(depth)
    const userPrompt = buildDecompositionUserPrompt({
      feature,
      level,
      projectName: project?.name || 'Sin nombre',
      projectDescription: project?.description || '',
      existingChildren,
      siblings,
      ancestors,
      recentCommits,
    })

    // Llamar a IA con system prompt separado
    const result = await this.aiService.complete(userPrompt, {
      systemPrompt,
      temperature: 0.3,
      maxTokens: 2000,
    })

    if (!result.success || !result.content) {
      return null
    }

    // Parsear respuesta
    try {
      const parsed = this.parseJsonResponse(result.content)

      // Acepta "items" (prompt nuevo) o "subtasks" (cache/legacy)
      const rawItems = Array.isArray(parsed.items)
        ? parsed.items
        : Array.isArray(parsed.subtasks)
          ? parsed.subtasks
          : []
      const subtasks: SuggestedSubtask[] = rawItems
        .map((s: Record<string, unknown>) => this.validateSubtask(s))
        .filter((s: SuggestedSubtask | null): s is SuggestedSubtask => s !== null)

      const decompositionResult: DecompositionResult = {
        parentFeatureId: featureId,
        parentFeatureName: feature.name,
        subtasks,
        reasoning: String(parsed.reasoning || ''),
        suggestedAt: new Date().toISOString(),
        confidence: Math.min(1, Math.max(0, (parsed.confidence as number) || 0.5)),
      }

      // Guardar en cache
      this.saveToCache(projectId, featureId, decompositionResult, result.provider)

      return decompositionResult
    } catch (error) {
      console.error('Error parsing decomposition response:', error, result.content)
      return null
    }
  }

  /**
   * Crea subtareas como features locales y opcionalmente en Monday
   */
  async createSubtasks(params: CreateSubtasksParams): Promise<CreateSubtasksResult> {
    const { projectId, parentFeatureId, subtasks, createInMonday = false, targetGroupId } = params

    const created: CreateSubtasksResult['created'] = []
    const failed: CreateSubtasksResult['failed'] = []

    // Obtener feature parent y proyecto
    const parentFeature = FeatureService.get(projectId, parentFeatureId)
    if (!parentFeature) {
      return {
        parentFeatureId,
        created: [],
        failed: subtasks.map((s) => ({ name: s.name, error: 'Parent feature no encontrada' })),
        totalCreated: 0,
        totalFailed: subtasks.length,
      }
    }

    const project = ProjectService.get(projectId)
    let mondayService: MondayService | null = null

    if (createInMonday && project?.mondayBoardId) {
      mondayService = new MondayService(project.mondayToken || undefined)
      if (!mondayService.hasToken()) {
        mondayService = null
      }
    }

    for (const subtask of subtasks) {
      try {
        // Crear feature local para la subtarea
        const childFeature = FeatureService.create(projectId, {
          name: subtask.name,
          description: subtask.description,
          keywords: [...parentFeature.keywords, subtask.name.toLowerCase().split(' ')[0]],
          nature: subtask.suggestedNature,
          parentFeatureId: parentFeatureId,
        })

        // Crear relación parent-child
        this.createRelationship(projectId, parentFeatureId, childFeature.id, 'subtask')

        // Actualizar parent_feature_id en la feature hija
        this.updateParentReference(projectId, childFeature.id, parentFeatureId)

        let mondayItemId: string | undefined

        // Crear en Monday si está habilitado
        if (mondayService && project?.mondayBoardId) {
          try {
            const columnValues: Record<string, unknown> = {}

            if (subtask.suggestedStatus) {
              columnValues.status = { label: subtask.suggestedStatus }
            }

            const mondayItem = await mondayService.createItem(
              project.mondayBoardId,
              subtask.name,
              Object.keys(columnValues).length > 0 ? columnValues : undefined,
              targetGroupId || subtask.suggestedGroup
            )

            mondayItemId = mondayItem.id

            // Vincular feature con item Monday
            FeatureService.update(projectId, childFeature.id, {
              mondayItemId: mondayItem.id,
              mondayItemName: subtask.name,
            })
          } catch (mondayError) {
            console.error('Error creating Monday item:', mondayError)
            // Continuar sin Monday
          }
        }

        created.push({
          localFeatureId: childFeature.id,
          mondayItemId,
          name: subtask.name,
        })
      } catch (error) {
        failed.push({
          name: subtask.name,
          error: error instanceof Error ? error.message : 'Error desconocido',
        })
      }
    }

    // Actualizar estado de descomposición del parent
    if (created.length > 0) {
      this.updateDecompositionStatus(projectId, parentFeatureId, 'completed')
    }

    return {
      parentFeatureId,
      created,
      failed,
      totalCreated: created.length,
      totalFailed: failed.length,
    }
  }

  /**
   * Obtiene las relaciones de una feature
   */
  getRelationships(projectId: string, featureId: string): GetRelationshipsResult {
    const db = databaseService.getDb()

    // Obtener relaciones donde es parent
    const asParentRows = db
      .prepare(
        `
      SELECT fr.*, pf.name as parent_name, cf.name as child_name
      FROM feature_relationships fr
      LEFT JOIN features pf ON fr.parent_feature_id = pf.id
      LEFT JOIN features cf ON fr.child_feature_id = cf.id
      WHERE fr.project_id = ? AND fr.parent_feature_id = ?
    `
      )
      .all(projectId, featureId) as Array<
      RelationshipRow & { parent_name: string; child_name: string }
    >

    // Obtener relaciones donde es child
    const asChildRows = db
      .prepare(
        `
      SELECT fr.*, pf.name as parent_name, cf.name as child_name
      FROM feature_relationships fr
      LEFT JOIN features pf ON fr.parent_feature_id = pf.id
      LEFT JOIN features cf ON fr.child_feature_id = cf.id
      WHERE fr.project_id = ? AND fr.child_feature_id = ?
    `
      )
      .all(projectId, featureId) as Array<
      RelationshipRow & { parent_name: string; child_name: string }
    >

    return {
      projectId,
      featureId,
      asParent: asParentRows.map((r) => ({
        id: r.id,
        projectId: r.project_id,
        parentFeatureId: r.parent_feature_id,
        childFeatureId: r.child_feature_id,
        parentFeatureName: r.parent_name,
        childFeatureName: r.child_name,
        relationshipType: r.relationship_type as FeatureRelationship['relationshipType'],
        createdAt: r.created_at,
      })),
      asChild: asChildRows.map((r) => ({
        id: r.id,
        projectId: r.project_id,
        parentFeatureId: r.parent_feature_id,
        childFeatureId: r.child_feature_id,
        parentFeatureName: r.parent_name,
        childFeatureName: r.child_name,
        relationshipType: r.relationship_type as FeatureRelationship['relationshipType'],
        createdAt: r.created_at,
      })),
    }
  }

  /**
   * Vincula una feature como child de otra
   */
  linkParent(params: LinkParentParams): RelationshipOperationResult {
    const { projectId, childFeatureId, parentFeatureId, relationshipType = 'subtask' } = params

    // Verificar que ambas features existen
    const parent = FeatureService.get(projectId, parentFeatureId)
    const child = FeatureService.get(projectId, childFeatureId)

    if (!parent) {
      return { success: false, error: 'Feature padre no encontrada' }
    }
    if (!child) {
      return { success: false, error: 'Feature hija no encontrada' }
    }

    // Verificar que no exista ya la relación
    const existing = this.getRelationship(projectId, parentFeatureId, childFeatureId)
    if (existing) {
      return { success: false, error: 'Relación ya existe' }
    }

    // Verificar ciclos (child no puede ser ancestor de parent)
    if (this.wouldCreateCycle(projectId, parentFeatureId, childFeatureId)) {
      return { success: false, error: 'La relación crearía un ciclo' }
    }

    try {
      const relationshipId = this.createRelationship(
        projectId,
        parentFeatureId,
        childFeatureId,
        relationshipType
      )
      this.updateParentReference(projectId, childFeatureId, parentFeatureId)

      return { success: true, relationshipId }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error desconocido',
      }
    }
  }

  /**
   * Desvincula una feature de su parent
   */
  unlinkParent(projectId: string, childFeatureId: string): RelationshipOperationResult {
    const db = databaseService.getDb()

    try {
      // Eliminar relación donde es child
      db.prepare(
        `
        DELETE FROM feature_relationships
        WHERE project_id = ? AND child_feature_id = ?
      `
      ).run(projectId, childFeatureId)

      // Limpiar referencia en feature
      db.prepare(
        `
        UPDATE features
        SET parent_feature_id = NULL
        WHERE id = ? AND project_id = ?
      `
      ).run(childFeatureId, projectId)

      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error desconocido',
      }
    }
  }

  /**
   * Obtiene features hijas de un parent
   */
  getChildFeatures(projectId: string, parentFeatureId: string): LocalFeature[] {
    const relationships = this.getRelationships(projectId, parentFeatureId)
    const childIds = relationships.asParent.map((r) => r.childFeatureId)

    return childIds
      .map((id) => FeatureService.get(projectId, id))
      .filter((f): f is LocalFeature => f !== null)
  }

  /**
   * Obtiene la feature parent de una feature
   */
  getParentFeature(projectId: string, childFeatureId: string): LocalFeature | null {
    const relationships = this.getRelationships(projectId, childFeatureId)

    if (relationships.asChild.length === 0) {
      return null
    }

    const parentId = relationships.asChild[0].parentFeatureId
    return FeatureService.get(projectId, parentId)
  }

  /**
   * Obtiene descomposición del cache
   */
  getFromCache(projectId: string, featureId: string): DecompositionResult | null {
    const db = databaseService.getDb()

    const row = db
      .prepare(
        `
      SELECT result FROM ai_analysis_cache
      WHERE project_id = ? AND commit_hash = ? AND analysis_type = 'decomposition-v3'
      AND (expires_at IS NULL OR expires_at > datetime('now'))
    `
      )
      .get(projectId, featureId) as { result: string } | undefined

    if (!row) return null

    try {
      return JSON.parse(row.result) as DecompositionResult
    } catch {
      return null
    }
  }

  // Métodos privados

  private createRelationship(
    projectId: string,
    parentFeatureId: string,
    childFeatureId: string,
    relationshipType: string
  ): string {
    const db = databaseService.getDb()
    const id = generateRelationshipId()
    const now = new Date().toISOString()

    db.prepare(
      `
      INSERT INTO feature_relationships
      (id, project_id, parent_feature_id, child_feature_id, relationship_type, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `
    ).run(id, projectId, parentFeatureId, childFeatureId, relationshipType, now)

    return id
  }

  private getRelationship(
    projectId: string,
    parentFeatureId: string,
    childFeatureId: string
  ): RelationshipRow | null {
    const db = databaseService.getDb()

    return (
      (db
        .prepare(
          `
      SELECT * FROM feature_relationships
      WHERE project_id = ? AND parent_feature_id = ? AND child_feature_id = ?
    `
        )
        .get(projectId, parentFeatureId, childFeatureId) as RelationshipRow | undefined) || null
    )
  }

  private wouldCreateCycle(
    projectId: string,
    parentFeatureId: string,
    childFeatureId: string
  ): boolean {
    // Verificar si childFeatureId es ancestor de parentFeatureId
    const visited = new Set<string>()
    const queue = [parentFeatureId]

    while (queue.length > 0) {
      const current = queue.shift()!

      if (visited.has(current)) continue
      visited.add(current)

      const relationships = this.getRelationships(projectId, current)

      for (const rel of relationships.asChild) {
        if (rel.parentFeatureId === childFeatureId) {
          return true // Encontramos un ciclo
        }
        queue.push(rel.parentFeatureId)
      }
    }

    return false
  }

  private updateParentReference(
    projectId: string,
    childFeatureId: string,
    parentFeatureId: string
  ): void {
    const db = databaseService.getDb()

    db.prepare(
      `
      UPDATE features
      SET parent_feature_id = ?
      WHERE id = ? AND project_id = ?
    `
    ).run(parentFeatureId, childFeatureId, projectId)
  }

  private updateDecompositionStatus(
    projectId: string,
    featureId: string,
    status: 'none' | 'pending' | 'completed'
  ): void {
    const db = databaseService.getDb()

    db.prepare(
      `
      UPDATE features
      SET decomposition_status = ?
      WHERE id = ? AND project_id = ?
    `
    ).run(status, featureId, projectId)
  }

  private saveToCache(
    projectId: string,
    featureId: string,
    result: DecompositionResult,
    modelUsed?: string
  ): void {
    const db = databaseService.getDb()
    const id = `cache-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
    const now = new Date()
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000) // 24 horas

    db.prepare(
      `
      INSERT OR REPLACE INTO ai_analysis_cache
      (id, project_id, commit_hash, analysis_type, result, model_used, created_at, expires_at)
      VALUES (?, ?, ?, 'decomposition-v3', ?, ?, ?, ?)
    `
    ).run(
      id,
      projectId,
      featureId,
      JSON.stringify(result),
      modelUsed || null,
      now.toISOString(),
      expiresAt.toISOString()
    )
  }

  private createResultFromExisting(
    parent: LocalFeature,
    children: LocalFeature[]
  ): DecompositionResult {
    return {
      parentFeatureId: parent.id,
      parentFeatureName: parent.name,
      subtasks: children.map((c) => ({
        name: c.name,
        description: c.description,
        estimatedEffort: 'medium' as const,
        suggestedStatus: c.status === 'completed' ? 'Completado' : 'Pendiente',
        dependencies: [],
        mondayItemId: c.mondayItemId,
      })),
      reasoning: 'Descomposición existente recuperada de la base de datos.',
      suggestedAt: parent.updatedAt,
      appliedAt: parent.updatedAt,
      confidence: 1,
    }
  }

  private parseJsonResponse(content: string): Record<string, unknown> {
    let cleaned = content.trim()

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

  private validateSubtask(item: Record<string, unknown>): SuggestedSubtask | null {
    if (!item.name || typeof item.name !== 'string') {
      return null
    }

    const validEfforts = ['small', 'medium', 'large']
    const effort = validEfforts.includes(String(item.estimatedEffort))
      ? (item.estimatedEffort as SuggestedSubtask['estimatedEffort'])
      : 'medium'

    // Validar naturaleza sugerida (opcional)
    const suggestedNature =
      item.suggestedNature &&
      typeof item.suggestedNature === 'string' &&
      isValidNature(item.suggestedNature)
        ? (item.suggestedNature as NodeNature)
        : undefined

    return {
      name: String(item.name),
      description: String(item.description || ''),
      estimatedEffort: effort,
      suggestedStatus: String(item.suggestedStatus || 'Pendiente'),
      suggestedGroup: item.suggestedGroup ? String(item.suggestedGroup) : undefined,
      dependencies: Array.isArray(item.dependencies) ? item.dependencies.map((d) => String(d)) : [],
      suggestedNature,
    }
  }
}

// Export singleton getter
export const getFeatureDecompositionService = () => FeatureDecompositionService.getInstance()
