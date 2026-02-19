import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  FolderGit2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Play,
  Network,
  RefreshCw,
  Clock,
  GitBranch,
  FileText,
  FileBarChart,
  Wand2,
  Pencil,
  Check,
  X,
  ChevronRight,
  Layout,
  ArrowRight,
} from 'lucide-react'
import { useProjectContext } from '../../hooks/use-project-context'
import { useProjectStats } from '../../hooks/use-projects'
import { useProjectStore } from '../../store/project.store'
import { usePipeline } from '../../hooks/use-pipeline'
import { Button } from '../../components/ui'
import { Textarea } from '../../components/ui/textarea'
import { ActivityFeed } from '../../components/activity'
import { ExportButton } from '../../components/features'
const ExecutiveSummaryDialog = lazy(() =>
  import('../../components/executive-summary/executive-summary-dialog').then((m) => ({
    default: m.ExecutiveSummaryDialog,
  }))
)
import { FolderSection } from '../../components/project-folder'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'

export function ProjectOverviewPage() {
  const navigate = useNavigate()
  const { project, projectId, isLoading } = useProjectContext()
  const { fetchProject } = useProjectStore()
  const { stats, loading: _statsLoading } = useProjectStats(projectId)
  const { run, isRunning } = usePipeline()
  const [summary, setSummary] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generateError, setGenerateError] = useState<string | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [showExecSummary, setShowExecSummary] = useState(false)
  const [isAIConfigured, setIsAIConfigured] = useState(false)

  useEffect(() => {
    setSummary(project?.description ?? null)
  }, [project?.description])

  useEffect(() => {
    window.api
      .invoke(IPC_CHANNELS.AI_GET_CONFIG)
      .then((raw: unknown) => {
        const config = raw as Record<string, unknown> | null
        setIsAIConfigured(!!config?.activeProvider && config.activeProvider !== 'none')
      })
      .catch(() => { })
  }, [])

  const streamBufferRef = useRef('')
  const generationRef = useRef(0)

  // Invalidate pending generations on unmount
  useEffect(() => {
    return () => {
      generationRef.current++
    }
  }, [])

  const handleGenerateSummary = useCallback(async () => {
    if (!projectId) return
    const generationId = ++generationRef.current
    setIsGenerating(true)
    setIsEditing(false)
    setGenerateError(null)
    streamBufferRef.current = ''
    setSummary('')

    const cleanup = window.api.on(IPC_CHANNELS.PROJECT_SUMMARY_CHUNK, (chunk: unknown) => {
      if (generationRef.current !== generationId) return
      streamBufferRef.current += chunk as string
      setSummary(streamBufferRef.current)
    })

    try {
      const result = await window.api.invoke<{
        success: boolean
        summary?: string
        error?: string
      }>(IPC_CHANNELS.PROJECT_GENERATE_SUMMARY, projectId, { stream: true })
      if (generationRef.current !== generationId) return
      if (result?.success && result.summary) {
        setSummary(result.summary)
      } else if (!result?.success) {
        setGenerateError(result?.error || 'Error al generar resumen')
        // Preserve partial text if chunks arrived before error
        if (!streamBufferRef.current) {
          setSummary(null)
        }
      }
    } catch (err) {
      if (generationRef.current !== generationId) return
      setGenerateError(err instanceof Error ? err.message : 'Error inesperado')
      if (!streamBufferRef.current) {
        setSummary(null)
      }
    } finally {
      cleanup()
      if (generationRef.current === generationId) {
        setIsGenerating(false)
      }
    }
  }, [projectId])

  const startEdit = useCallback(() => {
    if (isGenerating) return
    setEditValue(summary || '')
    setIsEditing(true)
  }, [summary, isGenerating])

  const saveEdit = useCallback(async () => {
    if (!projectId) return
    const trimmed = editValue.trim()
    setIsSaving(true)
    try {
      await window.api.invoke('project:update', projectId, { description: trimmed || null })
      setSummary(trimmed || null)
      setIsEditing(false)
    } catch (err) {
      setGenerateError(err instanceof Error ? err.message : 'Error al guardar')
    } finally {
      setIsSaving(false)
    }
  }, [projectId, editValue])

  const cancelEdit = useCallback(() => {
    setIsEditing(false)
    setEditValue('')
  }, [])

  const handleFolderChanged = useCallback(
    (_newPath: string) => {
      if (projectId) fetchProject(projectId)
    },
    [projectId, fetchProject]
  )

  if (isLoading || !project) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const handleRunSync = async () => {
    if (projectId) {
      await run(projectId, true)
    }
  }

  const statusColors = {
    active: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:text-emerald-400',
    paused: 'bg-muted text-muted-foreground border-border',
    error: 'bg-red-500/10 text-red-600 border-red-500/20 dark:text-red-400',
    unconfigured:
      'bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-400',
  }

  const statusLabels = {
    active: 'Activo',
    paused: 'Pausado',
    error: 'Error',
    unconfigured: 'Sin configurar',
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-10">
      {/* Pending Actions Alert */}
      {stats?.pendingActions && stats.pendingActions > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg p-3 flex items-center justify-between animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-500" />
            <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
              {stats.pendingActions} acci{stats.pendingActions !== 1 ? 'ones' : 'ón'} pendiente
              {stats.pendingActions !== 1 ? 's' : ''} requieren tu revisión.
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-amber-700 hover:text-amber-800 hover:bg-amber-100 dark:text-amber-400 dark:hover:bg-amber-900/50 h-7"
            onClick={() => navigate(`/projects/${projectId}/review`)}
          >
            Revisar <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
          </Button>
        </div>
      )}

      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
        <div className="flex items-start gap-5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/5 to-primary/10 border border-primary/10 flex items-center justify-center shadow-sm">
            <FolderGit2 className="w-7 h-7 text-primary/80" />
          </div>
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-3xl font-bold tracking-tight text-foreground">{project.name}</h1>
              <span
                className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-full border ${statusColors[project.status]}`}
              >
                {statusLabels[project.status]}
              </span>
            </div>
            <p className="text-muted-foreground font-mono text-xs flex items-center gap-1.5">
              <GitBranch className="w-3 h-3 opacity-50" />
              {project.repoPath || 'Sin repositorio vinculado'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setShowExecSummary(true)} className="text-muted-foreground">
            <FileBarChart className="w-4 h-4 mr-2" />
            Reporte
          </Button>
          <ExportButton projectId={projectId!} projectName={project.name} />
          <div className="w-px h-6 bg-border/50 mx-1" />
          <Button
            onClick={handleRunSync}
            disabled={isRunning || project.status !== 'active'}
            className="shadow-sm font-medium"
          >
            {isRunning ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Sincronizando
              </>
            ) : (
              <>
                <Play className="w-4 h-4 mr-2 fill-current" />
                Sincronizar
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Main Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column (Main Content) */}
        <div className="lg:col-span-2 space-y-8">

          {/* Stats Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border/40 rounded-xl overflow-hidden shadow-xs border border-border/40">
            <StatItem
              icon={Network}
              label="Elementos"
              value={stats?.featuresCount?.toString() || '0'}
            />
            <StatItem
              icon={GitBranch}
              label="Mapeos"
              value={stats?.mappingsCount?.toString() || '0'}
            />
            <StatItem
              icon={Activity}
              label="Commits"
              value={stats?.commitsTracked?.toString() || '0'}
            />
            <StatItem
              icon={Clock}
              label="Última Sincronización"
              value={
                project.lastSync
                  ? formatDistanceToNow(new Date(project.lastSync), { addSuffix: false, locale: es }).replace('alrededor de ', '')
                  : '—'
              }
              valueClassName="text-base"
            />
          </div>

          {/* About Project (Paper Style) */}
          <section className="group relative">
            <div className="absolute -inset-2 bg-gradient-to-b from-muted/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity rounded-xl -z-10" />
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary/70" />
                Acerca del Proyecto
              </h2>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs opacity-0 group-hover:opacity-100 transition-all duration-300"
                onClick={handleGenerateSummary}
                disabled={isGenerating || isEditing}
              >
                {isGenerating ? (
                  <Loader2 className="w-3 h-3 mr-1.5 animate-spin" />
                ) : (
                  <Wand2 className="w-3 h-3 mr-1.5" />
                )}
                {summary ? 'Mejorar con IA' : 'Generar'}
              </Button>
            </div>

            <div className="bg-card/50 backdrop-blur-sm border border-border/40 shadow-sm rounded-xl p-6 relative overflow-hidden">
              {/* Paper texture overlay could go here */}

              {generateError && (
                <div className="mb-4 p-3 bg-red-500/5 border border-red-500/10 rounded-md text-xs text-red-600 dark:text-red-400">
                  {generateError}
                </div>
              )}

              {isEditing ? (
                <div className="relative">
                  <Textarea
                    autoFocus
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') cancelEdit()
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) saveEdit()
                    }}
                    placeholder="Describe el propósito y alcance de este proyecto..."
                    className="min-h-[160px] p-4 text-base leading-relaxed border-0 focus-visible:ring-0 bg-transparent resize-none shadow-none"
                  />
                  <div className="absolute bottom-2 right-2 flex items-center gap-1 bg-background/80 backdrop-blur border border-border rounded-md p-1">
                    <Button size="icon" variant="ghost" className="h-6 w-6" onClick={saveEdit} disabled={isSaving}>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-6 w-6" onClick={cancelEdit}>
                      <X className="w-3.5 h-3.5 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
              ) : summary ? (
                <div
                  className="prose prose-sm dark:prose-invert max-w-none text-muted-foreground/90 leading-relaxed cursor-text"
                  onClick={startEdit}
                >
                  <p className="whitespace-pre-line">{summary}</p>
                </div>
              ) : (
                <div
                  className="flex flex-col items-center justify-center py-12 text-muted-foreground/50 border-2 border-dashed border-border/40 rounded-lg hover:border-border/80 hover:bg-muted/10 transition-all cursor-pointer"
                  onClick={startEdit}
                >
                  <FileText className="w-10 h-10 mb-3 opacity-20" />
                  <p className="text-sm font-medium">Sin descripción</p>
                  <p className="text-xs">Escribe un resumen o genéralo con IA</p>
                </div>
              )}
            </div>
          </section>

          {/* Detailed Activity Feed */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary/70" />
                Actividad Reciente
              </h2>
            </div>
            <ActivityFeed
              projectId={projectId}
              projectName={project?.name}
              maxItems={5}
              onNavigateToFeature={(featureId) =>
                navigate(`/projects/${projectId}/features`, { state: { selectedFeatureId: featureId } })
              }
            />
          </div>

        </div>

        {/* Right Column (Sidebar) */}
        <div className="space-y-8">

          {/* Quick Actions (Vertical List) */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3 px-1">Acciones Rápidas</h3>
            <div className="space-y-2">
              <SidebarAction
                icon={Network}
                title="Mapa del Proyecto"
                desc="Gestión de estructura"
                onClick={() => navigate(`/projects/${projectId}/features`)}
              />
              <SidebarAction
                icon={RefreshCw}
                title="Sincronización"
                desc="Pipeline de datos"
                onClick={() => navigate(`/projects/${projectId}/sync`)}
              />
              <SidebarAction
                icon={CheckCircle2}
                title="Revisión"
                desc="Aprobación de cambios"
                onClick={() => navigate(`/projects/${projectId}/review`)}
              />
            </div>
          </section>

          {/* Project Folder Widget */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3 px-1">Recursos</h3>
            {projectId && (
              <FolderSection
                projectId={projectId}
                projectName={project.name}
                folderPath={project.folderPath ?? null}
                isAIConfigured={isAIConfigured}
                onFolderChanged={handleFolderChanged}
              />
            )}
          </section>

        </div>
      </div>

      <Suspense fallback={null}>
        <ExecutiveSummaryDialog
          open={showExecSummary}
          onOpenChange={setShowExecSummary}
          projectId={projectId!}
          projectName={project.name}
          isAIConfigured={isAIConfigured}
        />
      </Suspense>
    </div>
  )
}

function StatItem({ icon: Icon, label, value, valueClassName }: { icon: any, label: string, value: string, valueClassName?: string }) {
  return (
    <div className="bg-card p-4 flex flex-col items-center justify-center text-center hover:bg-muted/30 transition-colors">
      <div className="mb-2 p-1.5 rounded-full bg-primary/5 text-primary/60">
        <Icon className="w-4 h-4" />
      </div>
      <span className="text-2xl font-bold tracking-tight text-foreground block mb-0.5 line-clamp-1">{value}</span>
      <span className="text-[10px] uppercase tracking-wider font-medium text-muted-foreground">{label}</span>
    </div>
  )
}

function SidebarAction({ icon: Icon, title, desc, onClick }: { icon: any, title: string, desc: string, onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full group flex items-center justify-between p-3 rounded-lg border border-border/40 bg-card hover:border-primary/20 hover:bg-accent/50 hover:shadow-sm transition-all duration-200 text-left"
    >
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-md bg-muted/50 flex items-center justify-center group-hover:bg-primary/10 group-hover:text-primary transition-colors">
          <Icon className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
        </div>
        <div>
          <div className="font-medium text-sm text-foreground">{title}</div>
          <div className="text-xs text-muted-foreground">{desc}</div>
        </div>
      </div>
      <ChevronRight className="w-4 h-4 text-muted-foreground/30 group-hover:text-primary/50 group-hover:translate-x-0.5 transition-all" />
    </button>
  )
}
