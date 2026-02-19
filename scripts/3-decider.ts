#!/usr/bin/env tsx

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'

// ============================================================================
// TYPES
// ============================================================================

interface FeatureAffected {
  feature_id: string
  feature_name: string
  status: 'not_started' | 'in_progress' | 'completed' | 'blocked'
  progress_delta: number
  evidence: {
    commits: number
    files_changed: number
    key_commits: string[]
  }
  tasks?: {
    task_id: string
    estimated_completion: number
    last_activity?: string
  }[]
}

interface UnmatchedChange {
  commit: string
  reason: string
  suggestion?: string
}

interface AnalysisInput {
  repo: string
  analysis_date: string
  features_affected: FeatureAffected[]
  unmatched_changes: UnmatchedChange[]
}

interface SyncRules {
  rules: {
    min_impact_score: number
    min_features_affected: number
    min_progress_delta: number
    min_commits: number
    force_sync_on_keywords: string[]
  }
  confidence_thresholds: {
    high: number
    medium: number
    low: number
  }
  auto_apply: {
    enabled: boolean
    only_high_confidence: boolean
    require_manual_review_for: string[]
  }
}

interface SyncAction {
  type: 'update_task' | 'create_update' | 'change_status' | 'create_item'
  target: string
  field?: string
  value?: string | number
  message?: string
  confidence: number
}

interface ManualReviewItem {
  item: string
  suggestion: string
}

interface SyncPlanOutput {
  should_sync: boolean
  reason: string
  actions: SyncAction[]
  manual_review: ManualReviewItem[]
  generated_at: string
}

// ============================================================================
// DECIDER CLASS
// ============================================================================

class Decider {
  private analysis: AnalysisInput
  private rules: SyncRules
  private outputDir: string

  constructor(analysisPath: string) {
    // Cargar análisis
    if (!existsSync(analysisPath)) {
      throw new Error(`Análisis no encontrado: ${analysisPath}`)
    }
    this.analysis = JSON.parse(readFileSync(analysisPath, 'utf-8'))

    // Cargar reglas
    const rulesPath = join(process.cwd(), 'config', 'sync-rules.json')
    if (!existsSync(rulesPath)) {
      throw new Error(`Reglas no encontradas: ${rulesPath}`)
    }
    this.rules = JSON.parse(readFileSync(rulesPath, 'utf-8'))

    // Output dir es el mismo donde está el análisis
    this.outputDir = dirname(analysisPath)
  }

  /**
   * Verifica si algún feature contiene keywords que fuerzan sync
   */
  private hasForceSyncKeywords(): boolean {
    const keywords = this.rules.rules.force_sync_on_keywords

    for (const feature of this.analysis.features_affected) {
      for (const commit of feature.evidence.key_commits) {
        // No tenemos acceso al mensaje aquí, pero podríamos extenderlo
        // Por ahora, solo verificamos si el feature_name contiene keywords
        for (const keyword of keywords) {
          if (feature.feature_name.toLowerCase().includes(keyword)) {
            return true
          }
        }
      }
    }
    return false
  }

  /**
   * Calcula el total de commits en el análisis
   */
  private getTotalCommits(): number {
    return this.analysis.features_affected.reduce((sum, f) => sum + f.evidence.commits, 0)
  }

  /**
   * Calcula el progress delta máximo
   */
  private getMaxProgressDelta(): number {
    if (this.analysis.features_affected.length === 0) return 0
    return Math.max(...this.analysis.features_affected.map((f) => f.progress_delta))
  }

  /**
   * Decide si se debe sincronizar basado en las reglas
   */
  private shouldSync(): { sync: boolean; reason: string } {
    const { rules } = this.rules
    const featuresCount = this.analysis.features_affected.length
    const totalCommits = this.getTotalCommits()
    const maxProgressDelta = this.getMaxProgressDelta()

    // Si no hay features afectadas, no sincronizar
    if (featuresCount === 0) {
      return {
        sync: false,
        reason: 'No hay features afectadas por los cambios',
      }
    }

    // Verificar keywords que fuerzan sync
    if (this.hasForceSyncKeywords()) {
      return {
        sync: true,
        reason: 'Keyword de sincronización forzada detectado (release/milestone/deploy/launch)',
      }
    }

    // Verificar reglas mínimas
    const failedRules: string[] = []

    if (featuresCount < rules.min_features_affected) {
      failedRules.push(`features afectadas (${featuresCount} < ${rules.min_features_affected})`)
    }

    if (totalCommits < rules.min_commits) {
      failedRules.push(`commits totales (${totalCommits} < ${rules.min_commits})`)
    }

    if (maxProgressDelta < rules.min_progress_delta) {
      failedRules.push(
        `progress delta máximo (${(maxProgressDelta * 100).toFixed(0)}% < ${(rules.min_progress_delta * 100).toFixed(0)}%)`
      )
    }

    if (failedRules.length > 0) {
      return {
        sync: false,
        reason: `No cumple reglas mínimas: ${failedRules.join(', ')}`,
      }
    }

    // Generar razón de sincronización
    const affectedNames = this.analysis.features_affected
      .slice(0, 3)
      .map((f) => f.feature_name)
      .join(', ')

    return {
      sync: true,
      reason: `${featuresCount} feature(s) afectada(s): ${affectedNames}. ${totalCommits} commits con progreso significativo.`,
    }
  }

  /**
   * Genera acciones de sincronización para una feature
   */
  private generateActionsForFeature(feature: FeatureAffected): SyncAction[] {
    const actions: SyncAction[] = []
    const { confidence_thresholds } = this.rules

    // Calcular confianza base por la evidencia
    const baseConfidence = this.calculateConfidence(feature)

    // 1. Actualizar progreso de tasks asociadas
    if (feature.tasks && feature.tasks.length > 0) {
      for (const task of feature.tasks) {
        // Acción: actualizar progreso estimado
        actions.push({
          type: 'update_task',
          target: `monday:${task.task_id}`,
          field: 'progress',
          value: Math.round(task.estimated_completion * 100),
          confidence: baseConfidence,
        })

        // Acción: actualizar última actividad
        if (task.last_activity) {
          actions.push({
            type: 'update_task',
            target: `monday:${task.task_id}`,
            field: 'last_activity',
            value: task.last_activity,
            confidence: baseConfidence,
          })
        }
      }
    }

    // 2. Crear update con resumen de cambios si hay commits significativos
    if (feature.evidence.commits >= 2) {
      const message = this.generateUpdateMessage(feature)
      actions.push({
        type: 'create_update',
        target: `monday:feature:${feature.feature_id}`,
        message,
        confidence: baseConfidence,
      })
    }

    // 3. Cambiar status si el progreso es muy alto
    if (feature.progress_delta >= 0.5 && feature.status !== 'completed') {
      actions.push({
        type: 'change_status',
        target: `monday:feature:${feature.feature_id}`,
        field: 'status',
        value: 'in_progress',
        confidence: baseConfidence * 0.9, // Reducir confianza para cambios de status
      })
    }

    // 4. Si el progreso sugiere completado
    if (feature.progress_delta >= 0.9) {
      actions.push({
        type: 'change_status',
        target: `monday:feature:${feature.feature_id}`,
        field: 'status',
        value: 'completed',
        confidence: baseConfidence * 0.7, // Baja confianza para auto-completar
      })
    }

    return actions
  }

  /**
   * Calcula la confianza de las acciones basándose en la evidencia
   */
  private calculateConfidence(feature: FeatureAffected): number {
    // Factores que aumentan confianza:
    // - Más commits = más evidencia
    // - Más archivos = cambios más sustanciales
    // - Progress delta alto = cambio significativo

    const commitScore = Math.min(feature.evidence.commits / 5, 1) // Max at 5 commits
    const filesScore = Math.min(feature.evidence.files_changed / 10, 1) // Max at 10 files
    const progressScore = feature.progress_delta

    // Promedio ponderado
    const confidence = commitScore * 0.4 + filesScore * 0.3 + progressScore * 0.3

    // Normalizar entre 0.5 y 0.95
    return Math.max(0.5, Math.min(0.95, confidence + 0.4))
  }

  /**
   * Genera un mensaje de update para Monday
   */
  private generateUpdateMessage(feature: FeatureAffected): string {
    const { commits, files_changed, key_commits } = feature.evidence
    const progressPercent = Math.round(feature.progress_delta * 100)

    let message = `📊 **Actualización automática de progreso**\n\n`
    message += `- **Commits**: ${commits}\n`
    message += `- **Archivos modificados**: ${files_changed}\n`
    message += `- **Progreso estimado**: +${progressPercent}%\n`

    if (key_commits.length > 0) {
      message += `\n**Commits clave**:\n`
      for (const commit of key_commits.slice(0, 3)) {
        message += `- \`${commit}\`\n`
      }
    }

    message += `\n_Generado por sync-tools_`

    return message
  }

  /**
   * Genera items que requieren revisión manual
   */
  private generateManualReviewItems(): ManualReviewItem[] {
    const items: ManualReviewItem[] = []
    const { require_manual_review_for } = this.rules.auto_apply

    // Unmatched changes siempre requieren revisión
    for (const unmatched of this.analysis.unmatched_changes) {
      items.push({
        item: `Commit sin mapear: ${unmatched.commit}`,
        suggestion: unmatched.suggestion || 'Considerar mapear a feature existente',
      })
    }

    // Features sin monday_item_id podrían necesitar creación
    for (const feature of this.analysis.features_affected) {
      // Si hay progreso significativo pero no hay tasks asociadas
      if ((!feature.tasks || feature.tasks.length === 0) && feature.progress_delta > 0.2) {
        items.push({
          item: `Feature '${feature.feature_name}' sin tareas asociadas`,
          suggestion: 'Considerar crear item en Monday o asociar tasks existentes',
        })
      }
    }

    return items
  }

  /**
   * Ejecuta la decisión
   */
  public decide(): SyncPlanOutput {
    console.log(`🤔 Analizando decisión para: ${this.analysis.repo}`)

    // 1. Decidir si sincronizar
    const { sync, reason } = this.shouldSync()

    if (!sync) {
      console.log(`⏸️  No se sincronizará: ${reason}`)
      return {
        should_sync: false,
        reason,
        actions: [],
        manual_review: this.generateManualReviewItems(),
        generated_at: new Date().toISOString(),
      }
    }

    console.log(`✅ Se procederá con sincronización: ${reason}`)

    // 2. Generar acciones para cada feature
    const allActions: SyncAction[] = []

    for (const feature of this.analysis.features_affected) {
      const featureActions = this.generateActionsForFeature(feature)
      allActions.push(...featureActions)

      console.log(`   📁 ${feature.feature_name}: ${featureActions.length} acciones`)
    }

    // 3. Filtrar acciones por confianza si auto_apply solo permite high
    const { confidence_thresholds, auto_apply } = this.rules
    let actions = allActions

    if (auto_apply.only_high_confidence) {
      actions = allActions.filter((a) => a.confidence >= confidence_thresholds.high)
      console.log(`   🎯 ${actions.length}/${allActions.length} acciones con alta confianza`)
    }

    // 4. Mover a manual_review las acciones que lo requieren
    const manualReview = this.generateManualReviewItems()

    for (const action of allActions) {
      if (auto_apply.require_manual_review_for.includes(action.type)) {
        if (action.confidence < confidence_thresholds.high) {
          manualReview.push({
            item: `${action.type} en ${action.target}`,
            suggestion: `Confianza: ${Math.round(action.confidence * 100)}%. Requiere revisión manual.`,
          })
        }
      }
    }

    const output: SyncPlanOutput = {
      should_sync: true,
      reason,
      actions,
      manual_review: manualReview,
      generated_at: new Date().toISOString(),
    }

    // 5. Guardar output
    this.saveOutput(output)

    // 6. Logging final
    console.log(`\n📋 Plan de sincronización generado:`)
    console.log(`   ✅ Acciones automáticas: ${actions.length}`)
    console.log(`   👁️  Revisión manual: ${manualReview.length}`)

    return output
  }

  /**
   * Guarda el output en el directorio de sync-state
   */
  private saveOutput(output: SyncPlanOutput): void {
    if (!existsSync(this.outputDir)) {
      mkdirSync(this.outputDir, { recursive: true })
    }

    const outputPath = join(this.outputDir, 'sync-plan.json')
    writeFileSync(outputPath, JSON.stringify(output, null, 2))
    console.log(`\n📝 Output guardado en: ${outputPath}`)
  }
}

// ============================================================================
// CLI
// ============================================================================

async function main() {
  const args = process.argv.slice(2)

  if (args.length < 1) {
    console.error('Uso: decider.ts <analysis.json>')
    console.error('')
    console.error('Ejemplo:')
    console.error('  npm run decider -- .sync-state/kartera-sistema/analysis.json')
    process.exit(1)
  }

  const [analysisPath] = args

  try {
    const decider = new Decider(analysisPath)
    decider.decide()
  } catch (error) {
    console.error('❌ Error:', error instanceof Error ? error.message : error)
    process.exit(1)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error)
}

export { Decider }
