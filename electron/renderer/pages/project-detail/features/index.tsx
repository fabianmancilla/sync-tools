import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useDeferredValue,
  useRef,
  lazy,
  Suspense,
} from 'react'
import { toast } from 'sonner'
import {
  Plus,
  RefreshCw,
  GitCommit,
  TrendingUp,
  Clock,
  Link2,
  ChevronLeft,
  ChevronRight,
  Upload,
  Split,
  List,
  Columns3,
  BarChart3,
  Search,
  X,
  CheckCircle2,
  PauseCircle,
  CheckSquare,
  Square,
  Trash2,
  FileSpreadsheet,
  FileJson2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '../../../components/ui/alert-dialog'
import {
  FeatureCard,
  MondayLinkDialog,
  CommitPreview,
  FeatureDetailPanel,
  NatureLupa,
  ProjectDashboard,
  KanbanBoard,
  ExportButton,
  MillerColumns,
} from '../../../components/features'

const CreateFeatureDialog = lazy(() =>
  import('../../../components/features/create-feature-dialog').then((m) => ({
    default: m.CreateFeatureDialog,
  }))
)
const ImportFeaturesDialog = lazy(() =>
  import('../../../components/features/import-features-dialog').then((m) => ({
    default: m.ImportFeaturesDialog,
  }))
)
const DecompositionDialog = lazy(() =>
  import('../../../components/features/decomposition-dialog').then((m) => ({
    default: m.DecompositionDialog,
  }))
)
const FeatureBriefDialog = lazy(() =>
  import('../../../components/features/feature-brief-dialog').then((m) => ({
    default: m.FeatureBriefDialog,
  }))
)
import { SegmentedControl, type SegmentedControlOption } from '../../../components/ui'
import {
  useFeatureList,
  useFeatureOperations,
  useFeatureMatchPreview,
  useFeatureCommits,
} from '../../../hooks/use-features'
import { useProjectContext } from '../../../hooks/use-project-context'
import { useUndoStack } from '../../../hooks/use-undo-stack'
import { useHotkey } from '../../../hooks/use-hotkey'
import { useMillerNavigation } from '../../../hooks/use-miller-navigation'
import { useNatureDiscovery } from '../../../hooks/use-nature-discovery'
import { useCommentCounts } from '../../../hooks/use-comments'
import { useViewMode } from '../../../hooks/use-view-mode'
import { useRiskAnalysis } from '../../../hooks/use-risk-analysis'
import { useDependencyAnalysis } from '../../../hooks/use-dependency-analysis'
import { cn } from '../../../lib/utils'
import {
  buildFeatureTree,
  buildStructuralTree,
  filterTree,
  getAncestorIds,
  findNodeInTree,
} from '../../../lib/feature-tree'
import { computeAggregateProgress } from '../../../../../shared/lib/aggregate-progress'
import { useCopilotStore } from '../../../store/copilot.store'
import { useChecklistStore } from '../../../store/checklist.store'
import { OnboardingTooltip } from '../../../components/onboarding'
import { commandRegistry, type Command } from '../../../lib/command-registry'
import { IPC_CHANNELS } from '../../../../../shared/constants/ipc-channels'
import type { ExportFormat, ExportProjectResult } from '../../../../../shared/types/export.types'
import type { GapIssue } from '../../../../../shared/types/gap-analysis.types'
import type { CopilotDataChangedPayload } from '../../../../../shared/types/copilot.types'
import type { AppSettings } from '../../../../../shared/types/settings.types'
import type {
  LocalFeature,
  LocalFeatureCreateParams,
  LocalFeatureUpdateParams,
  FeatureStatus,
} from '../../../../../shared/types/feature.types'
import { VIEW_MODES, type ViewMode } from '../../../../../shared/constants/views.constants'

type TabId = 'edit' | 'progress'

export function FeaturesPage() {
  const { project, projectId } = useProjectContext()
  const [activeTab, setActiveTab] = useState<TabId>('edit')

  if (!project || !projectId) {
    return null
  }

  return (
    <div className="flex flex-col gap-6 h-[calc(100vh-5rem)] xl:h-[calc(100vh-6rem)] overflow-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Mapa del Proyecto</h1>
          <p className="text-muted-foreground">Gestiona la estructura del proyecto</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-border">
        <div className="flex gap-4" role="tablist">
          <TabButton active={activeTab === 'edit'} onClick={() => setActiveTab('edit')}>
            Edición
          </TabButton>
          <TabButton active={activeTab === 'progress'} onClick={() => setActiveTab('progress')}>
            Progreso
          </TabButton>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'edit' ? (
        <EditTab projectId={projectId} project={project} />
      ) : (
        <ProgressTab projectId={projectId} project={project} />
      )}
    </div>
  )
}

interface TabButtonProps {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}

function TabButton({ active, onClick, children }: TabButtonProps) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        'px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-t-sm',
        active
          ? 'border-primary text-primary'
          : 'border-transparent text-muted-foreground hover:text-foreground'
      )}
    >
      {children}
    </button>
  )
}

interface TabProps {
  projectId: string
  project: { name: string; mondayBoardId: string | null; mondayToken?: string | null }
}

function EditTab({ projectId, project }: TabProps) {
  const { features, loading, refresh } = useFeatureList(projectId)
  const { preview, refresh: refreshPreview } = useFeatureMatchPreview(projectId)
  const {
    createFeature,
    updateFeature,
    deleteFeature,
    moveFeature,
    linkToMonday,
    unlinkFromMonday,
    analyzeAIProgress,
    creating,
    deleting,
    linking,
  } = useFeatureOperations()

  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [createDialogParent, setCreateDialogParent] = useState<{
    id: string
    name: string
    depth: number
  } | null>(null)
  const [showImportDialog, setShowImportDialog] = useState(false)
  const [showLinkDialog, setShowLinkDialog] = useState(false)
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(null)
  const [linkingFeature, setLinkingFeature] = useState<LocalFeature | null>(null)
  const [decomposingFeature, setDecomposingFeature] = useState<LocalFeature | null>(null)
  const [briefFeatureId, setBriefFeatureId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const { viewMode, setViewMode } = useViewMode(projectId)
  const [_expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set())
  const [searchQuery, setSearchQuery] = useState('')
  const deferredSearch = useDeferredValue(searchQuery)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const treePanelRef = useRef<HTMLDivElement>(null)
  const detailPanelRef = useRef<HTMLDivElement>(null)
  const [analyzingFeatureId, setAnalyzingFeatureId] = useState<string | null>(null)
  const [bulkMode, setBulkMode] = useState(false)
  const [bulkSelected, setBulkSelected] = useState<Set<string>>(new Set())
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [showBulkDeleteDialog, setShowBulkDeleteDialog] = useState(false)
  const { counts: commentCounts } = useCommentCounts(projectId)
  const { riskScoreMap: _riskScoreMap } = useRiskAnalysis(projectId)
  const { dependencyMap } = useDependencyAnalysis(projectId)

  // Mapa de iconos para vistas (resolver strings de constants a componentes)
  const VIEW_ICONS: Record<ViewMode, LucideIcon> = useMemo(
    () => ({
      hierarchical: Split,
      flat: List,
      kanban: Columns3,
      dashboard: BarChart3,
    }),
    []
  )

  const viewOptions = useMemo<SegmentedControlOption<ViewMode>[]>(
    () => VIEW_MODES.map((v) => ({ value: v.key, label: v.label, icon: VIEW_ICONS[v.key] })),
    [VIEW_ICONS]
  )

  // Nature discovery (divulgación progresiva)
  const [unlockAllGlobal, setUnlockAllGlobal] = useState(false)
  useEffect(() => {
    window.api.invoke<AppSettings>(IPC_CHANNELS.SETTINGS_GET).then((s) => {
      setUnlockAllGlobal(s.unlockAllNatures ?? false)
    })
  }, [])
  const { availableNatures, unlockAll: unlockAllNatures } = useNatureDiscovery(
    projectId,
    features.length,
    unlockAllGlobal
  )

  // Refresh when copilot modifies data
  useEffect(() => {
    const cleanup = window.api.on(IPC_CHANNELS.COPILOT_DATA_CHANGED, (...args: unknown[]) => {
      const payload = args[0] as CopilotDataChangedPayload
      if (payload.projectId === projectId) {
        refresh()
      }
    })
    return cleanup
  }, [projectId, refresh])

  // Copilot integration
  const setCopilotFeature = useCopilotStore((s) => s.setSelectedFeatureId)
  const copilotOpen = useCopilotStore((s) => s.open)
  const copilotSendMessage = useCopilotStore((s) => s.sendMessage)
  const copilotDefaultModel = useCopilotStore((s) => s.defaultModel)
  const isAIConfigured = !!copilotDefaultModel

  const handleCopilotAction = useCallback(
    (prompt: string) => {
      // Force-sync selectedFeatureId to copilot store before sending (avoids useEffect race condition)
      setCopilotFeature(selectedFeatureId)
      copilotOpen()
      copilotSendMessage(projectId, prompt)
    },
    [projectId, copilotOpen, copilotSendMessage, selectedFeatureId, setCopilotFeature]
  )

  // Sync selected feature to copilot store
  useEffect(() => {
    setCopilotFeature(selectedFeatureId)
    return () => setCopilotFeature(null)
  }, [selectedFeatureId, setCopilotFeature])

  // Registrar comandos contextuales en la Command Palette
  useEffect(() => {
    const commands: Command[] = [
      {
        id: 'feature:create',
        label: 'Crear elemento',
        category: 'feature',
        icon: Plus,
        shortcut: '⌘N',
        keywords: ['crear', 'nuevo', 'feature', 'elemento'],
        action: () => {
          setCreateDialogParent(null)
          setShowCreateDialog(true)
        },
      },
      {
        id: 'feature:create-child',
        label: 'Crear sub-elemento',
        category: 'feature',
        icon: Plus,
        keywords: ['crear', 'hijo', 'sub', 'child'],
        action: () => {
          const feature = features.find((f) => f.id === selectedFeatureId)
          if (feature) {
            const depth = features.filter((f) => {
              let current: LocalFeature | undefined = feature
              while (current?.parentFeatureId) {
                if (current.parentFeatureId === f.id) return true
                current = features.find((ff) => ff.id === current!.parentFeatureId)
              }
              return false
            }).length
            setCreateDialogParent({ id: feature.id, name: feature.name, depth })
            setShowCreateDialog(true)
          }
        },
        isAvailable: () => !!selectedFeatureId,
      },
      {
        id: 'feature:import',
        label: 'Importar CSV',
        category: 'feature',
        icon: Upload,
        keywords: ['importar', 'csv', 'import', 'archivo'],
        action: () => setShowImportDialog(true),
      },
      {
        id: 'feature:export-csv',
        label: 'Exportar proyecto como CSV',
        category: 'feature',
        icon: FileSpreadsheet,
        keywords: ['exportar', 'csv', 'export', 'descargar'],
        action: () => handleExport('csv'),
        isAvailable: () => features.length > 0,
      },
      {
        id: 'feature:export-json',
        label: 'Exportar proyecto como JSON',
        category: 'feature',
        icon: FileJson2,
        keywords: ['exportar', 'json', 'export', 'descargar'],
        action: () => handleExport('json'),
        isAvailable: () => features.length > 0,
      },
      // Comandos de cambio de vista generados desde VIEW_MODES
      ...VIEW_MODES.filter((v) => v.key !== viewMode).map((v) => ({
        id: `feature:view-${v.key}`,
        label: `Cambiar a vista ${v.label}`,
        category: 'feature' as const,
        icon: VIEW_ICONS[v.key],
        shortcut: v.shortcutDisplay,
        keywords: ['vista', v.label.toLowerCase(), v.key],
        action: () => setViewMode(v.key),
      })),
    ]

    return commandRegistry.registerMany(commands)
  }, [selectedFeatureId, viewMode, features])

  // Calcular childCounts desde parentFeatureId de las features
  const childCounts = useMemo(() => {
    return features.reduce(
      (acc, f) => {
        if (f.parentFeatureId) {
          acc[f.parentFeatureId] = (acc[f.parentFeatureId] || 0) + 1
        }
        return acc
      },
      {} as Record<string, number>
    )
  }, [features])

  // Mapa de feature id → nombre del padre (para Kanban cards)
  const parentNameMap = useMemo(() => {
    const nameById = new Map(features.map((f) => [f.id, f.name]))
    const map: Record<string, string> = {}
    for (const f of features) {
      if (f.parentFeatureId) {
        const parentName = nameById.get(f.parentFeatureId)
        if (parentName) map[f.id] = parentName
      }
    }
    return map
  }, [features])

  // Filtrar features por búsqueda (usa deferredSearch para no bloquear input)
  const filteredFeatures = useMemo(() => {
    if (!deferredSearch.trim()) return features
    const q = deferredSearch.toLowerCase()
    const matched = new Set<string>()
    features.forEach((f) => {
      const matchesName = f.name.toLowerCase().includes(q)
      const matchesDesc = f.description?.toLowerCase().includes(q)
      const matchesKeywords = f.keywords.some((k) => k.toLowerCase().includes(q))
      if (matchesName || matchesDesc || matchesKeywords) {
        matched.add(f.id)
        // En vista jerárquica, incluir el parent si un child matchea
        if (f.parentFeatureId) matched.add(f.parentFeatureId)
      }
    })
    return features.filter((f) => matched.has(f.id))
  }, [features, deferredSearch])

  // Árbol recursivo + IDs a auto-expandir por búsqueda
  const { featureTree, searchExpandIds } = useMemo(() => {
    const tree = buildFeatureTree(filteredFeatures)
    if (deferredSearch.trim() && viewMode === 'hierarchical') {
      const { expandIds } = filterTree(tree, deferredSearch)
      return { featureTree: tree, searchExpandIds: expandIds }
    }
    return { featureTree: tree, searchExpandIds: new Set<string>() }
  }, [filteredFeatures, deferredSearch, viewMode])

  // Depth del nodo que se está descomponiendo (para adaptar UI del dialog)
  const decomposingDepth = useMemo(() => {
    if (!decomposingFeature) return undefined
    const node = findNodeInTree(featureTree, decomposingFeature.id)
    return node?.depth
  }, [decomposingFeature, featureTree])

  // Árbol estructural: solo nodos con hijos (hojas se ven en la Lupa)
  const structuralTree = useMemo(() => {
    return buildStructuralTree(featureTree)
  }, [featureTree])

  // Miller columns navigation (2-column Finder-style para vista jerarquica)
  const miller = useMillerNavigation(featureTree, features)

  // Sync Miller active feature → selectedFeatureId
  useEffect(() => {
    if (miller.activeFeatureId !== selectedFeatureId) {
      setSelectedFeatureId(miller.activeFeatureId)
    }
  }, [miller.activeFeatureId])

  // Aggregate progress para heatmap
  const aggregateProgressMap = useMemo(() => {
    return computeAggregateProgress(featureTree)
  }, [featureTree])

  // Merge auto-expand IDs solo cuando cambian por búsqueda (flat/legacy tree support)
  useEffect(() => {
    if (searchExpandIds.size > 0) {
      setExpandedNodes((prev) => new Set([...prev, ...searchExpandIds]))
    }
  }, [searchExpandIds])

  const _toggleNode = (nodeId: string) => {
    setExpandedNodes((prev) => {
      const next = new Set(prev)
      if (next.has(nodeId)) next.delete(nodeId)
      else next.add(nodeId)
      return next
    })
  }

  const _expandAllNodes = () => {
    const allIds = new Set<string>()
    const collectIds = (nodes: typeof structuralTree) => {
      for (const n of nodes) {
        if (n.children.length > 0) {
          allIds.add(n.feature.id)
          collectIds(n.children)
        }
      }
    }
    collectIds(structuralTree)
    setExpandedNodes(allIds)
  }

  const _collapseAllNodes = () => {
    setExpandedNodes(new Set())
  }

  const handleNavigateToFeature = useCallback(
    (featureId: string) => {
      setSelectedFeatureId(featureId)
      if (viewMode === 'hierarchical') {
        miller.navigateToNode(featureId)
      } else {
        const ancestorIds = getAncestorIds(features, featureId)
        if (ancestorIds.length > 0) {
          setExpandedNodes((prev) => new Set([...prev, ...ancestorIds]))
        }
      }
    },
    [viewMode, miller.navigateToNode, features]
  )

  useEffect(() => {
    if (projectId && features.length > 0) {
      refreshPreview()
    }
  }, [features.length, projectId])

  const handleCreate = async (params: LocalFeatureCreateParams): Promise<LocalFeature | null> => {
    const result = await createFeature(projectId, params)
    if (result) {
      toast.success('Elemento creado', { description: params.name })
      if (!params.parentFeatureId) {
        useChecklistStore.getState().completeStep('add-module')
      }
      refresh()
      refreshPreview()
      return result
    } else {
      toast.error('Error al crear elemento')
      return null
    }
  }

  const handleEdit = useCallback(
    async (featureId: string, updates: LocalFeatureUpdateParams) => {
      const result = await updateFeature(projectId, featureId, updates)
      if (result) {
        refresh()
        refreshPreview()
      } else {
        toast.error('Error al actualizar')
      }
    },
    [updateFeature, projectId, refresh, refreshPreview]
  )

  const handleDelete = useCallback((featureId: string) => {
    setDeleteTarget(featureId)
  }, [])

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    const result = await deleteFeature(projectId, deleteTarget)
    if (result) {
      toast.success('Elemento eliminado')
      if (selectedFeatureId === deleteTarget) {
        setSelectedFeatureId(null)
      }
      refresh()
      refreshPreview()
    } else {
      toast.error('Error al eliminar')
    }
    setDeleteTarget(null)
  }

  const handleOpenLinkDialog = useCallback(
    (featureId: string) => {
      const feature = features.find((f) => f.id === featureId)
      if (feature) {
        setLinkingFeature(feature)
        setShowLinkDialog(true)
      }
    },
    [features]
  )

  const handleLink = async (itemId: string, itemName: string) => {
    if (!linkingFeature) return
    const result = await linkToMonday(projectId, linkingFeature.id, itemId, itemName)
    if (result) {
      toast.success('Vinculado a Monday', { description: itemName })
      refresh()
    } else {
      toast.error('Error al vincular con Monday')
    }
  }

  const handleUnlink = useCallback(
    async (featureId: string) => {
      const result = await unlinkFromMonday(projectId, featureId)
      if (result) {
        toast.success('Vinculación con Monday eliminada')
        refresh()
      } else {
        toast.error('Error al desvincular de Monday')
      }
    },
    [unlinkFromMonday, projectId, refresh]
  )

  const handleAnalyzeAI = useCallback(
    async (featureId: string) => {
      setAnalyzingFeatureId(featureId)
      const result = await analyzeAIProgress(projectId, featureId)
      if (result) {
        toast.success('Análisis IA completado')
        refresh()
      } else {
        toast.error('Error al analizar progreso con IA')
      }
      setAnalyzingFeatureId(null)
    },
    [analyzeAIProgress, projectId, refresh]
  )

  // Drag & Drop undo stack
  const { push: pushUndo, pop: popUndo } = useUndoStack()

  const _handleMoveFeature = useCallback(
    async (featureId: string, newParentId: string | null, newPosition: number) => {
      const result = await moveFeature(projectId, { featureId, newParentId, newPosition })
      if (result.success) {
        refresh()
        refreshPreview()

        if (result.previousState) {
          pushUndo({
            featureId,
            previousParentId: result.previousState.parentId,
            previousSortOrder: result.previousState.sortOrder,
          })
        }

        const feature = features.find((f) => f.id === featureId)
        toast.success('Nodo movido', {
          description: feature?.name ?? 'Elemento',
          action: {
            label: 'Deshacer',
            onClick: async () => {
              if (result.previousState) {
                const undoResult = await moveFeature(projectId, {
                  featureId,
                  newParentId: result.previousState.parentId,
                  newPosition: result.previousState.sortOrder,
                })
                if (undoResult.success) {
                  refresh()
                  refreshPreview()
                  toast.success('Movimiento deshecho')
                }
              }
            },
          },
          duration: 8000,
        })

        // Auto-expand new parent if reparented
        if (newParentId) {
          setExpandedNodes((prev) => new Set([...prev, newParentId]))
        }
      } else {
        toast.error('Error al mover nodo', { description: result.error })
      }
    },
    [projectId, moveFeature, refresh, refreshPreview, features, pushUndo]
  )

  // Ctrl+Z / Cmd+Z to undo last move
  useHotkey('z', ['meta'], async () => {
    const entry = popUndo()
    if (!entry) return

    const result = await moveFeature(projectId, {
      featureId: entry.featureId,
      newParentId: entry.previousParentId,
      newPosition: entry.previousSortOrder,
    })

    if (result.success) {
      refresh()
      refreshPreview()
      toast.success('Movimiento deshecho')
    } else {
      toast.error('Error al deshacer', { description: result.error })
    }
  })

  // Cmd+N: Crear feature
  useHotkey('n', ['meta'], () => {
    setCreateDialogParent(null)
    setShowCreateDialog(true)
  })

  // Cmd+F: Focus en búsqueda del árbol
  useHotkey('f', ['meta'], () => {
    searchInputRef.current?.focus()
  })

  // F6: Ciclar foco entre paneles (árbol ↔ detalle)
  useHotkey(
    'F6',
    [],
    () => {
      const activeEl = document.activeElement as HTMLElement
      const inTree = treePanelRef.current?.contains(activeEl)
      if (inTree) {
        // Move focus to detail panel
        const target = detailPanelRef.current?.querySelector<HTMLElement>(
          '[tabindex="0"], button, input, textarea, a, [role="button"]'
        )
        target?.focus()
      } else {
        // Move focus to tree — find the focused/selected tree item
        const treeItem = treePanelRef.current?.querySelector<HTMLElement>(
          '[tabindex="0"][role="treeitem"]'
        )
        treeItem?.focus()
      }
    },
    { allowInInputs: true }
  )

  // Cmd/Ctrl+1/2/3/4: cambiar vista
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return
      const match = VIEW_MODES.find((v) => v.shortcutKey === e.key)
      if (match) {
        e.preventDefault()
        setViewMode(match.key)
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [setViewMode])

  // Escape: volver al árbol desde detail panel
  const handleDetailEscape = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      const treeItem = treePanelRef.current?.querySelector<HTMLElement>(
        '[tabindex="0"][role="treeitem"]'
      )
      treeItem?.focus()
    }
  }, [])

  const handleRefresh = () => {
    refresh()
    refreshPreview()
  }

  const handleExport = async (format: ExportFormat) => {
    const result: ExportProjectResult = await window.api.invoke(
      IPC_CHANNELS.EXPORT_PROJECT,
      projectId,
      format,
      project.name
    )
    if (result.success) {
      toast.success(`Exportado: ${result.featureCount} elementos`)
    } else if (result.error !== 'cancelled') {
      toast.error(result.error || 'Error al exportar')
    }
  }

  const selectedFeature = features.find((f) => f.id === selectedFeatureId)
  const selectedNode = useMemo(() => {
    if (!selectedFeatureId) return null
    return findNodeInTree(featureTree, selectedFeatureId)
  }, [selectedFeatureId, featureTree])
  const selectedPreview = preview?.matched.find((m) => m.featureId === selectedFeatureId)
  const selectedDependencies = useMemo(
    () => (selectedFeatureId && dependencyMap[selectedFeatureId]) || [],
    [selectedFeatureId, dependencyMap]
  )

  // Checklist: detectar cuando el usuario explora la lupa (nodo con hijos)
  useEffect(() => {
    if (selectedNode && !selectedNode.isLeaf) {
      useChecklistStore.getState().completeStep('explore-lupa')
    }
  }, [selectedNode])

  const handleImportComplete = () => {
    refresh()
    refreshPreview()
    useChecklistStore.getState().completeStep('import-file')
  }

  const handleDecompose = useCallback(
    (featureId: string) => {
      const feature = features.find((f) => f.id === featureId)
      if (feature) {
        setDecomposingFeature(feature)
      }
    },
    [features]
  )

  const handleGenerateBrief = useCallback((featureId: string) => {
    setBriefFeatureId(featureId)
  }, [])

  const handleDecompositionCreated = () => {
    refresh()
    refreshPreview()
  }

  const handleCreateChild = (parentId: string, parentName: string, depth: number) => {
    setCreateDialogParent({ id: parentId, name: parentName, depth })
    setShowCreateDialog(true)
  }

  // Gap Analysis: crear feature sugerida
  const handleCreateFromGap = useCallback(
    (issue: GapIssue) => {
      const parent = features.find((f) => f.id === issue.featureId)
      if (parent) {
        const found = findNodeInTree(featureTree, parent.id)
        const depth = found ? found.depth : 0
        setCreateDialogParent({ id: parent.id, name: parent.name, depth })
      } else {
        setCreateDialogParent(null)
      }
      setShowCreateDialog(true)
    },
    [features, featureTree]
  )

  // Gap Analysis: navegar a feature afectada
  const handleNavigateFromGap = useCallback(
    (featureId: string) => {
      setSelectedFeatureId(featureId)
      if (viewMode !== 'hierarchical') {
        setViewMode('hierarchical')
      }
      miller.navigateToNode(featureId)
    },
    [viewMode, setViewMode, miller.navigateToNode]
  )

  // Kanban: cambiar status al arrastrar entre columnas
  const handleStatusChange = useCallback(
    (featureId: string, newStatus: FeatureStatus) => {
      handleEdit(featureId, { status: newStatus })
    },
    [handleEdit]
  )

  const toggleBulkMode = () => {
    if (bulkMode) {
      setBulkSelected(new Set())
    }
    setBulkMode(!bulkMode)
  }

  const toggleBulkFeature = useCallback((featureId: string) => {
    setBulkSelected((prev) => {
      const next = new Set(prev)
      if (next.has(featureId)) {
        next.delete(featureId)
      } else {
        next.add(featureId)
      }
      return next
    })
  }, [])

  const selectAllVisible = () => {
    setBulkSelected(new Set(filteredFeatures.map((f) => f.id)))
  }

  const deselectAll = () => {
    setBulkSelected(new Set())
  }

  const handleBulkDelete = async () => {
    if (bulkSelected.size === 0) return
    setBulkDeleting(true)
    let deleted = 0
    let failed = 0
    for (const featureId of bulkSelected) {
      const result = await deleteFeature(projectId, featureId)
      if (result) {
        deleted++
      } else {
        failed++
      }
    }
    if (deleted > 0) {
      toast.success(`${deleted} elementos eliminados`)
    }
    if (failed > 0) {
      toast.error(`${failed} elementos no se pudieron eliminar`)
    }
    setBulkSelected(new Set())
    setBulkMode(false)
    setBulkDeleting(false)
    setShowBulkDeleteDialog(false)
    setSelectedFeatureId(null)
    refresh()
    refreshPreview()
  }

  return (
    <>
      <div className="flex justify-between gap-2">
        <SegmentedControl options={viewOptions} value={viewMode} onChange={setViewMode} />
        <div className="flex gap-2">
          {bulkMode ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={
                  bulkSelected.size === filteredFeatures.length ? deselectAll : selectAllVisible
                }
              >
                {bulkSelected.size === filteredFeatures.length ? (
                  <>
                    <Square className="h-4 w-4 mr-2" />
                    Deseleccionar todo
                  </>
                ) : (
                  <>
                    <CheckSquare className="h-4 w-4 mr-2" />
                    Seleccionar todo ({filteredFeatures.length})
                  </>
                )}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={bulkSelected.size === 0}
                onClick={() => setShowBulkDeleteDialog(true)}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Eliminar ({bulkSelected.size})
              </Button>
              <Button variant="outline" size="sm" onClick={toggleBulkMode}>
                Cancelar
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={toggleBulkMode}>
                <CheckSquare className="h-4 w-4 mr-2" />
                Seleccionar
              </Button>
              <Button variant="outline" size="sm" onClick={handleRefresh}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Actualizar
              </Button>
              <ExportButton
                projectId={projectId}
                projectName={project.name}
                disabled={features.length === 0}
              />
              <Button variant="outline" onClick={() => setShowImportDialog(true)}>
                <Upload className="h-4 w-4 mr-2" />
                Importar
              </Button>
              <Button onClick={() => setShowCreateDialog(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Nuevo Módulo
              </Button>
            </>
          )}
        </div>
      </div>

      {viewMode === 'kanban' ? (
        <KanbanBoard
          features={filteredFeatures}
          parentNameMap={parentNameMap}
          selectedFeatureId={selectedFeatureId}
          projectId={projectId}
          onStatusChange={handleStatusChange}
          onSelect={setSelectedFeatureId}
        />
      ) : viewMode === 'dashboard' ? (
        <ProjectDashboard
          features={filteredFeatures}
          projectId={projectId}
          projectName={project.name}
          onCreateFromGap={handleCreateFromGap}
          onNavigateToFeature={handleNavigateFromGap}
        />
      ) : (
        <div
          className={cn(
            'grid gap-6 flex-1 min-h-0',
            viewMode === 'hierarchical'
              ? 'grid-cols-1 lg:grid-cols-[minmax(380px,1.2fr)_minmax(320px,1.3fr)]'
              : 'grid-cols-1 lg:grid-cols-2'
          )}
        >
          {/* Left Panel: Features List */}
          <div
            ref={treePanelRef}
            className={cn(
              'bg-card border border-border/50 rounded-lg shadow-sm flex flex-col min-h-0 overflow-hidden',
              viewMode === 'hierarchical' && selectedFeatureId && 'hidden lg:flex'
            )}
          >
            {viewMode === 'hierarchical' ? (
              /* Vista jerárquica: Drill-Down Navigation */
              loading ? (
                <div className="p-4 space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="h-10 bg-muted rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : features.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                  <p>No hay elementos definidos</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={() => setShowCreateDialog(true)}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Crear primer módulo
                  </Button>
                </div>
              ) : (
                <OnboardingTooltip id="tree-first-view" side="right" align="start">
                  <MillerColumns
                    col1Items={miller.col1Items}
                    col2Items={miller.col2Items}
                    col1Level={miller.col1Level}
                    col2Level={miller.col2Level}
                    col1SelectedId={miller.col1SelectedId}
                    col2SelectedId={miller.col2SelectedId}
                    breadcrumb={miller.breadcrumbChain}
                    direction={miller.direction}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    commentCounts={commentCounts}
                    aggregateProgress={aggregateProgressMap}
                    onSelectCol1={miller.selectInCol1}
                    onSelectCol2={miller.selectInCol2}
                    onDrillIntoFromCol2={miller.drillIntoFromCol2}
                    onDrillBack={miller.drillBack}
                    onDrillToLevel={miller.drillToLevel}
                    onDrillToRoot={miller.drillToRoot}
                    onCreateChild={handleCreateChild}
                    onCreateModule={() => {
                      setCreateDialogParent(null)
                      setShowCreateDialog(true)
                    }}
                  />
                </OnboardingTooltip>
              )
            ) : (
              /* Vista plana */
              <>
                <div className="p-4 border-b border-border space-y-2">
                  <h2 className="font-medium text-foreground">
                    Mapa ({filteredFeatures.length}
                    {searchQuery ? ` / ${features.length}` : ''})
                  </h2>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      ref={searchInputRef}
                      placeholder="Buscar por nombre, descripción o keywords..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="h-8 pl-8 pr-8 text-sm"
                      aria-label="Buscar features"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        aria-label="Limpiar búsqueda"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex-1 overflow-auto p-4 space-y-3">
                  {loading ? (
                    <div className="space-y-3">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="border border-border rounded-lg p-4 animate-pulse">
                          <div className="flex items-start justify-between mb-3">
                            <div className="h-4 bg-muted rounded w-1/3" />
                            <div className="flex gap-1">
                              <div className="h-7 w-7 bg-muted rounded" />
                              <div className="h-7 w-7 bg-muted rounded" />
                            </div>
                          </div>
                          <div className="h-3 bg-muted rounded w-2/3 mb-3" />
                          <div className="flex gap-1.5">
                            <div className="h-5 bg-muted rounded-full w-16" />
                            <div className="h-5 bg-muted rounded-full w-20" />
                            <div className="h-5 bg-muted rounded-full w-14" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : filteredFeatures.length === 0 ? (
                    <div className="text-center text-muted-foreground py-8">
                      {searchQuery ? (
                        <p>No se encontraron elementos para "{searchQuery}"</p>
                      ) : (
                        <>
                          <p>No hay elementos definidos</p>
                          <Button
                            variant="outline"
                            size="sm"
                            className="mt-4"
                            onClick={() => setShowCreateDialog(true)}
                          >
                            <Plus className="h-4 w-4 mr-2" />
                            Crear primer módulo
                          </Button>
                        </>
                      )}
                    </div>
                  ) : (
                    filteredFeatures.map((feature) => (
                      <FeatureCard
                        key={feature.id}
                        feature={feature}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                        onLinkMonday={handleOpenLinkDialog}
                        onUnlinkMonday={handleUnlink}
                        onSelect={setSelectedFeatureId}
                        onDecompose={handleDecompose}
                        onAnalyzeAI={handleAnalyzeAI}
                        isAnalyzing={analyzingFeatureId === feature.id}
                        selected={feature.id === selectedFeatureId}
                        childCount={childCounts[feature.id] || 0}
                        bulkSelectable={bulkMode}
                        bulkSelected={bulkSelected.has(feature.id)}
                        onBulkToggle={toggleBulkFeature}
                      />
                    ))
                  )}
                </div>
              </>
            )}
          </div>

          {/* Right Panel */}
          <div
            ref={detailPanelRef}
            onKeyDown={handleDetailEscape}
            className={cn(
              'flex flex-col min-h-0 overflow-hidden transition-all duration-300',
              viewMode === 'hierarchical'
                ? 'bg-transparent border-none shadow-none'
                : 'bg-card border border-border/50 rounded-lg shadow-sm',
              viewMode === 'hierarchical' && !selectedFeatureId && 'hidden lg:flex'
            )}
          >
            {viewMode === 'hierarchical' ? (
              <>
                {/* Mobile back button */}
                {selectedFeatureId && (
                  <button
                    className="flex items-center gap-1.5 px-4 py-2 text-sm text-muted-foreground hover:text-foreground border-b border-border lg:hidden"
                    onClick={() => setSelectedFeatureId(null)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Volver al árbol
                  </button>
                )}
                {selectedNode && !selectedNode.isLeaf ? (
                  <OnboardingTooltip id="lupa-first-node" side="left" align="start">
                    <div className="flex-1 min-h-0 overflow-auto">
                      <NatureLupa
                        node={selectedNode}
                        features={features}
                        projectId={projectId}
                        onNavigate={handleNavigateToFeature}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                        onDecompose={handleDecompose}
                        onLinkMonday={handleOpenLinkDialog}
                        onUnlinkMonday={handleUnlink}
                        onCreateChild={handleCreateChild}
                        onCopilotAction={handleCopilotAction}
                        isAIConfigured={isAIConfigured}
                        availableNatures={availableNatures}
                        onUnlockAllNatures={unlockAllNatures}
                        onGenerateBrief={handleGenerateBrief}
                        dependencies={selectedDependencies}
                      />
                    </div>
                  </OnboardingTooltip>
                ) : (
                  <FeatureDetailPanel
                    feature={selectedFeature || null}
                    features={features}
                    projectId={projectId}
                    preview={selectedPreview}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    onLinkMonday={handleOpenLinkDialog}
                    onUnlinkMonday={handleUnlink}
                    onDecompose={handleDecompose}
                    onAnalyzeAI={handleAnalyzeAI}
                    isAnalyzing={analyzingFeatureId === selectedFeatureId}
                    onNavigate={handleNavigateToFeature}
                    onCopilotAction={handleCopilotAction}
                    isAIConfigured={isAIConfigured}
                    availableNatures={availableNatures}
                    onUnlockAllNatures={unlockAllNatures}
                    dependencies={selectedDependencies}
                  />
                )}
              </>
            ) : (
              <>
                <div className="p-4 border-b border-border">
                  <h2 className="font-medium text-foreground flex items-center gap-2">
                    <GitCommit className="h-4 w-4" />
                    {selectedFeature ? `Commits: ${selectedFeature.name}` : 'Preview de Commits'}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-1">
                    {selectedPreview
                      ? `${selectedPreview.totalCommits} commits matchean`
                      : 'Selecciona un elemento para ver commits'}
                  </p>
                </div>
                <div className="flex-1 overflow-auto p-4">
                  {selectedFeature && selectedPreview ? (
                    <CommitPreview commits={selectedPreview.commits} maxShow={20} />
                  ) : preview ? (
                    <div className="space-y-4">
                      <div>
                        <h3 className="text-sm font-medium mb-2">Resumen de Matching</h3>
                        {preview.matched.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            No hay elementos definidos
                          </p>
                        ) : (
                          preview.matched.map((m) => (
                            <div
                              key={m.featureId}
                              className="flex items-center justify-between py-2 border-b border-border cursor-pointer hover:bg-accent px-2 rounded transition-colors duration-150"
                              onClick={() => setSelectedFeatureId(m.featureId)}
                            >
                              <span className="text-sm">{m.featureName}</span>
                              <span className="text-xs text-muted-foreground">
                                {m.totalCommits} commits
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                      {preview.unmatched.length > 0 && (
                        <div>
                          <h3 className="text-sm font-medium mb-2 text-status-warning">
                            Sin Matchear ({preview.unmatched.length})
                          </h3>
                          <div className="space-y-1">
                            {preview.unmatched.slice(0, 10).map((c) => (
                              <div key={c.hash} className="text-xs text-muted-foreground truncate">
                                <code className="text-primary">{c.shortHash}</code> {c.message}
                              </div>
                            ))}
                            {preview.unmatched.length > 10 && (
                              <div className="text-xs text-muted-foreground">
                                +{preview.unmatched.length - 10} más
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center text-muted-foreground py-8">
                      {loading ? 'Cargando preview...' : 'Sin datos de preview'}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <MondayLinkDialog
        open={showLinkDialog}
        onOpenChange={setShowLinkDialog}
        featureName={linkingFeature?.name || ''}
        boardId={project.mondayBoardId}
        mondayToken={project.mondayToken}
        onLink={handleLink}
        loading={linking}
      />

      <Suspense fallback={null}>
        <CreateFeatureDialog
          open={showCreateDialog}
          onOpenChange={(open) => {
            setShowCreateDialog(open)
            if (!open) setCreateDialogParent(null)
          }}
          onCreate={handleCreate}
          loading={creating}
          parentFeatureId={createDialogParent?.id}
          parentFeatureName={createDialogParent?.name}
          depth={createDialogParent?.depth != null ? createDialogParent.depth + 1 : 0}
          availableNatures={availableNatures}
          onUnlockAllNatures={unlockAllNatures}
        />

        <ImportFeaturesDialog
          projectId={projectId}
          open={showImportDialog}
          onOpenChange={setShowImportDialog}
          onImportComplete={handleImportComplete}
          existingFeatureNames={features.map((f) => f.name)}
        />

        <DecompositionDialog
          projectId={projectId}
          feature={decomposingFeature}
          depth={decomposingDepth}
          isOpen={!!decomposingFeature}
          onClose={() => setDecomposingFeature(null)}
          onCreated={handleDecompositionCreated}
        />

        {briefFeatureId && (
          <FeatureBriefDialog
            open={!!briefFeatureId}
            onOpenChange={(open) => {
              if (!open) setBriefFeatureId(null)
            }}
            projectId={projectId}
            featureId={briefFeatureId}
            featureName={features.find((f) => f.id === briefFeatureId)?.name || ''}
            isAIConfigured={isAIConfigured}
          />
        )}
      </Suspense>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar elemento</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. El elemento y sus datos asociados se eliminarán
              permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDelete} disabled={deleting}>
              {deleting ? 'Eliminando...' : 'Eliminar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={showBulkDeleteDialog}
        onOpenChange={(open) => !open && setShowBulkDeleteDialog(false)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar {bulkSelected.size} elementos</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminarán permanentemente {bulkSelected.size}{' '}
              elementos y todos sus datos asociados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={bulkDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleBulkDelete} disabled={bulkDeleting}>
              {bulkDeleting
                ? `Eliminando... (${bulkSelected.size} restantes)`
                : `Eliminar ${bulkSelected.size} elementos`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function ProgressTab({ projectId, project }: TabProps) {
  const { features, loading, refresh } = useFeatureList(projectId)
  const { updateFeature } = useFeatureOperations()
  const [selectedFeature, setSelectedFeature] = useState<LocalFeature | null>(null)
  const [editingProgress, setEditingProgress] = useState(false)
  const [progressValue, setProgressValue] = useState(0)

  const { commits, refresh: refreshCommits } = useFeatureCommits(
    projectId,
    selectedFeature?.id || null
  )

  const totalFeatures = features.length
  const completedFeatures = features.filter((f) => f.status === 'completed').length
  const linkedFeatures = features.filter((f) => f.mondayItemId).length
  const totalCommits = features.reduce((acc, f) => acc + (f.commits?.length || 0), 0)
  const overallProgress =
    totalFeatures > 0
      ? Math.round(features.reduce((acc, f) => acc + f.progress, 0) / totalFeatures)
      : 0

  useEffect(() => {
    if (selectedFeature) {
      refreshCommits()
    }
  }, [selectedFeature?.id])

  return (
    <>
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={refresh}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Actualizar
        </Button>
      </div>

      {/* Summary Card */}
      <div className="bg-card border border-border/50 rounded-lg p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">{project.name}</h2>
            <p className="text-sm text-muted-foreground">{totalFeatures} elementos definidos</p>
          </div>
          <div
            className="text-right"
            title={`Promedio del progreso individual de ${totalFeatures} elementos`}
          >
            <div className="text-3xl font-bold text-foreground">{overallProgress}%</div>
            <div className="text-sm text-muted-foreground">Progreso general</div>
          </div>
        </div>

        <div className="w-full bg-secondary rounded-full h-2 mb-4">
          <div
            className="bg-primary h-2 rounded-full transition-all"
            style={{ width: `${overallProgress}%` }}
          />
        </div>

        <div className="grid grid-cols-4 gap-4 text-sm">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
            <span className="text-muted-foreground">{totalFeatures} elementos</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-status-success" />
            <span className="text-muted-foreground">{completedFeatures} completadas</span>
          </div>
          <div className="flex items-center gap-2">
            <GitCommit className="w-4 h-4 text-muted-foreground" />
            <span className="text-muted-foreground">{totalCommits} commits</span>
          </div>
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-primary" />
            <span className="text-muted-foreground">{linkedFeatures} vinculadas</span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 min-h-0">
        {/* Features List */}
        <div className="bg-card border border-border rounded-lg flex flex-col">
          <div className="p-4 border-b border-border">
            <h2 className="font-medium text-foreground">Mapa del Proyecto</h2>
          </div>
          <div className="flex-1 overflow-auto">
            {loading ? (
              <div className="p-4 text-center text-muted-foreground">Cargando...</div>
            ) : features.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground">
                No hay elementos definidos
              </div>
            ) : (
              <div className="divide-y divide-border">
                {features.map((feature) => (
                  <FeatureProgressRow
                    key={feature.id}
                    feature={feature}
                    selected={selectedFeature?.id === feature.id}
                    onClick={() => setSelectedFeature(feature)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Feature Detail */}
        <div className="bg-card border border-border rounded-lg flex flex-col">
          <div className="p-4 border-b border-border">
            <h2 className="font-medium text-foreground">
              {selectedFeature ? selectedFeature.name : 'Detalle'}
            </h2>
            {selectedFeature && (
              <p className="text-xs text-muted-foreground mt-1">
                {selectedFeature.description || 'Sin descripción'}
              </p>
            )}
          </div>
          <div className="flex-1 overflow-auto p-4">
            {selectedFeature ? (
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between items-center text-sm mb-1">
                    <span>Progreso</span>
                    {editingProgress ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          aria-label="Porcentaje de progreso"
                          value={progressValue}
                          onChange={(e) =>
                            setProgressValue(Math.min(100, Math.max(0, Number(e.target.value))))
                          }
                          onKeyDown={async (e) => {
                            if (e.key === 'Enter') {
                              const result = await updateFeature(projectId, selectedFeature.id, {
                                progress: progressValue,
                              })
                              if (result) {
                                refresh()
                                setEditingProgress(false)
                              } else {
                                toast.error('Error al actualizar progreso')
                              }
                            } else if (e.key === 'Escape') {
                              setEditingProgress(false)
                            }
                          }}
                          className="w-14 h-6 px-1.5 text-sm text-right border border-input rounded bg-background"
                          autoFocus
                        />
                        <span className="text-xs text-muted-foreground">%</span>
                      </div>
                    ) : (
                      <button
                        className="font-medium hover:text-primary transition-colors cursor-pointer"
                        onClick={() => {
                          setProgressValue(selectedFeature.progress)
                          setEditingProgress(true)
                        }}
                        title="Click para editar"
                      >
                        {selectedFeature.progress}%
                      </button>
                    )}
                  </div>
                  <div className="w-full bg-secondary rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all ${selectedFeature.status === 'completed' ? 'bg-status-success' : 'bg-primary'
                        }`}
                      style={{
                        width: `${editingProgress ? progressValue : selectedFeature.progress}%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-medium mb-2">Keywords</h4>
                  <div className="flex flex-wrap gap-1">
                    {selectedFeature.keywords.map((kw) => (
                      <span key={kw} className="px-2 py-0.5 bg-secondary text-xs rounded">
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>

                {selectedFeature.mondayItemId && (
                  <div className="flex items-center gap-2 p-2 bg-primary/5 rounded">
                    <Link2 className="h-4 w-4 text-primary" />
                    <span className="text-sm">
                      {selectedFeature.mondayItemName || 'Item vinculado'}
                    </span>
                  </div>
                )}

                <div>
                  <h4 className="text-sm font-medium mb-2">Commits Asociados ({commits.length})</h4>
                  <CommitPreview commits={commits} maxShow={10} />
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                Selecciona un elemento para ver detalles
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

interface FeatureProgressRowProps {
  feature: LocalFeature
  selected: boolean
  onClick: () => void
}

function FeatureProgressRow({ feature, selected, onClick }: FeatureProgressRowProps) {
  const statusIcons: Record<string, React.ReactNode> = {
    pending: <Clock className="h-4 w-4 text-amber-500" />,
    active: <RefreshCw className="h-4 w-4 text-blue-500" />,
    completed: <CheckCircle2 className="h-4 w-4 text-green-500" />,
    paused: <PauseCircle className="h-4 w-4 text-muted-foreground" />,
  }

  return (
    <div
      className={cn(
        'p-4 cursor-pointer hover:bg-accent transition-colors',
        selected && 'bg-accent'
      )}
      onClick={onClick}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {statusIcons[feature.status]}
          <span className="font-medium text-foreground">{feature.name}</span>
          {feature.mondayItemId && <Link2 className="h-3 w-3 text-primary" />}
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'text-sm',
              feature.status === 'completed' ? 'text-green-500' : 'text-primary'
            )}
          >
            {feature.progress}%
          </span>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </div>
      </div>

      <div className="w-full bg-secondary rounded-full h-1.5">
        <div
          className={cn(
            'h-1.5 rounded-full',
            feature.status === 'completed' ? 'bg-status-success' : 'bg-primary'
          )}
          style={{ width: `${feature.progress}%` }}
        />
      </div>

      <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
        <span>{feature.commits?.length || 0} commits</span>
        <span>Actualizado: {new Date(feature.updatedAt).toLocaleDateString()}</span>
      </div>
    </div>
  )
}
