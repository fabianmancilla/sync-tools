import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'fs'
import { join } from 'path'
import { BrowserWindow } from 'electron'
import { ProjectService } from './project.service'
import { hitlService } from './hitl.service'
import { MondayService } from './monday.service'
import { notificationService } from './notification.service'
import { FeatureService } from './feature.service'
import type {
  PipelineState,
  PipelineStage,
  DetectorOutput,
  AnalysisOutput,
  SyncPlanOutput,
  SyncReport,
  SyncAction,
  ActionResult,
} from '../../../shared/types'

// Dynamic imports for scripts (ESM compatibility)
let Detector: typeof import('../../../scripts/1-detector').Detector
let Interpreter: typeof import('../../../scripts/2-interpreter').Interpreter
let Decider: typeof import('../../../scripts/3-decider').Decider
let Synchronizer: typeof import('../../../scripts/4-synchronizer').Synchronizer

async function loadScripts() {
  if (!Detector) {
    const detectorModule = await import('../../../scripts/1-detector')
    Detector = detectorModule.Detector
  }
  if (!Interpreter) {
    const interpreterModule = await import('../../../scripts/2-interpreter')
    Interpreter = interpreterModule.Interpreter
  }
  if (!Decider) {
    const deciderModule = await import('../../../scripts/3-decider')
    Decider = deciderModule.Decider
  }
  if (!Synchronizer) {
    const synchronizerModule = await import('../../../scripts/4-synchronizer')
    Synchronizer = synchronizerModule.Synchronizer
  }
}

interface PipelineRunOptions {
  projectId: string
  dryRun: boolean
  stopAfterStage?: PipelineStage
}

interface PipelineStageResult {
  stage: PipelineStage
  success: boolean
  data?: DetectorOutput | AnalysisOutput | SyncPlanOutput | SyncReport
  error?: string
}

// Global state for tracking pipeline runs
const pipelineStates: Map<string, PipelineState> = new Map()
let activePipeline: { projectId: string; abortController: AbortController } | null = null

function getStateDir(projectId: string, _repoPath: string): string {
  const projectName = projectId.replace(/[^a-zA-Z0-9-_]/g, '_')
  return join(process.cwd(), '.sync-state', projectName)
}

function ensureStateDir(stateDir: string): void {
  if (!existsSync(stateDir)) {
    mkdirSync(stateDir, { recursive: true })
  }
}

function notifyRenderer(state: PipelineState) {
  const windows = BrowserWindow.getAllWindows()
  for (const win of windows) {
    win.webContents.send('pipeline:state-changed', state)
  }
}

export class PipelineService {
  /**
   * Get current pipeline state for a project
   */
  static getState(projectId: string): PipelineState {
    return (
      pipelineStates.get(projectId) || {
        stage: 'idle',
        progress: 0,
      }
    )
  }

  /**
   * Update pipeline state and notify renderer
   */
  private static setState(projectId: string, state: Partial<PipelineState>) {
    const current = this.getState(projectId)
    const newState = { ...current, ...state, currentRepo: projectId }
    pipelineStates.set(projectId, newState)
    notifyRenderer(newState)
  }

  /**
   * Obtiene el path del repositorio a usar para el pipeline.
   * Prioriza syncRepos con localClonePath sobre repoPath manual.
   */
  private static getEffectiveRepoPath(project: {
    repoPath: string
    syncRepos?: Array<{ enabled: boolean; localClonePath?: string }>
  }): { path: string; source: 'syncRepo' | 'manual' } | null {
    // Buscar primer syncRepo habilitado con localClonePath
    const syncRepo = project.syncRepos?.find(
      (r) => r.enabled && r.localClonePath && existsSync(r.localClonePath)
    )

    if (syncRepo?.localClonePath) {
      return { path: syncRepo.localClonePath, source: 'syncRepo' }
    }

    // Fallback a repoPath manual
    if (project.repoPath && existsSync(project.repoPath)) {
      return { path: project.repoPath, source: 'manual' }
    }

    return null
  }

  /**
   * Run the full pipeline for a project
   */
  static async run(options: PipelineRunOptions): Promise<SyncReport> {
    const { projectId, dryRun, stopAfterStage } = options

    // Check if another pipeline is running
    if (activePipeline) {
      throw new Error(`Pipeline already running for project: ${activePipeline.projectId}`)
    }

    // Get project
    const project = ProjectService.get(projectId)
    if (!project) {
      throw new Error(`Project not found: ${projectId}`)
    }

    // Get effective repo path (syncRepo clone or manual repoPath)
    const repoInfo = this.getEffectiveRepoPath(project)
    if (!repoInfo) {
      const hasConfiguredRepos = project.syncRepos?.some((r) => r.enabled)
      if (hasConfiguredRepos) {
        throw new Error(
          'Los repositorios configurados no están sincronizados. Haz clic en "Sync" para clonarlos primero.'
        )
      }
      throw new Error(
        `Repositorio no encontrado: ${project.repoPath || 'No configurado'}. Configura un repositorio local o agrega repos de GitHub.`
      )
    }

    const effectiveRepoPath = repoInfo.path

    // Load scripts
    await loadScripts()

    // Setup abort controller
    const abortController = new AbortController()
    activePipeline = { projectId, abortController }

    // Setup state directory
    const stateDir = getStateDir(projectId, effectiveRepoPath)
    ensureStateDir(stateDir)

    const checkpointFile = join(stateDir, 'checkpoint.json')

    try {
      // Stage 1: Detecting
      this.setState(projectId, { stage: 'detecting', progress: 0 })

      const detector = new Detector(effectiveRepoPath, checkpointFile)
      const changeset = await detector.detect()

      if (!changeset.has_changes) {
        this.setState(projectId, {
          stage: 'done',
          progress: 100,
          lastRun: new Date().toISOString(),
        })

        return this.createEmptyReport(project.name, dryRun, 'No changes detected')
      }

      if (stopAfterStage === 'detecting') {
        this.setState(projectId, { stage: 'done', progress: 100 })
        return this.createEmptyReport(project.name, dryRun, 'Stopped after detection')
      }

      // Stage 2: Interpreting
      this.setState(projectId, { stage: 'interpreting', progress: 25 })

      // Create feature map file for interpreter
      const featureMapPath = join(stateDir, 'feature-map.json')
      writeFileSync(featureMapPath, JSON.stringify({ features: project.features }, null, 2))

      const changesetPath = join(stateDir, 'changeset.json')
      const interpreter = new Interpreter(changesetPath, featureMapPath)
      const analysis = interpreter.analyze()

      if (analysis.features_affected.length === 0) {
        this.setState(projectId, {
          stage: 'done',
          progress: 100,
          lastRun: new Date().toISOString(),
        })

        return this.createEmptyReport(project.name, dryRun, 'No features affected')
      }

      if (stopAfterStage === 'interpreting') {
        this.setState(projectId, { stage: 'done', progress: 100 })
        return this.createEmptyReport(project.name, dryRun, 'Stopped after interpretation')
      }

      // Stage 3: Deciding
      this.setState(projectId, { stage: 'deciding', progress: 50 })

      const analysisPath = join(stateDir, 'analysis.json')
      const decider = new Decider(analysisPath)
      const syncPlan = decider.decide()

      if (!syncPlan.should_sync) {
        this.setState(projectId, {
          stage: 'done',
          progress: 100,
          lastRun: new Date().toISOString(),
        })

        return this.createEmptyReport(project.name, dryRun, syncPlan.reason)
      }

      if (stopAfterStage === 'deciding') {
        this.setState(projectId, { stage: 'done', progress: 100 })
        return this.createEmptyReport(project.name, dryRun, 'Stopped after decision')
      }

      // Stage 4: Syncing (with HITL integration)
      this.setState(projectId, { stage: 'syncing', progress: 75 })

      // Load analysis to get feature names
      const analysisData: AnalysisOutput = JSON.parse(readFileSync(analysisPath, 'utf-8'))
      const featureMap = new Map(
        analysisData.features_affected.map((f) => [f.feature_id, f.feature_name])
      )

      // Check HITL settings
      const hitlSettings = hitlService.getSettings(projectId)
      const report = await this.executeWithHITL(
        projectId,
        syncPlan,
        featureMap,
        hitlSettings.mode,
        hitlSettings.confidenceThreshold,
        dryRun
      )

      // Save to history
      this.saveToHistory(projectId, report)

      // Update project last sync
      ProjectService.recordSync(projectId, report.summary.failed === 0)

      this.setState(projectId, {
        stage: 'done',
        progress: 100,
        lastRun: new Date().toISOString(),
      })

      return report
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      this.setState(projectId, {
        stage: 'error',
        progress: 0,
        error: errorMessage,
      })

      ProjectService.setError(projectId, errorMessage)

      throw error
    } finally {
      activePipeline = null
    }
  }

  /**
   * Run a single stage of the pipeline
   */
  static async runStage(projectId: string, stage: PipelineStage): Promise<PipelineStageResult> {
    return this.run({
      projectId,
      dryRun: true,
      stopAfterStage: stage,
    })
      .then((report) => ({
        stage,
        success: true,
        data: report,
      }))
      .catch((error) => ({
        stage,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }))
  }

  /**
   * Cancel a running pipeline
   */
  static cancel(projectId: string): boolean {
    if (!activePipeline || activePipeline.projectId !== projectId) {
      return false
    }

    activePipeline.abortController.abort()
    activePipeline = null

    this.setState(projectId, {
      stage: 'idle',
      progress: 0,
    })

    return true
  }

  /**
   * Check if a pipeline is running for a project
   */
  static isRunning(projectId?: string): boolean {
    if (projectId) {
      return activePipeline?.projectId === projectId
    }
    return activePipeline !== null
  }

  /**
   * Get the active pipeline's project ID
   */
  static getActiveProjectId(): string | null {
    return activePipeline?.projectId || null
  }

  /**
   * Execute sync actions with HITL integration
   * Actions that need review go to HITL queue, others execute directly
   */
  private static async executeWithHITL(
    projectId: string,
    syncPlan: SyncPlanOutput,
    featureMap: Map<string, string>,
    hitlMode: 'off' | 'low_confidence' | 'always',
    confidenceThreshold: number,
    dryRun: boolean
  ): Promise<SyncReport> {
    const project = ProjectService.get(projectId)
    const repoName = project?.name || projectId

    // Obtener features con datos de IA para enriquecer acciones HITL
    const featuresWithAI = this.buildFeatureAIMap(projectId)

    const results: ActionResult[] = []
    let successful = 0
    let failed = 0
    let sentToHITL = 0

    for (const action of syncPlan.actions) {
      const needsReview = this.actionNeedsReview(action, hitlMode, confidenceThreshold)

      if (needsReview) {
        // Send to HITL queue instead of executing
        const featureId = this.extractFeatureId(action.target)
        const featureName = featureMap.get(featureId) || featureId

        // Enriquecer reason con info de IA si está disponible
        const aiInfo = featuresWithAI.get(featureId)
        let reason = `Acción requiere revisión (confianza: ${Math.round(action.confidence * 100)}%)`
        if (aiInfo) {
          reason += ` | IA estima ${aiInfo.aiProgress}% progreso (confianza: ${Math.round(aiInfo.aiConfidence * 100)}%)`
        }

        hitlService.addAction({
          projectId,
          featureId,
          featureName,
          type: action.type,
          target: action.target,
          field: action.field,
          value: action.value,
          message: action.message,
          confidence: action.confidence,
          reason,
        })

        sentToHITL++
        results.push({
          action,
          success: true,
          message: `Enviado a cola HITL para revisión`,
        })
      } else if (dryRun) {
        // Dry run - simulate success
        successful++
        results.push({
          action,
          success: true,
          message: `[DRY-RUN] Simulated: ${action.type} on ${action.target}`,
        })
      } else {
        // Execute directly (HITL off or high confidence)
        const result = await this.executeSingleAction(
          action,
          project?.mondayBoardId,
          project?.mondayToken
        )
        results.push(result)

        if (result.success) {
          successful++
        } else {
          failed++
        }
      }
    }

    // Notificar si hay acciones pendientes de revisión HITL
    if (sentToHITL > 0) {
      notificationService.notifyHITLPending({
        projectId,
        projectName: repoName,
        pendingCount: sentToHITL,
        newActions: sentToHITL,
      })
    }

    return {
      repo: repoName,
      executed_at: new Date().toISOString(),
      mode: dryRun ? 'dry-run' : 'apply',
      summary: {
        total_actions: syncPlan.actions.length,
        successful,
        failed,
        skipped: sentToHITL,
      },
      results,
      manual_review: syncPlan.manual_review,
    }
  }

  /**
   * Check if an action needs HITL review
   */
  private static actionNeedsReview(
    action: SyncAction,
    mode: 'off' | 'low_confidence' | 'always',
    threshold: number
  ): boolean {
    switch (mode) {
      case 'off':
        return false
      case 'always':
        return true
      case 'low_confidence':
        return action.confidence < threshold
      default:
        return false
    }
  }

  /**
   * Build a map of feature IDs to their AI analysis data
   */
  private static buildFeatureAIMap(
    projectId: string
  ): Map<string, { aiProgress: number; aiConfidence: number }> {
    const map = new Map<string, { aiProgress: number; aiConfidence: number }>()

    try {
      const features = FeatureService.list(projectId)
      for (const feature of features) {
        if (feature.aiProgressEstimate !== undefined && feature.aiConfidence !== undefined) {
          map.set(feature.id, {
            aiProgress: feature.aiProgressEstimate,
            aiConfidence: feature.aiConfidence,
          })
        }
      }
    } catch {
      // Si falla obtener features, devolver mapa vacío
    }

    return map
  }

  /**
   * Extract feature ID from action target
   * Target format: "monday:T-101" or "monday:feature:auth"
   */
  private static extractFeatureId(target: string): string {
    const parts = target.split(':')
    if (parts.length >= 2) {
      return parts[parts.length - 1]
    }
    return target
  }

  /**
   * Execute a single sync action against Monday.com
   */
  private static async executeSingleAction(
    action: SyncAction,
    boardId?: string | null,
    mondayToken?: string | null
  ): Promise<ActionResult> {
    // Verify Monday API is configured
    const monday = new MondayService(mondayToken || undefined)
    if (!monday.hasToken()) {
      return {
        action,
        success: false,
        message: 'Monday API token not configured',
        error: 'NO_TOKEN',
      }
    }
    const itemId = this.extractItemId(action.target)

    try {
      switch (action.type) {
        case 'update_task': {
          if (!action.field || action.value === undefined) {
            return {
              action,
              success: false,
              message: 'Missing field or value for update_task',
              error: 'INVALID_PARAMS',
            }
          }
          await monday.updateItem(itemId, action.field, String(action.value))
          return {
            action,
            success: true,
            message: `Updated ${action.field} to "${action.value}" on item ${itemId}`,
          }
        }

        case 'create_update': {
          if (!action.message) {
            return {
              action,
              success: false,
              message: 'Missing message for create_update',
              error: 'INVALID_PARAMS',
            }
          }
          await monday.createUpdate(itemId, action.message)
          return {
            action,
            success: true,
            message: `Created update on item ${itemId}`,
          }
        }

        case 'change_status': {
          const statusLabel = action.value ? String(action.value) : 'Done'
          await monday.changeStatus(itemId, statusLabel)
          return {
            action,
            success: true,
            message: `Changed status to "${statusLabel}" on item ${itemId}`,
          }
        }

        case 'create_item': {
          if (!boardId) {
            return {
              action,
              success: false,
              message: 'No board ID configured for project',
              error: 'NO_BOARD_ID',
            }
          }
          const itemName = action.message || action.value?.toString() || 'New Item'
          const columnValues = action.field ? { [action.field]: action.value } : undefined
          const result = await monday.createItem(boardId, itemName, columnValues)
          return {
            action,
            success: true,
            message: `Created item "${itemName}" with ID ${result.id}`,
          }
        }

        default:
          return {
            action,
            success: false,
            message: `Unknown action type: ${action.type}`,
            error: 'UNKNOWN_ACTION',
          }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      return {
        action,
        success: false,
        message: `Failed to execute ${action.type}: ${errorMessage}`,
        error: errorMessage,
      }
    }
  }

  /**
   * Extract Monday item ID from action target
   * Target format: "monday:12345" or "monday:T-101" or "feature:auth"
   */
  private static extractItemId(target: string): string {
    const parts = target.split(':')
    // Return last part as the item ID
    return parts[parts.length - 1]
  }

  /**
   * Execute all approved HITL actions for a project
   */
  static async executeApprovedActions(projectId: string): Promise<SyncReport> {
    const project = ProjectService.get(projectId)
    if (!project) {
      throw new Error(`Project not found: ${projectId}`)
    }

    const approvedActions = hitlService.getApprovedActions(projectId)

    if (approvedActions.length === 0) {
      return this.createEmptyReport(project.name, false, 'No approved actions to execute')
    }

    const results: ActionResult[] = []
    let successful = 0
    let failed = 0

    for (const hitlAction of approvedActions) {
      const syncAction: SyncAction = {
        type: hitlAction.type,
        target: hitlAction.target,
        field: hitlAction.field,
        value: hitlAction.value,
        message: hitlAction.message,
        confidence: hitlAction.confidence,
      }

      const result = await this.executeSingleAction(
        syncAction,
        project.mondayBoardId,
        project.mondayToken
      )
      results.push(result)

      if (result.success) {
        successful++
        // Mark HITL action as executed
        hitlService.markAsExecuted(projectId, hitlAction.id)
      } else {
        failed++
      }
    }

    const report: SyncReport = {
      repo: project.name,
      executed_at: new Date().toISOString(),
      mode: 'apply',
      summary: {
        total_actions: approvedActions.length,
        successful,
        failed,
        skipped: 0,
      },
      results,
      manual_review: [],
    }

    // Save to history
    this.saveToHistory(projectId, report)

    return report
  }

  /**
   * Create an empty report for early exits
   */
  private static createEmptyReport(repoName: string, dryRun: boolean, _reason: string): SyncReport {
    return {
      repo: repoName,
      executed_at: new Date().toISOString(),
      mode: dryRun ? 'dry-run' : 'apply',
      summary: {
        total_actions: 0,
        successful: 0,
        failed: 0,
        skipped: 0,
      },
      results: [],
      manual_review: [],
    }
  }

  /**
   * Save sync report to history (both file and database)
   */
  private static saveToHistory(projectId: string, report: SyncReport) {
    // Save to file for detailed debugging
    const historyDir = join(process.cwd(), '.sync-state', 'history')
    ensureStateDir(historyDir)

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const filename = `${projectId}-${timestamp}.json`
    const filepath = join(historyDir, filename)

    writeFileSync(filepath, JSON.stringify(report, null, 2))

    // Save to database for UI display
    ProjectService.addSyncHistory(projectId, {
      executedAt: report.executed_at,
      mode: report.mode,
      success: report.summary.failed === 0,
      actionsCount: report.summary.total_actions,
    })
  }

  /**
   * Get pipeline output files for debugging
   */
  static getStageOutput(projectId: string, stage: PipelineStage): unknown | null {
    const project = ProjectService.get(projectId)
    if (!project) return null

    const stateDir = getStateDir(projectId, project.repoPath)

    const stageFiles: Record<string, string> = {
      detecting: 'changeset.json',
      interpreting: 'analysis.json',
      deciding: 'sync-plan.json',
    }

    const filename = stageFiles[stage]
    if (!filename) return null

    const filepath = join(stateDir, filename)
    if (!existsSync(filepath)) return null

    try {
      return JSON.parse(readFileSync(filepath, 'utf-8'))
    } catch {
      return null
    }
  }
}
