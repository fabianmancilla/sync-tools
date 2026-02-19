#!/usr/bin/env tsx

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'
import { config } from 'dotenv'

// Cargar variables de entorno
config()

// ============================================================================
// TYPES
// ============================================================================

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

interface SyncPlanInput {
  should_sync: boolean
  reason: string
  actions: SyncAction[]
  manual_review: ManualReviewItem[]
  generated_at: string
}

interface ActionResult {
  action: SyncAction
  success: boolean
  message: string
  monday_response?: unknown
}

interface SyncReport {
  repo: string
  executed_at: string
  mode: 'dry-run' | 'apply'
  summary: {
    total_actions: number
    successful: number
    failed: number
    skipped: number
  }
  results: ActionResult[]
  manual_review: ManualReviewItem[]
}

// ============================================================================
// MONDAY CLIENT
// ============================================================================

class MondayClient {
  private apiToken: string
  private apiUrl = 'https://api.monday.com/v2'

  constructor(apiToken: string) {
    this.apiToken = apiToken
  }

  /**
   * Ejecuta una query GraphQL contra Monday API
   */
  private async query(query: string, variables?: Record<string, unknown>): Promise<unknown> {
    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: this.apiToken,
        'API-Version': '2024-01',
      },
      body: JSON.stringify({ query, variables }),
    })

    if (!response.ok) {
      throw new Error(`Monday API error: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()

    if (data.errors) {
      throw new Error(`Monday GraphQL error: ${JSON.stringify(data.errors)}`)
    }

    return data
  }

  /**
   * Actualiza un campo de un item
   */
  async updateItem(itemId: string, columnId: string, value: string): Promise<unknown> {
    const query = `
      mutation ($itemId: ID!, $columnId: String!, $value: JSON!) {
        change_column_value(item_id: $itemId, column_id: $columnId, value: $value) {
          id
        }
      }
    `

    return this.query(query, {
      itemId,
      columnId,
      value: JSON.stringify(value),
    })
  }

  /**
   * Crea un update (comentario) en un item
   */
  async createUpdate(itemId: string, body: string): Promise<unknown> {
    const query = `
      mutation ($itemId: ID!, $body: String!) {
        create_update(item_id: $itemId, body: $body) {
          id
        }
      }
    `

    return this.query(query, { itemId, body })
  }

  /**
   * Cambia el status de un item
   */
  async changeStatus(itemId: string, statusLabel: string): Promise<unknown> {
    const query = `
      mutation ($itemId: ID!, $value: JSON!) {
        change_column_value(item_id: $itemId, column_id: "status", value: $value) {
          id
        }
      }
    `

    return this.query(query, {
      itemId,
      value: JSON.stringify({ label: statusLabel }),
    })
  }

  /**
   * Crea un nuevo item en un board
   */
  async createItem(
    boardId: string,
    itemName: string,
    columnValues?: Record<string, unknown>
  ): Promise<unknown> {
    const query = `
      mutation ($boardId: ID!, $itemName: String!, $columnValues: JSON) {
        create_item(board_id: $boardId, item_name: $itemName, column_values: $columnValues) {
          id
        }
      }
    `

    return this.query(query, {
      boardId,
      itemName,
      columnValues: columnValues ? JSON.stringify(columnValues) : null,
    })
  }
}

// ============================================================================
// SYNCHRONIZER CLASS
// ============================================================================

class Synchronizer {
  private syncPlan: SyncPlanInput
  private outputDir: string
  private repoName: string
  private dryRun: boolean
  private client: MondayClient | null = null

  constructor(syncPlanPath: string, options: { dryRun?: boolean } = {}) {
    // Cargar sync plan
    if (!existsSync(syncPlanPath)) {
      throw new Error(`Sync plan no encontrado: ${syncPlanPath}`)
    }
    this.syncPlan = JSON.parse(readFileSync(syncPlanPath, 'utf-8'))

    // Extraer nombre del repo del path
    this.outputDir = dirname(syncPlanPath)
    this.repoName = this.outputDir.split('/').pop() || 'unknown'

    // Modo dry-run por defecto
    this.dryRun = options.dryRun ?? true

    // Inicializar cliente si no es dry-run
    if (!this.dryRun) {
      const apiToken = process.env.MONDAY_API_TOKEN
      if (!apiToken || apiToken === 'your_monday_api_token_here') {
        throw new Error(
          'MONDAY_API_TOKEN no configurado. Ejecuta en modo --dry-run o configura el token.'
        )
      }
      this.client = new MondayClient(apiToken)
    }
  }

  /**
   * Parsea el target para extraer tipo e ID
   * Formato: "monday:T-101" o "monday:feature:auth"
   */
  private parseTarget(target: string): { type: string; id: string } {
    const parts = target.split(':')
    if (parts.length === 2) {
      return { type: 'item', id: parts[1] }
    } else if (parts.length === 3) {
      return { type: parts[1], id: parts[2] }
    }
    return { type: 'unknown', id: target }
  }

  /**
   * Ejecuta una acción individual
   */
  private async executeAction(action: SyncAction): Promise<ActionResult> {
    const { type, target, field, value, message } = action
    const { id } = this.parseTarget(target)

    // En modo dry-run, simular éxito
    if (this.dryRun) {
      return {
        action,
        success: true,
        message: `[DRY-RUN] Simulated: ${type} on ${target}`,
      }
    }

    try {
      let response: unknown

      switch (type) {
        case 'update_task':
          if (!field || value === undefined) {
            throw new Error('update_task requiere field y value')
          }
          response = await this.client!.updateItem(id, field, String(value))
          break

        case 'create_update':
          if (!message) {
            throw new Error('create_update requiere message')
          }
          response = await this.client!.createUpdate(id, message)
          break

        case 'change_status':
          if (!value) {
            throw new Error('change_status requiere value')
          }
          response = await this.client!.changeStatus(id, String(value))
          break

        case 'create_item':
          // Para create_item necesitaríamos el board_id del contexto
          // Por ahora marcamos como no implementado
          throw new Error('create_item requiere configuración adicional de board_id')

        default:
          throw new Error(`Tipo de acción desconocido: ${type}`)
      }

      return {
        action,
        success: true,
        message: `Successfully executed ${type} on ${target}`,
        monday_response: response,
      }
    } catch (error) {
      return {
        action,
        success: false,
        message: error instanceof Error ? error.message : String(error),
      }
    }
  }

  /**
   * Ejecuta la sincronización
   */
  public async sync(): Promise<SyncReport> {
    const mode = this.dryRun ? 'dry-run' : 'apply'
    console.log(`\n🔄 Sincronizando ${this.repoName} [${mode.toUpperCase()}]`)

    // Verificar si hay que sincronizar
    if (!this.syncPlan.should_sync) {
      console.log(`⏸️  Sincronización omitida: ${this.syncPlan.reason}`)
      return {
        repo: this.repoName,
        executed_at: new Date().toISOString(),
        mode,
        summary: {
          total_actions: 0,
          successful: 0,
          failed: 0,
          skipped: this.syncPlan.actions.length,
        },
        results: [],
        manual_review: this.syncPlan.manual_review,
      }
    }

    console.log(`✅ Razón: ${this.syncPlan.reason}`)
    console.log(`📋 Acciones a ejecutar: ${this.syncPlan.actions.length}`)

    // Ejecutar acciones
    const results: ActionResult[] = []
    let successful = 0
    let failed = 0

    for (const action of this.syncPlan.actions) {
      console.log(`\n   ➡️  ${action.type}: ${action.target}`)

      const result = await this.executeAction(action)
      results.push(result)

      if (result.success) {
        successful++
        console.log(`      ✅ ${result.message}`)
      } else {
        failed++
        console.log(`      ❌ ${result.message}`)
      }
    }

    const report: SyncReport = {
      repo: this.repoName,
      executed_at: new Date().toISOString(),
      mode,
      summary: {
        total_actions: this.syncPlan.actions.length,
        successful,
        failed,
        skipped: 0,
      },
      results,
      manual_review: this.syncPlan.manual_review,
    }

    // Guardar reporte
    this.saveReport(report)

    // Logging final
    console.log(`\n📊 Resumen de sincronización:`)
    console.log(`   ✅ Exitosas: ${successful}`)
    console.log(`   ❌ Fallidas: ${failed}`)
    console.log(`   👁️  Revisión manual: ${this.syncPlan.manual_review.length}`)

    if (this.syncPlan.manual_review.length > 0) {
      console.log(`\n⚠️  Items pendientes de revisión manual:`)
      for (const item of this.syncPlan.manual_review) {
        console.log(`   - ${item.item}`)
        console.log(`     💡 ${item.suggestion}`)
      }
    }

    return report
  }

  /**
   * Guarda el reporte de sincronización
   */
  private saveReport(report: SyncReport): void {
    // Guardar en el directorio del repo
    const reportPath = join(this.outputDir, 'sync-report.json')
    writeFileSync(reportPath, JSON.stringify(report, null, 2))
    console.log(`\n📝 Reporte guardado en: ${reportPath}`)

    // También guardar en historial
    const historyDir = join(process.cwd(), '.sync-state', 'history')
    if (!existsSync(historyDir)) {
      mkdirSync(historyDir, { recursive: true })
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const historyPath = join(historyDir, `${this.repoName}-${timestamp}.json`)
    writeFileSync(historyPath, JSON.stringify(report, null, 2))
  }
}

// ============================================================================
// CLI
// ============================================================================

async function main() {
  const args = process.argv.slice(2)

  // Parsear argumentos
  const flags = {
    dryRun: true,
    help: false,
  }

  const positionalArgs: string[] = []

  for (const arg of args) {
    if (arg === '--apply' || arg === '-a') {
      flags.dryRun = false
    } else if (arg === '--dry-run' || arg === '-d') {
      flags.dryRun = true
    } else if (arg === '--help' || arg === '-h') {
      flags.help = true
    } else if (!arg.startsWith('-')) {
      positionalArgs.push(arg)
    }
  }

  if (flags.help || positionalArgs.length < 1) {
    console.log('Uso: synchronizer.ts <sync-plan.json> [opciones]')
    console.log('')
    console.log('Opciones:')
    console.log('  --dry-run, -d   Simular sin ejecutar (por defecto)')
    console.log('  --apply, -a     Ejecutar acciones realmente')
    console.log('  --help, -h      Mostrar esta ayuda')
    console.log('')
    console.log('Ejemplo:')
    console.log('  npm run synchronizer -- .sync-state/kartera-sistema/sync-plan.json --dry-run')
    console.log('  npm run synchronizer -- .sync-state/kartera-sistema/sync-plan.json --apply')
    process.exit(flags.help ? 0 : 1)
  }

  const [syncPlanPath] = positionalArgs

  try {
    const synchronizer = new Synchronizer(syncPlanPath, { dryRun: flags.dryRun })
    await synchronizer.sync()
  } catch (error) {
    console.error('❌ Error:', error instanceof Error ? error.message : error)
    process.exit(1)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error)
}

export { Synchronizer, MondayClient }
