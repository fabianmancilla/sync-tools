import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync } from 'fs'

const _SCHEMA_VERSION = 19

const SCHEMA = `
-- Proyectos (repoPath ahora es opcional)
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  repo_path TEXT,
  monday_board_id TEXT,
  monday_board_name TEXT,
  monday_field_mappings TEXT DEFAULT '[]',
  github_owner TEXT,
  github_repo TEXT,
  auto_sync INTEGER DEFAULT 0,
  sync_interval_minutes INTEGER DEFAULT 30,
  hitl_mode TEXT DEFAULT 'low-confidence',
  hitl_settings TEXT,
  branches TEXT DEFAULT '[]',
  last_sync TEXT,
  last_error TEXT,
  status TEXT DEFAULT 'unconfigured',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Features locales
CREATE TABLE IF NOT EXISTS features (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  keywords TEXT DEFAULT '[]',
  patterns TEXT DEFAULT '[]',
  monday_item_id TEXT,
  monday_item_name TEXT,
  progress INTEGER DEFAULT 0,
  status TEXT DEFAULT 'pending',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

-- Commits asociados a features
CREATE TABLE IF NOT EXISTS feature_commits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  feature_id TEXT NOT NULL,
  hash TEXT NOT NULL,
  short_hash TEXT NOT NULL,
  message TEXT NOT NULL,
  date TEXT NOT NULL,
  author TEXT NOT NULL,
  matched_keywords TEXT DEFAULT '[]',
  FOREIGN KEY (feature_id) REFERENCES features(id) ON DELETE CASCADE,
  UNIQUE(feature_id, hash)
);

-- Mapeos feature → Monday column
CREATE TABLE IF NOT EXISTS mappings (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  feature_id TEXT NOT NULL,
  monday_item_id TEXT NOT NULL,
  monday_column_id TEXT,
  sync_enabled INTEGER DEFAULT 1,
  created_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (feature_id) REFERENCES features(id) ON DELETE CASCADE
);

-- Historial de sincronizaciones
CREATE TABLE IF NOT EXISTS sync_history (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  executed_at TEXT NOT NULL,
  mode TEXT NOT NULL,
  success INTEGER NOT NULL,
  actions_count INTEGER DEFAULT 0,
  error TEXT,
  details TEXT,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

-- HITL Actions (Human-in-the-Loop queue)
CREATE TABLE IF NOT EXISTS hitl_actions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  feature_id TEXT NOT NULL,
  feature_name TEXT NOT NULL,
  type TEXT NOT NULL,
  target TEXT NOT NULL,
  field TEXT,
  value TEXT,
  message TEXT,
  confidence REAL NOT NULL,
  reason TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  reviewed_by TEXT,
  rejection_reason TEXT,
  related_commits TEXT,
  previous_value TEXT,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

-- Índices para queries frecuentes
CREATE INDEX IF NOT EXISTS idx_features_project ON features(project_id);
CREATE INDEX IF NOT EXISTS idx_commits_feature ON feature_commits(feature_id);
CREATE INDEX IF NOT EXISTS idx_mappings_project ON mappings(project_id);
CREATE INDEX IF NOT EXISTS idx_sync_history_project ON sync_history(project_id);
CREATE INDEX IF NOT EXISTS idx_sync_history_date ON sync_history(executed_at);
CREATE INDEX IF NOT EXISTS idx_hitl_actions_project ON hitl_actions(project_id);
CREATE INDEX IF NOT EXISTS idx_hitl_actions_status ON hitl_actions(status);

-- Versión del schema
CREATE TABLE IF NOT EXISTS schema_version (
  version INTEGER PRIMARY KEY
);
`

class DatabaseService {
  private db: Database.Database | null = null
  private dbPath: string = ''

  init(): void {
    if (this.db) return

    const userDataPath = app.getPath('userData')
    const dataDir = join(userDataPath, 'data')

    if (!existsSync(dataDir)) {
      mkdirSync(dataDir, { recursive: true })
    }

    this.dbPath = join(dataDir, 'sync-tools.db')

    this.db = new Database(this.dbPath)
    this.db.pragma('journal_mode = WAL')
    this.db.pragma('foreign_keys = ON')
    this.db.pragma('synchronous = NORMAL')
    this.db.pragma('cache_size = -10000')

    this.runMigrations()
  }

  private runMigrations(): void {
    if (!this.db) throw new Error('Database not initialized')

    const currentVersion = this.getSchemaVersion()

    // Migración inicial: crear todas las tablas base
    if (currentVersion < 2) {
      this.db.exec(SCHEMA)
      this.setSchemaVersion(2)
    }

    // Migración v2 → v3: Agregar soporte para clasificadores y metadata
    if (currentVersion < 3) {
      this.migrateToV3()
      this.setSchemaVersion(3)
    }

    // Migración v3 → v4: Agregar soporte para mapeo de columnas Monday
    if (currentVersion < 4) {
      this.migrateToV4()
      this.setSchemaVersion(4)
    }

    // Migración v4 → v5: Agregar soporte para GitHub por proyecto
    if (currentVersion < 5) {
      this.migrateToV5()
      this.setSchemaVersion(5)
    }

    // Migración v5 → v6: Agregar soporte para Sync Hub (GitHub mappings, cache, eventos)
    if (currentVersion < 6) {
      this.migrateToV6()
      this.setSchemaVersion(6)
    }

    // Migración v6 → v7: Agregar tokens por proyecto
    if (currentVersion < 7) {
      this.migrateToV7()
      this.setSchemaVersion(7)
    }

    // Migración v7 → v8: Agregar soporte para IA, homologación y sincronización bidireccional
    if (currentVersion < 8) {
      this.migrateToV8()
      this.setSchemaVersion(8)
    }

    // Migración v8 → v9: Agregar github_branch para selección de rama
    if (currentVersion < 9) {
      this.migrateToV9()
      this.setSchemaVersion(9)
    }

    // Migración v9 → v10: Agregar sync_repos para soporte multi-repo
    if (currentVersion < 10) {
      this.migrateToV10()
      this.setSchemaVersion(10)
    }

    // Migración v10 → v11: Agregar descripción/resumen del proyecto
    if (currentVersion < 11) {
      this.migrateToV11()
      this.setSchemaVersion(11)
    }

    // Migración v11 → v12: Agregar naturaleza de nodo (Node Nature Framework)
    if (currentVersion < 12) {
      this.migrateToV12()
      this.setSchemaVersion(12)
    }

    // Migración v12 → v13: Tabla copilot_memory para memoria persistente
    if (currentVersion < 13) {
      this.migrateToV13()
      this.setSchemaVersion(13)
    }

    // Migración v13 → v14: Tabla feature_notes para notas por elemento
    if (currentVersion < 14) {
      this.migrateToV14()
      this.setSchemaVersion(14)
    }

    // Migración v14 → v15: Índices de performance para árbol jerárquico
    if (currentVersion < 15) {
      this.migrateToV15()
      this.setSchemaVersion(15)
    }

    // Migración v15 → v16: Columna sort_order para drag & drop
    if (currentVersion < 16) {
      this.migrateToV16()
      this.setSchemaVersion(16)
    }

    // Migración v16 → v17: Estado 'pending' para features (Kanban)
    if (currentVersion < 17) {
      this.setSchemaVersion(17)
    }

    // Migración v17 → v18: Tabla project_activity (Activity Feed)
    if (currentVersion < 18) {
      this.migrateToV18()
      this.setSchemaVersion(18)
    }

    // Migración v18 → v19: Tabla feature_comments (Comments system)
    if (currentVersion < 19) {
      this.migrateToV19()
      this.setSchemaVersion(19)
    }

    // Migración v19 → v20: folder_path en projects (Project Folder)
    if (currentVersion < 20) {
      this.migrateToV20()
      this.setSchemaVersion(20)
    }
  }

  /**
   * Migración v3: Agrega soporte para clasificadores dinámicos y metadata
   */
  private migrateToV3(): void {
    if (!this.db) return

    // Agregar columnas a tabla features (si no existen)
    const featureColumns = this.db.prepare('PRAGMA table_info(features)').all() as {
      name: string
    }[]
    const featureColumnNames = featureColumns.map((c) => c.name)

    if (!featureColumnNames.includes('classifiers')) {
      this.db.exec("ALTER TABLE features ADD COLUMN classifiers TEXT DEFAULT '{}'")
    }
    if (!featureColumnNames.includes('metadata')) {
      this.db.exec("ALTER TABLE features ADD COLUMN metadata TEXT DEFAULT '{}'")
    }

    // Agregar columna hitl_settings a projects si no existe
    const projectColumns = this.db.prepare('PRAGMA table_info(projects)').all() as {
      name: string
    }[]
    const projectColumnNames = projectColumns.map((c) => c.name)

    if (!projectColumnNames.includes('hitl_settings')) {
      this.db.exec('ALTER TABLE projects ADD COLUMN hitl_settings TEXT')
    }

    // Crear tabla de clasificadores por proyecto
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS project_classifiers (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        name TEXT NOT NULL,
        display_name TEXT NOT NULL,
        order_index INTEGER DEFAULT 0,
        "values" TEXT DEFAULT '[]',
        created_at TEXT NOT NULL,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        UNIQUE(project_id, name)
      );
      CREATE INDEX IF NOT EXISTS idx_classifiers_project ON project_classifiers(project_id);
    `)
  }

  /**
   * Migración v4: Agrega soporte para mapeo de columnas Monday
   */
  private migrateToV4(): void {
    if (!this.db) return

    const projectColumns = this.db.prepare('PRAGMA table_info(projects)').all() as {
      name: string
    }[]
    const columnNames = projectColumns.map((c) => c.name)

    if (!columnNames.includes('monday_board_name')) {
      this.db.exec('ALTER TABLE projects ADD COLUMN monday_board_name TEXT')
    }
    if (!columnNames.includes('monday_field_mappings')) {
      this.db.exec("ALTER TABLE projects ADD COLUMN monday_field_mappings TEXT DEFAULT '[]'")
    }
  }

  /**
   * Migración v5: Agrega soporte para GitHub por proyecto
   */
  private migrateToV5(): void {
    if (!this.db) return

    const projectColumns = this.db.prepare('PRAGMA table_info(projects)').all() as {
      name: string
    }[]
    const columnNames = projectColumns.map((c) => c.name)

    if (!columnNames.includes('github_owner')) {
      this.db.exec('ALTER TABLE projects ADD COLUMN github_owner TEXT')
    }
    if (!columnNames.includes('github_repo')) {
      this.db.exec('ALTER TABLE projects ADD COLUMN github_repo TEXT')
    }
  }

  /**
   * Migración v6: Agrega soporte para Sync Hub (GitHub mappings, cache, eventos)
   */
  private migrateToV6(): void {
    if (!this.db) return

    // Asegurar que hitl_settings existe (puede faltar en DBs antiguas)
    const projectColumns = this.db.prepare('PRAGMA table_info(projects)').all() as {
      name: string
    }[]
    const columnNames = projectColumns.map((c) => c.name)

    if (!columnNames.includes('hitl_settings')) {
      this.db.exec('ALTER TABLE projects ADD COLUMN hitl_settings TEXT')
    }

    // Tabla de mapeos feature → GitHub issue
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS github_mappings (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        feature_id TEXT NOT NULL,
        github_issue_number INTEGER,
        sync_enabled INTEGER DEFAULT 1,
        last_synced_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (feature_id) REFERENCES features(id) ON DELETE CASCADE,
        UNIQUE(project_id, feature_id)
      );
      CREATE INDEX IF NOT EXISTS idx_github_mappings_project ON github_mappings(project_id);
      CREATE INDEX IF NOT EXISTS idx_github_mappings_feature ON github_mappings(feature_id);
    `)

    // Cache de issues/PRs de GitHub para vista offline
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS github_cache (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        item_type TEXT NOT NULL,
        number INTEGER NOT NULL,
        title TEXT NOT NULL,
        state TEXT NOT NULL,
        labels TEXT DEFAULT '[]',
        body TEXT,
        html_url TEXT,
        cached_at TEXT NOT NULL,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        UNIQUE(project_id, item_type, number)
      );
      CREATE INDEX IF NOT EXISTS idx_github_cache_project ON github_cache(project_id);
      CREATE INDEX IF NOT EXISTS idx_github_cache_type ON github_cache(item_type);
    `)

    // Historial de eventos de sincronización unificado
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sync_events (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        platform TEXT NOT NULL,
        feature_id TEXT,
        feature_name TEXT,
        action TEXT NOT NULL,
        status TEXT DEFAULT 'pending',
        details TEXT,
        error_message TEXT,
        created_at TEXT NOT NULL,
        executed_at TEXT,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_sync_events_project ON sync_events(project_id);
      CREATE INDEX IF NOT EXISTS idx_sync_events_platform ON sync_events(platform);
      CREATE INDEX IF NOT EXISTS idx_sync_events_created ON sync_events(created_at);
    `)
  }

  /**
   * Migración v7: Agrega tokens por proyecto (Monday y GitHub)
   */
  private migrateToV7(): void {
    if (!this.db) return

    const projectColumns = this.db.prepare('PRAGMA table_info(projects)').all() as {
      name: string
    }[]
    const columnNames = projectColumns.map((c) => c.name)

    if (!columnNames.includes('monday_token')) {
      this.db.exec('ALTER TABLE projects ADD COLUMN monday_token TEXT')
    }
    if (!columnNames.includes('github_token')) {
      this.db.exec('ALTER TABLE projects ADD COLUMN github_token TEXT')
    }
  }

  /**
   * Migración v8: Agrega soporte para análisis IA, homologación y sincronización bidireccional
   * - Tabla ai_analysis_cache: cache de análisis de commits con IA
   * - Tabla feature_relationships: relaciones parent-child entre features
   * - Tabla sync_conflicts: conflictos de sincronización bidireccional
   * - Columnas en features: ai_progress_estimate, ai_last_analyzed, parent_feature_id, decomposition_status
   */
  private migrateToV8(): void {
    if (!this.db) return

    // Agregar columnas a tabla features
    const featureColumns = this.db.prepare('PRAGMA table_info(features)').all() as {
      name: string
    }[]
    const featureColumnNames = featureColumns.map((c) => c.name)

    if (!featureColumnNames.includes('ai_progress_estimate')) {
      this.db.exec('ALTER TABLE features ADD COLUMN ai_progress_estimate INTEGER')
    }
    if (!featureColumnNames.includes('ai_last_analyzed')) {
      this.db.exec('ALTER TABLE features ADD COLUMN ai_last_analyzed TEXT')
    }
    if (!featureColumnNames.includes('parent_feature_id')) {
      this.db.exec('ALTER TABLE features ADD COLUMN parent_feature_id TEXT')
    }
    if (!featureColumnNames.includes('decomposition_status')) {
      this.db.exec("ALTER TABLE features ADD COLUMN decomposition_status TEXT DEFAULT 'none'")
    }

    // Tabla de cache de análisis IA
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS ai_analysis_cache (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        commit_hash TEXT NOT NULL,
        analysis_type TEXT NOT NULL,
        result TEXT NOT NULL,
        model_used TEXT,
        tokens_used INTEGER,
        created_at TEXT NOT NULL,
        expires_at TEXT,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        UNIQUE(project_id, commit_hash, analysis_type)
      );
      CREATE INDEX IF NOT EXISTS idx_ai_cache_project ON ai_analysis_cache(project_id);
      CREATE INDEX IF NOT EXISTS idx_ai_cache_commit ON ai_analysis_cache(commit_hash);
      CREATE INDEX IF NOT EXISTS idx_ai_cache_type ON ai_analysis_cache(analysis_type);
    `)

    // Tabla de relaciones entre features (parent-child para descomposición)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS feature_relationships (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        parent_feature_id TEXT NOT NULL,
        child_feature_id TEXT NOT NULL,
        relationship_type TEXT DEFAULT 'subtask',
        created_at TEXT NOT NULL,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (parent_feature_id) REFERENCES features(id) ON DELETE CASCADE,
        FOREIGN KEY (child_feature_id) REFERENCES features(id) ON DELETE CASCADE,
        UNIQUE(parent_feature_id, child_feature_id)
      );
      CREATE INDEX IF NOT EXISTS idx_feature_rel_project ON feature_relationships(project_id);
      CREATE INDEX IF NOT EXISTS idx_feature_rel_parent ON feature_relationships(parent_feature_id);
      CREATE INDEX IF NOT EXISTS idx_feature_rel_child ON feature_relationships(child_feature_id);
    `)

    // Tabla de conflictos de sincronización bidireccional
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sync_conflicts (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        feature_id TEXT NOT NULL,
        monday_item_id TEXT NOT NULL,
        field TEXT NOT NULL,
        local_value TEXT,
        monday_value TEXT,
        detected_at TEXT NOT NULL,
        resolved_at TEXT,
        resolution TEXT,
        resolved_value TEXT,
        resolved_by TEXT,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (feature_id) REFERENCES features(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_sync_conflicts_project ON sync_conflicts(project_id);
      CREATE INDEX IF NOT EXISTS idx_sync_conflicts_feature ON sync_conflicts(feature_id);
      CREATE INDEX IF NOT EXISTS idx_sync_conflicts_resolved ON sync_conflicts(resolved_at);
    `)
  }

  /**
   * Migración v9: Agrega github_branch para selección de rama de sincronización
   */
  private migrateToV9(): void {
    if (!this.db) return

    const projectColumns = this.db.prepare('PRAGMA table_info(projects)').all() as {
      name: string
    }[]
    const columnNames = projectColumns.map((c) => c.name)

    if (!columnNames.includes('github_branch')) {
      this.db.exec('ALTER TABLE projects ADD COLUMN github_branch TEXT')
    }
  }

  /**
   * Migración v10: Agrega sync_repos para soporte multi-repositorio
   * - Columna sync_repos: JSON array de SyncRepo[]
   * - Migra datos existentes de github_owner/repo/branch a syncRepos
   */
  private migrateToV10(): void {
    if (!this.db) return

    const projectColumns = this.db.prepare('PRAGMA table_info(projects)').all() as {
      name: string
    }[]
    const columnNames = projectColumns.map((c) => c.name)

    // Agregar columna sync_repos
    if (!columnNames.includes('sync_repos')) {
      this.db.exec("ALTER TABLE projects ADD COLUMN sync_repos TEXT DEFAULT '[]'")
    }

    // Migrar datos existentes de campos legacy a syncRepos
    const projects = this.db
      .prepare(
        `
      SELECT id, github_owner, github_repo, github_branch
      FROM projects
      WHERE github_owner IS NOT NULL AND github_repo IS NOT NULL
        AND (sync_repos IS NULL OR sync_repos = '[]')
    `
      )
      .all() as Array<{
      id: string
      github_owner: string
      github_repo: string
      github_branch: string | null
    }>

    for (const project of projects) {
      const syncRepos = [
        {
          owner: project.github_owner,
          repo: project.github_repo,
          fullName: `${project.github_owner}/${project.github_repo}`,
          enabled: true,
          branch: project.github_branch || undefined,
        },
      ]

      this.db
        .prepare('UPDATE projects SET sync_repos = ? WHERE id = ?')
        .run(JSON.stringify(syncRepos), project.id)
    }
  }

  /**
   * Migración v12: Agrega columna nature para el Node Nature Framework
   * Docs: docs/node-nature-framework.md
   */
  private migrateToV12(): void {
    if (!this.db) return

    const featureColumns = this.db.prepare('PRAGMA table_info(features)').all() as {
      name: string
    }[]
    const columnNames = featureColumns.map((c) => c.name)

    if (!columnNames.includes('nature')) {
      this.db.exec('ALTER TABLE features ADD COLUMN nature TEXT')
      this.db.exec('CREATE INDEX IF NOT EXISTS idx_features_nature ON features(nature)')
    }
  }

  private migrateToV16(): void {
    if (!this.db) return
    const cols = this.db.prepare('PRAGMA table_info(features)').all() as { name: string }[]
    if (!cols.some((c) => c.name === 'sort_order')) {
      this.db.exec('ALTER TABLE features ADD COLUMN sort_order INTEGER DEFAULT 0')
    }
    this.db.exec(
      'CREATE INDEX IF NOT EXISTS idx_features_sort ON features(project_id, parent_feature_id, sort_order)'
    )
    // Initialize sort_order based on current alphabetical order per sibling group
    this.db.exec(`
      UPDATE features SET sort_order = (
        SELECT rn - 1 FROM (
          SELECT id, ROW_NUMBER() OVER (
            PARTITION BY COALESCE(parent_feature_id, '__ROOT__')
            ORDER BY name
          ) as rn
          FROM features
        ) ranked WHERE ranked.id = features.id
      )
    `)
  }

  private migrateToV18(): void {
    if (!this.db) return
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS project_activity (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        action_type TEXT NOT NULL,
        actor TEXT NOT NULL DEFAULT 'user',
        feature_id TEXT,
        feature_name TEXT,
        changes_json TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_activity_project_date ON project_activity(project_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_activity_feature ON project_activity(feature_id);
    `)
  }

  private migrateToV19(): void {
    if (!this.db) return
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS feature_comments (
        id TEXT PRIMARY KEY,
        feature_id TEXT NOT NULL,
        project_id TEXT NOT NULL,
        parent_comment_id TEXT,
        text TEXT NOT NULL,
        source TEXT DEFAULT 'user',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (feature_id) REFERENCES features(id) ON DELETE CASCADE,
        FOREIGN KEY (parent_comment_id) REFERENCES feature_comments(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_comments_feature ON feature_comments(feature_id);
      CREATE INDEX IF NOT EXISTS idx_comments_project ON feature_comments(project_id);
      CREATE INDEX IF NOT EXISTS idx_comments_parent ON feature_comments(parent_comment_id);
    `)
  }

  private migrateToV20(): void {
    if (!this.db) return
    const columns = this.db.prepare('PRAGMA table_info(projects)').all() as Array<{ name: string }>
    if (!columns.find((c) => c.name === 'folder_path')) {
      this.db.exec('ALTER TABLE projects ADD COLUMN folder_path TEXT')
    }
  }

  private migrateToV15(): void {
    if (!this.db) return
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_features_parent ON features(parent_feature_id)')
    this.db.exec(
      'CREATE INDEX IF NOT EXISTS idx_features_project_parent ON features(project_id, parent_feature_id)'
    )
  }

  private migrateToV14(): void {
    if (!this.db) return
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS feature_notes (
        id TEXT PRIMARY KEY,
        feature_id TEXT NOT NULL,
        project_id TEXT NOT NULL,
        content TEXT NOT NULL,
        source TEXT DEFAULT 'user',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (feature_id) REFERENCES features(id) ON DELETE CASCADE
      )
    `)
    this.db.exec(
      'CREATE INDEX IF NOT EXISTS idx_feature_notes_feature ON feature_notes(feature_id)'
    )
    this.db.exec(
      'CREATE INDEX IF NOT EXISTS idx_feature_notes_project ON feature_notes(project_id)'
    )
  }

  private migrateToV13(): void {
    if (!this.db) return
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS copilot_memory (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        key TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        UNIQUE(project_id, key)
      )
    `)
    this.db.exec(
      'CREATE INDEX IF NOT EXISTS idx_copilot_memory_project ON copilot_memory(project_id)'
    )
  }

  private migrateToV11(): void {
    if (!this.db) return

    const projectColumns = this.db.prepare('PRAGMA table_info(projects)').all() as {
      name: string
    }[]
    const columnNames = projectColumns.map((c) => c.name)

    if (!columnNames.includes('description')) {
      this.db.exec('ALTER TABLE projects ADD COLUMN description TEXT')
    }
  }

  private getSchemaVersion(): number {
    if (!this.db) return 0

    try {
      const row = this.db.prepare('SELECT version FROM schema_version LIMIT 1').get() as
        | { version: number }
        | undefined
      return row?.version ?? 0
    } catch {
      return 0
    }
  }

  private setSchemaVersion(version: number): void {
    if (!this.db) return

    this.db.prepare('DELETE FROM schema_version').run()
    this.db.prepare('INSERT INTO schema_version (version) VALUES (?)').run(version)
  }

  getDb(): Database.Database {
    if (!this.db) {
      this.init()
    }
    return this.db!
  }

  close(): void {
    if (this.db) {
      this.db.close()
      this.db = null
    }
  }

  // Helpers para transacciones
  transaction<T>(fn: () => T): T {
    const db = this.getDb()
    return db.transaction(fn)()
  }
}

export const databaseService = new DatabaseService()
