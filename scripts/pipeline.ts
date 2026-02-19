#!/usr/bin/env tsx

import { readFileSync, existsSync, readdirSync } from 'fs'
import { join } from 'path'
import { Detector } from './1-detector.js'
import { Interpreter } from './2-interpreter.js'
import { Decider } from './3-decider.js'
import { Synchronizer } from './4-synchronizer.js'

// ============================================================================
// TYPES
// ============================================================================

interface RepoConfig {
  path: string
  monday_board_id: string
  feature_map: string
  branches: string[]
  checkpoint_file: string
  enabled: boolean
  description: string
}

interface ReposConfig {
  repos: Record<string, RepoConfig>
}

interface PipelineOptions {
  dryRun: boolean
  repos?: string[]
  verbose: boolean
}

// ============================================================================
// PIPELINE CLASS
// ============================================================================

class Pipeline {
  private config: ReposConfig
  private options: PipelineOptions

  constructor(options: PipelineOptions) {
    this.options = options

    // Cargar configuración de repos
    const configPath = join(process.cwd(), 'config', 'repos.json')
    if (!existsSync(configPath)) {
      throw new Error(`Configuración de repos no encontrada: ${configPath}`)
    }
    this.config = JSON.parse(readFileSync(configPath, 'utf-8'))
  }

  /**
   * Obtiene los repos a procesar
   */
  private getReposToProcess(): [string, RepoConfig][] {
    const repos = Object.entries(this.config.repos)

    // Filtrar por repos especificados
    if (this.options.repos && this.options.repos.length > 0) {
      return repos.filter(([name]) => this.options.repos!.includes(name))
    }

    // Solo repos habilitados
    return repos.filter(([_, config]) => config.enabled)
  }

  /**
   * Ejecuta el pipeline completo para un repo
   */
  private async runForRepo(repoName: string, repoConfig: RepoConfig): Promise<void> {
    console.log(`\n${'='.repeat(60)}`)
    console.log(`📦 Procesando: ${repoName}`)
    console.log(`   ${repoConfig.description}`)
    console.log('='.repeat(60))

    const stateDir = join(process.cwd(), '.sync-state', repoName)

    try {
      // 1. DETECTOR
      console.log('\n📍 Fase 1: Detector')
      const detector = new Detector(repoConfig.path, repoConfig.checkpoint_file)
      const changeset = await detector.detect()

      if (!changeset.has_changes) {
        console.log('   ⏸️  Sin cambios nuevos, saltando resto del pipeline')
        return
      }

      // 2. INTERPRETER
      console.log('\n📍 Fase 2: Intérprete')
      const changesetPath = join(stateDir, 'changeset.json')
      const featureMapPath = join(process.cwd(), repoConfig.feature_map)
      const interpreter = new Interpreter(changesetPath, featureMapPath)
      const analysis = interpreter.analyze()

      if (analysis.features_affected.length === 0) {
        console.log('   ⏸️  Sin features afectadas, saltando resto del pipeline')
        return
      }

      // 3. DECIDER
      console.log('\n📍 Fase 3: Decisor')
      const analysisPath = join(stateDir, 'analysis.json')
      const decider = new Decider(analysisPath)
      const syncPlan = decider.decide()

      if (!syncPlan.should_sync) {
        console.log('   ⏸️  Decisión: no sincronizar')
        return
      }

      // 4. SYNCHRONIZER
      console.log('\n📍 Fase 4: Sincronizador')
      const syncPlanPath = join(stateDir, 'sync-plan.json')
      const synchronizer = new Synchronizer(syncPlanPath, { dryRun: this.options.dryRun })
      await synchronizer.sync()
    } catch (error) {
      console.error(`\n❌ Error en pipeline para ${repoName}:`, error)
      throw error
    }
  }

  /**
   * Ejecuta el pipeline check (dry-run)
   */
  public async check(): Promise<void> {
    console.log('🔍 Ejecutando pipeline en modo CHECK (dry-run)')
    this.options.dryRun = true
    await this.run()
  }

  /**
   * Ejecuta el pipeline apply (real)
   */
  public async apply(): Promise<void> {
    console.log('🚀 Ejecutando pipeline en modo APPLY')
    this.options.dryRun = false
    await this.run()
  }

  /**
   * Muestra el historial de sincronizaciones
   */
  public async history(): Promise<void> {
    console.log('📜 Historial de sincronizaciones\n')

    const historyDir = join(process.cwd(), '.sync-state', 'history')

    if (!existsSync(historyDir)) {
      console.log('   No hay historial disponible')
      return
    }

    const files = readdirSync(historyDir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .reverse()
      .slice(0, 10) // Últimos 10

    if (files.length === 0) {
      console.log('   No hay historial disponible')
      return
    }

    for (const file of files) {
      const filePath = join(historyDir, file)
      const report = JSON.parse(readFileSync(filePath, 'utf-8'))

      const date = new Date(report.executed_at).toLocaleString()
      const mode = report.mode === 'apply' ? '🟢' : '🟡'

      console.log(`${mode} ${date} - ${report.repo}`)
      console.log(
        `   ✅ ${report.summary.successful} exitosas | ❌ ${report.summary.failed} fallidas`
      )
    }
  }

  /**
   * Ejecuta el pipeline
   */
  private async run(): Promise<void> {
    const repos = this.getReposToProcess()

    if (repos.length === 0) {
      console.log('\n⚠️  No hay repos habilitados para procesar')
      console.log('   Habilita repos en config/repos.json o especifica con --repo')
      return
    }

    console.log(`\n📋 Repos a procesar: ${repos.map(([name]) => name).join(', ')}`)

    for (const [name, config] of repos) {
      await this.runForRepo(name, config)
    }

    console.log(`\n${'='.repeat(60)}`)
    console.log('✅ Pipeline completado')
    console.log('='.repeat(60))
  }
}

// ============================================================================
// CLI
// ============================================================================

async function main() {
  const args = process.argv.slice(2)

  // Parsear comando y opciones
  const command = args[0]
  const options: PipelineOptions = {
    dryRun: true,
    repos: [],
    verbose: false,
  }

  for (let i = 1; i < args.length; i++) {
    const arg = args[i]
    if (arg === '--repo' || arg === '-r') {
      options.repos!.push(args[++i])
    } else if (arg === '--verbose' || arg === '-v') {
      options.verbose = true
    }
  }

  const pipeline = new Pipeline(options)

  switch (command) {
    case 'check':
      await pipeline.check()
      break

    case 'apply':
      await pipeline.apply()
      break

    case 'history':
      await pipeline.history()
      break

    default:
      console.log('Uso: pipeline.ts <comando> [opciones]')
      console.log('')
      console.log('Comandos:')
      console.log('  check     Ejecutar pipeline en modo dry-run (sin aplicar cambios)')
      console.log('  apply     Ejecutar pipeline y aplicar cambios a Monday')
      console.log('  history   Mostrar historial de sincronizaciones')
      console.log('')
      console.log('Opciones:')
      console.log('  --repo, -r <name>   Procesar solo el repo especificado')
      console.log('  --verbose, -v       Mostrar más detalles')
      console.log('')
      console.log('Ejemplos:')
      console.log('  npm run sync-check')
      console.log('  npm run sync-apply')
      console.log('  npm run sync-check -- --repo kartera-sistema')
      process.exit(1)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error)
}

export { Pipeline }
