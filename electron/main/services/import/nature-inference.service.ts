/**
 * NatureInferenceService - Infiere naturaleza de elementos durante importación
 *
 * Dos estrategias:
 * 1. Heurísticas locales (instantáneo): patrones de nombre + descripción
 * 2. IA por lotes (si disponible): refina elementos sin naturaleza o con baja confianza
 */

import type { NodeNature } from '../../../../shared/constants/nature.constants'
import { isValidNature } from '../../../../shared/constants/nature.constants'
import type { ParsedFeature } from '../../../../shared/types'
import { getAIService } from '../ai/ai.service'
import { CsvAnalyzerService } from '../ai/csv-analyzer.service'

// --- Patrones heurísticos ---

const VERB_INFINITIVES_ES = [
  'crear',
  'validar',
  'calcular',
  'enviar',
  'procesar',
  'generar',
  'eliminar',
  'actualizar',
  'registrar',
  'notificar',
  'autenticar',
  'verificar',
  'exportar',
  'importar',
  'sincronizar',
  'aprobar',
  'rechazar',
  'configurar',
  'asignar',
  'ejecutar',
  'cancelar',
  'filtrar',
  'buscar',
  'ordenar',
  'paginar',
  'descargar',
  'subir',
  'guardar',
  'editar',
  'borrar',
  'copiar',
  'mover',
  'publicar',
  'archivar',
  'restaurar',
  'bloquear',
  'desbloquear',
  'compartir',
]

const VERB_INFINITIVES_EN = [
  'create',
  'validate',
  'calculate',
  'send',
  'process',
  'generate',
  'delete',
  'update',
  'register',
  'notify',
  'authenticate',
  'verify',
  'export',
  'import',
  'sync',
  'approve',
  'reject',
  'configure',
  'assign',
  'execute',
  'cancel',
  'filter',
  'search',
  'sort',
  'paginate',
  'download',
  'upload',
  'save',
  'edit',
  'remove',
  'copy',
  'move',
  'publish',
  'archive',
  'restore',
  'lock',
  'unlock',
  'share',
  'submit',
  'fetch',
  'parse',
  'render',
]

const NATURE_KEYWORDS: Record<NodeNature, string[]> = {
  pantalla: [
    'pantalla',
    'vista',
    'pagina',
    'página',
    'screen',
    'view',
    'page',
    'dashboard',
    'panel',
    'formulario',
    'form',
    'modal',
    'dialog',
    'dialogo',
    'diálogo',
    'landing',
    'homepage',
    'login',
    'signup',
    'registro',
    'perfil',
    'profile',
    'settings',
    'ajustes',
    'detalle',
    'detail',
    'lista',
    'list',
    'tabla',
    'table',
    'grid',
  ],
  componente: [
    'componente',
    'component',
    'widget',
    'boton',
    'botón',
    'button',
    'input',
    'selector',
    'dropdown',
    'menu',
    'menú',
    'toolbar',
    'sidebar',
    'header',
    'footer',
    'navbar',
    'breadcrumb',
    'tab',
    'card',
    'tarjeta',
    'badge',
    'tooltip',
    'avatar',
    'icon',
    'icono',
    'spinner',
    'loader',
    'progress',
    'slider',
  ],
  accion: [], // Se detecta por verbos, no por keywords
  flujo: [
    'flujo',
    'proceso',
    'workflow',
    'pipeline',
    'secuencia',
    'sequence',
    'onboarding',
    'checkout',
    'wizard',
    'asistente',
    'paso a paso',
    'step by step',
    'procedimiento',
    'procedure',
    'ciclo',
    'cycle',
  ],
  estado: [
    'estado',
    'status',
    'condicion',
    'condición',
    'condition',
    'transicion',
    'transición',
    'transition',
    'activo',
    'active',
    'inactivo',
    'inactive',
    'pendiente',
    'pending',
    'bloqueado',
    'blocked',
    'completado',
    'completed',
    'machine',
    'maquina',
  ],
  regla: [
    'regla',
    'rule',
    'validacion',
    'validación',
    'validation',
    'restriccion',
    'restricción',
    'constraint',
    'politica',
    'política',
    'policy',
    'permiso',
    'permission',
    'rol',
    'role',
    'criterio',
    'criteria',
    'requisito',
    'requirement',
    'limite',
    'límite',
    'limit',
  ],
}

// Prompt para inferencia IA por lotes
const NATURE_BATCH_PROMPT = `Clasifica cada elemento en UNA de estas naturalezas de software:
- pantalla: Interfaz visual completa (página, formulario, modal, dashboard)
- componente: Elemento UI reutilizable (botón, tabla, card, sidebar)
- accion: Operación ejecutable (crear usuario, enviar email, validar datos)
- flujo: Secuencia de pasos (proceso de registro, checkout, onboarding)
- estado: Condición de una entidad (activo, pendiente, bloqueado)
- regla: Lógica de negocio o restricción (validación email, política contraseña)

Elementos:
{elements}

Responde SOLO con JSON válido:
{ "results": [{ "index": 0, "nature": "pantalla" }, { "index": 1, "nature": "accion" }] }`

const AI_BATCH_SIZE = 15

export interface NatureInferenceResult {
  features: ParsedFeature[]
  stats: {
    total: number
    alreadySet: number
    heuristicInferred: number
    aiInferred: number
    unchanged: number
  }
}

export interface NatureInferenceProgress {
  phase: 'heuristic' | 'ai-batch' | 'complete'
  current: number
  total: number
}

interface HeuristicResult {
  nature: NodeNature
  confidence: number
  reason: string
}

export class NatureInferenceService {
  /**
   * Infiere naturaleza para features que no la tienen.
   * Estrategia: heurísticas locales primero, IA como refinamiento.
   */
  static async inferNatures(
    features: ParsedFeature[],
    onProgress?: (progress: NatureInferenceProgress) => void,
    skipAI?: boolean
  ): Promise<NatureInferenceResult> {
    const result = features.map((f) => ({ ...f }))
    const stats = {
      total: features.length,
      alreadySet: 0,
      heuristicInferred: 0,
      aiInferred: 0,
      unchanged: 0,
    }

    // Fase 1: Heurísticas locales
    onProgress?.({ phase: 'heuristic', current: 0, total: features.length })
    const needsAI: number[] = []

    for (let i = 0; i < result.length; i++) {
      if (result[i].nature) {
        stats.alreadySet++
        continue
      }

      const heuristic = this.inferByHeuristic(result[i].name, result[i].description)
      if (heuristic && heuristic.confidence >= 0.6) {
        result[i].nature = heuristic.nature
        stats.heuristicInferred++
      } else {
        needsAI.push(i)
      }
    }
    onProgress?.({ phase: 'heuristic', current: features.length, total: features.length })

    // Fase 2: IA por lotes (solo si hay elementos sin inferir y la IA está disponible)
    if (needsAI.length > 0) {
      const aiService = getAIService()
      const aiAvailable = skipAI ? false : await aiService.isAvailable()

      if (aiAvailable) {
        onProgress?.({ phase: 'ai-batch', current: 0, total: needsAI.length })

        const batches: number[][] = []
        for (let i = 0; i < needsAI.length; i += AI_BATCH_SIZE) {
          batches.push(needsAI.slice(i, i + AI_BATCH_SIZE))
        }

        let processed = 0
        for (const batch of batches) {
          try {
            const items = batch.map((idx) => ({
              index: idx,
              name: result[idx].name,
              description: result[idx].description || '',
            }))

            const aiResults = await this.inferByAIBatch(items)

            for (const [idx, nature] of aiResults) {
              if (!result[idx].nature) {
                result[idx].nature = nature
                stats.aiInferred++
              }
            }
          } catch (err) {
            console.error(
              '[NatureInference] Error en batch IA:',
              err instanceof Error ? err.message : err
            )
          }

          processed += batch.length
          onProgress?.({ phase: 'ai-batch', current: processed, total: needsAI.length })
        }
      }
    }

    // Contar los que quedaron sin naturaleza
    stats.unchanged = result.filter((f) => !f.nature).length

    onProgress?.({ phase: 'complete', current: features.length, total: features.length })

    return { features: result, stats }
  }

  /**
   * Infiere naturaleza de un elemento por patrones heurísticos de nombre y descripción.
   */
  static inferByHeuristic(name: string, description?: string): HeuristicResult | null {
    const nameLower = name.toLowerCase().trim()
    const words = nameLower.split(/[\s_\-/]+/).filter((w) => w.length > 0)
    const firstWord = words[0] || ''

    // 1. Verbos infinitivos al inicio -> acción
    if (VERB_INFINITIVES_ES.includes(firstWord) || VERB_INFINITIVES_EN.includes(firstWord)) {
      return { nature: 'accion', confidence: 0.85, reason: `Verbo "${firstWord}" al inicio` }
    }

    // 2. Keywords en nombre (prioridad: pantalla > flujo > estado > regla > componente)
    const _searchText = nameLower + (description ? ' ' + description.toLowerCase() : '')

    // Orden de prioridad para keywords
    const priorityOrder: NodeNature[] = ['pantalla', 'flujo', 'estado', 'regla', 'componente']

    for (const nature of priorityOrder) {
      const keywords = NATURE_KEYWORDS[nature]
      if (keywords.length === 0) continue

      // Buscar en nombre primero (mayor confianza)
      for (const kw of keywords) {
        if (words.includes(kw) || nameLower.includes(kw)) {
          return { nature, confidence: 0.75, reason: `Keyword "${kw}" en nombre` }
        }
      }

      // Buscar en descripción (menor confianza)
      if (description) {
        const descWords = description.toLowerCase().split(/[\s_\-/]+/)
        for (const kw of keywords) {
          if (descWords.includes(kw)) {
            return { nature, confidence: 0.6, reason: `Keyword "${kw}" en descripción` }
          }
        }
      }
    }

    return null
  }

  /**
   * Inferencia IA por lotes: envía un batch de elementos al LLM.
   */
  private static async inferByAIBatch(
    items: Array<{ index: number; name: string; description: string }>
  ): Promise<Map<number, NodeNature>> {
    const results = new Map<number, NodeNature>()
    const aiService = getAIService()

    const elementsText = items
      .map(
        (it, i) =>
          `${i}. "${it.name}"${it.description ? ` — ${it.description.substring(0, 80)}` : ''}`
      )
      .join('\n')

    const prompt = NATURE_BATCH_PROMPT.replace('{elements}', elementsText)

    const aiResult = await aiService.complete(prompt, {
      temperature: 0.1,
      maxTokens: 2000,
      timeout: 60_000,
    })

    if (!aiResult.success || !aiResult.content) return results

    try {
      const parsed = CsvAnalyzerService.extractJSON(aiResult.content)
      if (parsed.results && Array.isArray(parsed.results)) {
        for (const r of parsed.results) {
          const itemIndex = typeof r.index === 'number' ? r.index : parseInt(r.index, 10)
          if (isNaN(itemIndex) || itemIndex < 0 || itemIndex >= items.length) continue

          const nature = r.nature?.toLowerCase().trim()
          if (nature && isValidNature(nature)) {
            results.set(items[itemIndex].index, nature as NodeNature)
          }
        }
      }
    } catch (err) {
      console.error(
        '[NatureInference] Error parseando respuesta IA:',
        err instanceof Error ? err.message : err
      )
    }

    return results
  }
}
