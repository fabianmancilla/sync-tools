import { useEffect, useState, lazy, Suspense } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  FolderGit2,
  GraduationCap,
  Plus,
  ToggleLeft,
  ToggleRight,
  Trash2,
  FolderOpen,
  ChevronRight,
  GitBranch,
  Network,
  Activity,
  MoreVertical,
} from 'lucide-react'
import { toast } from 'sonner'
import { useProjectStore } from '../../store/project.store'
import { useChecklistStore } from '../../store/checklist.store'
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  Input,
  Label,
} from '../../components/ui'
import { Switch } from '../../components/ui/switch'
const WelcomeDialog = lazy(() =>
  import('../../components/welcome-dialog').then((m) => ({ default: m.WelcomeDialog }))
)
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import type { ProjectSummary } from '../../../../shared/types/project.types'
import type { AppSettings } from '../../../../shared/types/settings.types'

export function ProjectsPage() {
  const navigate = useNavigate()
  const projects = useProjectStore((s) => s.projects)
  const loading = useProjectStore((s) => s.loading)
  const error = useProjectStore((s) => s.error)
  const fetchProjects = useProjectStore((s) => s.fetchProjects)
  const createProject = useProjectStore((s) => s.createProject)
  const deleteProject = useProjectStore((s) => s.deleteProject)
  const toggleProjectStatus = useProjectStore((s) => s.toggleProjectStatus)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)
  const [showWelcome, setShowWelcome] = useState(false)
  const [creatingTutorial, setCreatingTutorial] = useState(false)
  const [tutorialProjectId, setTutorialProjectId] = useState<string | null>(null)

  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  // Cargar settings para detectar first-run y proyecto tutorial
  useEffect(() => {
    async function loadSettings() {
      try {
        const settings = await window.api.invoke<AppSettings>('settings:get')
        setTutorialProjectId(settings.tutorialProjectId ?? null)
        if (!settings.hasSeenWelcome && projects.length === 0 && !loading) {
          setShowWelcome(true)
        }
      } catch {
        // Settings no disponibles, no mostrar welcome
      }
    }
    loadSettings()
  }, [projects.length, loading])

  const handleCreateTutorial = async () => {
    setCreatingTutorial(true)
    try {
      const result = await window.api.invoke<{
        success: boolean
        projectId?: string
        error?: string
      }>('tutorial:create')
      if (result?.success && result.projectId) {
        useChecklistStore.getState().completeStep('create-project')
        await fetchProjects()
        setShowWelcome(false)
        navigate(`/projects/${result.projectId}/features`)
      } else {
        toast.error(result?.error || 'Error al crear proyecto de ejemplo')
      }
    } catch {
      toast.error('Error al crear proyecto de ejemplo')
    } finally {
      setCreatingTutorial(false)
    }
  }

  const markWelcomeSeen = async () => {
    await window.api.invoke('settings:set', { hasSeenWelcome: true })
  }

  const handleWelcomeBlank = async () => {
    await markWelcomeSeen()
    setShowWelcome(false)
    setIsCreateDialogOpen(true)
  }

  const handleWelcomeImport = async () => {
    await markWelcomeSeen()
    setShowWelcome(false)
    setIsCreateDialogOpen(true)
  }

  const handleWelcomeSkip = async () => {
    await markWelcomeSeen()
    setShowWelcome(false)
  }

  const handleProjectClick = (id: string) => {
    navigate(`/projects/${id}`)
  }

  const handleCreateProject = async (data: { name: string; repoPath?: string }) => {
    const result = await createProject(data)
    if (result) {
      useChecklistStore.getState().completeStep('create-project')
      setIsCreateDialogOpen(false)
      navigate(`/projects/${result.id}/settings`)
    }
  }

  const handleDelete = async (id: string) => {
    if (tutorialProjectId === id) {
      setTutorialProjectId(null)
    }
    await deleteProject(id)
    setDeleteConfirm(null)
  }

  const handleToggle = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    await toggleProjectStatus(id)
  }

  if (loading && projects.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner />
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Proyectos</h1>
          <p className="text-muted-foreground mt-1">Gestiona tus repositorios y documentación</p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)} className="shadow-md">
          <Plus className="w-4 h-4 mr-1" />
          Nuevo Proyecto
        </Button>
      </div>

      {error && <ErrorBanner message={error} variant="banner" />}

      {projects.length === 0 ? (
        showWelcome ? null : (
          <div className="bg-card/50 border border-border/60 border-dashed rounded-xl p-12 shadow-sm text-center max-w-lg mx-auto mt-12">
            <EmptyState
              icon={FolderGit2}
              title="Sin proyectos"
              description="Crea tu primer proyecto para comenzar a mapear tu software"
              action={{ label: 'Crear Proyecto', onClick: () => setIsCreateDialogOpen(true) }}
              size="lg"
            />
          </div>
        )
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              isTutorial={tutorialProjectId === project.id}
              onClick={() => handleProjectClick(project.id)}
              onToggle={(e) => handleToggle(project.id, e)}
              onDelete={(e) => {
                e.stopPropagation()
                setDeleteConfirm(project.id)
              }}
            />
          ))}
        </div>
      )}

      {/* Welcome Dialog (first run) */}
      <Suspense fallback={null}>
        <WelcomeDialog
          open={showWelcome}
          onCreateTutorial={handleCreateTutorial}
          onCreateBlank={handleWelcomeBlank}
          onImportCsv={handleWelcomeImport}
          onSkip={handleWelcomeSkip}
          loading={creatingTutorial}
        />
      </Suspense>

      {/* Create Project Dialog */}
      <CreateProjectDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        onSubmit={handleCreateProject}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar Proyecto</DialogTitle>
            <DialogDescription>
              Se eliminarán todas las features, mapeos e historial asociado. Esta acción no se puede
              deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteConfirm && handleDelete(deleteConfirm)}
            >
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

interface ProjectCardProps {
  project: ProjectSummary
  isTutorial?: boolean
  onClick: () => void
  onToggle: (e: React.MouseEvent) => void
  onDelete: (e: React.MouseEvent) => void
}

function ProjectCard({ project, isTutorial, onClick, onToggle, onDelete }: ProjectCardProps) {
  const isActive = project.status === 'active'

  const statusColors = {
    active: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
    paused: 'text-muted-foreground bg-muted border-border',
    error: 'text-red-500 bg-red-500/10 border-red-500/20',
    unconfigured: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
  }

  const statusLabel = {
    active: 'Activo',
    paused: 'Pausado',
    error: 'Error',
    unconfigured: 'Configurar'
  }

  return (
    <div
      className="group relative bg-card/50 hover:bg-card border border-border/50 hover:border-primary/20 rounded-xl p-5 cursor-pointer shadow-sm hover:shadow-md transition-all duration-300"
      onClick={onClick}
    >
      {/* Top Row: Icon + Status + Actions */}
      <div className="flex items-start justify-between mb-4">
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary/10 to-transparent border border-primary/10 flex items-center justify-center shrink-0">
          {isTutorial ? (
            <GraduationCap className="w-5 h-5 text-primary" />
          ) : (
            <FolderGit2 className="w-5 h-5 text-primary" />
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className={`text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-full border ${statusColors[project.status]}`}>
            {statusLabel[project.status]}
          </span>

          {/* Quick Actions (Hover only) */}
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity -mr-2">
            <button
              className="p-1.5 hover:bg-accent rounded-md transition-colors text-muted-foreground hover:text-foreground"
              title={isActive ? 'Pausar' : 'Activar'}
              onClick={onToggle}
            >
              {isActive ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
            </button>
            <button
              className="p-1.5 hover:bg-destructive/10 hover:text-destructive rounded-md transition-colors text-muted-foreground"
              title="Eliminar"
              onClick={onDelete}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="space-y-1 mb-6">
        <h3 className="font-bold text-lg text-foreground tracking-tight leading-none group-hover:text-primary transition-colors">
          {project.name}
        </h3>
        <p className="text-xs text-muted-foreground font-mono truncate flex items-center gap-1.5">
          <GitBranch className="w-3 h-3 opacity-50" />
          {project.repoPath ? project.repoPath.split('/').pop() : 'Sin repositorio'}
        </p>
      </div>

      {/* Footer Stats */}
      <div className="pt-4 border-t border-border/40 grid grid-cols-3 gap-2">
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] uppercase text-muted-foreground font-medium tracking-wider">Mapa</span>
          <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground/80">
            <Network className="w-3.5 h-3.5 opacity-70" />
            {project.featuresCount}
          </div>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] uppercase text-muted-foreground font-medium tracking-wider">Mapeos</span>
          <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground/80">
            <ChevronRight className="w-3.5 h-3.5 opacity-70" />
            {project.mappingsCount}
          </div>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] uppercase text-muted-foreground font-medium tracking-wider">Sync</span>
          <div className="text-xs font-medium text-muted-foreground/80 truncate mt-0.5" title={project.lastSync ? new Date(project.lastSync).toLocaleString() : 'Nunca'}>
            {project.lastSync
              ? formatDistanceToNow(new Date(project.lastSync), { addSuffix: true, locale: es }).replace('alrededor de ', '')
              : 'Nunca'}
          </div>
        </div>
      </div>

    </div>
  )
}

interface CreateProjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (data: { name: string; repoPath?: string }) => Promise<void>
}

function CreateProjectDialog({ open, onOpenChange, onSubmit }: CreateProjectDialogProps) {
  const [name, setName] = useState('')
  const [repoPath, setRepoPath] = useState('')
  const [withRepo, setWithRepo] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleBrowse = async () => {
    try {
      const result = (await window.api.invoke('system:selectFolder')) as {
        canceled: boolean
        path?: string
      }
      if (!result.canceled && result.path) {
        setRepoPath(result.path)
        if (!name) {
          const folderName = result.path.split('/').pop() || result.path.split('\\').pop() || ''
          setName(folderName)
        }
      }
    } catch (_err) {
      setError('Error al seleccionar carpeta')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      await onSubmit({
        name,
        repoPath: withRepo ? repoPath : undefined,
      })
      setName('')
      setRepoPath('')
      setWithRepo(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear proyecto')
    } finally {
      setLoading(false)
    }
  }

  const canSubmit = name && (withRepo ? repoPath : true)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nuevo Proyecto</DialogTitle>
          <DialogDescription>
            Crea un proyecto y configura las integraciones después en Settings
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <ErrorBanner message={error} />}

          <div className="space-y-2">
            <Label htmlFor="name">Nombre del proyecto</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Mi Proyecto"
              required
            />
          </div>

          <div className="flex items-center gap-3 py-2">
            <Switch id="withRepo" checked={withRepo} onCheckedChange={setWithRepo} />
            <Label htmlFor="withRepo" className="cursor-pointer">
              Vincular a repositorio Git
            </Label>
          </div>

          {withRepo && (
            <div className="space-y-2">
              <Label htmlFor="repoPath">Ruta del repositorio</Label>
              <div className="flex gap-2">
                <Input
                  id="repoPath"
                  value={repoPath}
                  onChange={(e) => setRepoPath(e.target.value)}
                  placeholder="/ruta/al/repositorio"
                  className="flex-1"
                  required={withRepo}
                />
                <Button type="button" variant="outline" onClick={handleBrowse}>
                  <FolderOpen className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}

          {!withRepo && (
            <div className="bg-muted/50 rounded-lg p-3 text-sm text-muted-foreground">
              El proyecto se creará sin repositorio. Podrás definir features manualmente.
            </div>
          )}

          <div className="bg-muted/30 border border-border rounded-lg p-3 text-sm text-muted-foreground">
            Configura Monday.com y GitHub en la página de Settings del proyecto.
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading || !canSubmit}>
              {loading ? (
                <>
                  <LoadingSpinner size="sm" />
                  Creando...
                </>
              ) : (
                'Crear'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
