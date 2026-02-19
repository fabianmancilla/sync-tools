import { useState, useEffect } from 'react'
import { Loader2, Save, CheckCircle2, AlertCircle } from 'lucide-react'
import { useProjectContext } from '../../../hooks/use-project-context'
import { useProjectStore } from '../../../store/project.store'
import { useMondayTest, useMondayColumns } from '../../../hooks/use-monday'
import { useGitHubTest } from '../../../hooks/use-github'
import { BoardSelector, ColumnMappingEditor, ValueMappingEditor } from '../../../components/monday'
import { MultiRepoSelector, RepoPathEditor } from '../../../components/github'
import { Button } from '../../../components/ui'
import { IPC_CHANNELS } from '../../../../../shared/constants/ipc-channels'
import type { MondayFieldMapping } from '../../../../../shared/types/monday.types'
import type { ProjectClassifier } from '../../../../../shared/types/classifier.types'
import type { SyncRepo } from '../../../../../shared/types/project.types'

export function ProjectSettingsPage() {
  const { project, projectId, isLoading } = useProjectContext()
  const { updateProject } = useProjectStore()
  const {
    result: connectionResult,
    loading: _testingConnection,
    test: testConnection,
  } = useMondayTest()
  const {
    result: githubConnectionResult,
    loading: _testingGitHub,
    test: testGitHubConnection,
  } = useGitHubTest()

  // Form state
  const [name, setName] = useState('')
  const [boardId, setBoardId] = useState<string | null>(null)
  const [boardName, setBoardName] = useState<string | null>(null)
  const [fieldMappings, setFieldMappings] = useState<MondayFieldMapping[]>([])
  const [classifiers, setClassifiers] = useState<ProjectClassifier[]>([])
  const [mondayToken, setMondayToken] = useState<string>('')
  const [githubToken, setGithubToken] = useState<string>('')
  const [syncRepos, setSyncRepos] = useState<SyncRepo[]>([])
  const [repoPath, setRepoPath] = useState<string>('')

  // UI state
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  // Value mapping dialog
  const [editingMapping, setEditingMapping] = useState<MondayFieldMapping | null>(null)
  const { columns } = useMondayColumns(boardId)

  // Initialize form from project
  useEffect(() => {
    if (project) {
      setName(project.name)
      setBoardId(project.mondayBoardId)
      setBoardName(project.mondayBoardName || null)
      setFieldMappings(project.mondayFieldMappings || [])
      setMondayToken(project.mondayToken || '')
      setGithubToken(project.githubToken || '')
      setRepoPath(project.repoPath || '')

      // Cargar syncRepos o migrar desde campos legacy
      if (project.syncRepos && project.syncRepos.length > 0) {
        setSyncRepos(project.syncRepos)
      } else if (project.githubOwner && project.githubRepo) {
        // Retrocompatibilidad: crear syncRepos desde campos legacy
        setSyncRepos([
          {
            owner: project.githubOwner,
            repo: project.githubRepo,
            fullName: `${project.githubOwner}/${project.githubRepo}`,
            enabled: true,
            branch: project.githubBranch || undefined,
          },
        ])
      } else {
        setSyncRepos([])
      }
    }
  }, [project])

  // Load classifiers
  useEffect(() => {
    if (projectId) {
      window.api
        .invoke<ProjectClassifier[]>(IPC_CHANNELS.CLASSIFIER_LIST, projectId)
        .then((result) => setClassifiers(result || []))
        .catch(() => setClassifiers([]))
    }
  }, [projectId])

  // Test connections when tokens change
  useEffect(() => {
    testConnection(mondayToken || undefined)
  }, [testConnection, mondayToken])

  useEffect(() => {
    testGitHubConnection(githubToken || undefined)
  }, [testGitHubConnection, githubToken])

  const handleBoardChange = (board: { id: string; name: string } | null) => {
    setBoardId(board?.id || null)
    setBoardName(board?.name || null)
    // Limpiar mapeos si cambia el board
    if (board?.id !== boardId) {
      setFieldMappings([])
    }
  }

  const handleSave = async () => {
    if (!projectId) return

    setSaving(true)
    setSaveSuccess(false)
    setSaveError(null)

    try {
      const result = await updateProject(projectId, {
        name,
        mondayBoardId: boardId,
        mondayBoardName: boardName,
        mondayFieldMappings: fieldMappings,
        mondayToken: mondayToken || null,
        githubToken: githubToken || null,
        syncRepos,
        repoPath: repoPath || undefined,
      })

      if (result) {
        setSaveSuccess(true)
        setTimeout(() => setSaveSuccess(false), 3000)
      } else {
        setSaveError('Error al guardar los cambios')
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  const handleValueMappingSave = (valueMapping: Record<string, string>) => {
    if (!editingMapping) return

    setFieldMappings((prev) =>
      prev.map((m) => (m.id === editingMapping.id ? { ...m, valueMapping } : m))
    )
  }

  const editingColumn = editingMapping
    ? columns.find((c) => c.id === editingMapping.mondayColumnId) || null
    : null

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
        <p className="text-muted-foreground">Proyecto no encontrado</p>
      </div>
    )
  }

  const hasChanges =
    name !== project.name ||
    boardId !== project.mondayBoardId ||
    boardName !== project.mondayBoardName ||
    JSON.stringify(fieldMappings) !== JSON.stringify(project.mondayFieldMappings || []) ||
    mondayToken !== (project.mondayToken || '') ||
    githubToken !== (project.githubToken || '') ||
    JSON.stringify(syncRepos) !== JSON.stringify(project.syncRepos || []) ||
    repoPath !== (project.repoPath || '')

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h2 className="text-xl font-semibold">Configuración del Proyecto</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Configura las integraciones con Monday.com y GitHub para este proyecto.
        </p>
      </div>

      {/* Información básica */}
      <section className="space-y-4">
        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
          Información Básica
        </h3>

        <div className="space-y-2">
          <label className="text-sm font-medium">Nombre del proyecto</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>

        <RepoPathEditor
          value={repoPath}
          onChange={setRepoPath}
          hasSyncedRepos={syncRepos.some((r) => r.enabled)}
        />
      </section>

      {/* Monday.com */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
            Monday.com
          </h3>
          {connectionResult && (
            <div className="flex items-center gap-2 text-xs">
              {connectionResult.success ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <span className="text-green-600">
                    Conectado como {connectionResult.user?.name}
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-destructive" />
                  <span className="text-destructive">
                    {connectionResult.error || 'Sin conexión'}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">API Token</label>
          <input
            type="password"
            value={mondayToken}
            onChange={(e) => setMondayToken(e.target.value)}
            placeholder="Ingresa tu API token de Monday.com"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <p className="text-xs text-muted-foreground">
            Obtén tu token en Monday.com → Administración → API
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Tablero de Monday</label>
          <BoardSelector
            value={boardId}
            onChange={handleBoardChange}
            disabled={!connectionResult?.success}
            token={mondayToken || undefined}
          />
          {boardName && (
            <p className="text-xs text-muted-foreground">
              Tablero seleccionado: <strong>{boardName}</strong>
            </p>
          )}
        </div>

        {boardId && connectionResult?.success && (
          <div className="pt-4">
            <ColumnMappingEditor
              boardId={boardId}
              mappings={fieldMappings}
              classifiers={classifiers}
              onChange={setFieldMappings}
              onEditValueMapping={setEditingMapping}
            />
          </div>
        )}
      </section>

      {/* GitHub */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
            GitHub
          </h3>
          {githubConnectionResult && (
            <div className="flex items-center gap-2 text-xs">
              {githubConnectionResult.success ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <span className="text-green-600">
                    Conectado como @{githubConnectionResult.user?.login}
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-destructive" />
                  <span className="text-destructive">
                    {githubConnectionResult.error || 'Sin conexión'}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Personal Access Token</label>
          <input
            type="password"
            value={githubToken}
            onChange={(e) => setGithubToken(e.target.value)}
            placeholder="Ingresa tu Personal Access Token de GitHub"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <p className="text-xs text-muted-foreground">
            Genera un token en GitHub → Settings → Developer settings → Personal access tokens
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Repositorios</label>
          <MultiRepoSelector
            projectId={projectId}
            value={syncRepos}
            onChange={setSyncRepos}
            disabled={!githubConnectionResult?.success}
            token={githubToken || undefined}
          />
          <p className="text-xs text-muted-foreground">
            Agrega los repositorios de GitHub a sincronizar. Cada repositorio puede tener su propia
            rama. Usa el botón "Sync" para clonar o actualizar cada repo localmente en{' '}
            <code className="bg-muted px-1 rounded">~/.sync-tools/repos/</code>
          </p>
        </div>
      </section>

      {/* Botón guardar */}
      <div className="flex items-center gap-4 pt-4 border-t border-border">
        <Button onClick={handleSave} disabled={saving || !hasChanges}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              Guardando...
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              Guardar cambios
            </>
          )}
        </Button>

        {saveSuccess && (
          <span className="flex items-center gap-1 text-sm text-green-600">
            <CheckCircle2 className="h-4 w-4" />
            Guardado
          </span>
        )}

        {saveError && (
          <span className="flex items-center gap-1 text-sm text-destructive">
            <AlertCircle className="h-4 w-4" />
            {saveError}
          </span>
        )}
      </div>

      {/* Dialog de mapeo de valores */}
      {editingMapping && (
        <ValueMappingEditor
          open={!!editingMapping}
          onOpenChange={(open) => !open && setEditingMapping(null)}
          mapping={editingMapping}
          column={editingColumn}
          onSave={handleValueMappingSave}
        />
      )}
    </div>
  )
}
