import { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useVirtualizer } from '@tanstack/react-virtual'
import {
  FileJson,
  FileSpreadsheet,
  FileText,
  FolderTree,
  Upload,
  AlertTriangle,
  Check,
  X,
  Loader2,
  ArrowLeft,
  Monitor,
  Box,
  Zap,
  GitBranch,
  CircleDot,
  Scale,
  Download,
  RotateCcw,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { IPC_CHANNELS } from '@shared/constants/ipc-channels'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '../ui/dialog'
import { Button } from '../ui/button'
import { useImport, type NatureInferenceStats } from '../../hooks/use-import'
import { UnifiedConfigStep } from './import/unified-config-step'
import { HierarchyTreePreview } from './import/hierarchy-tree-preview'
import type {
  ImportSourceType,
  ParsedFeature,
  ImportOptions,
  ImportError,
  ImportErrorType,
} from '@shared/types'
import type {
  ImportConfiguration,
  ClassifierConfig,
  HierarchyNode,
} from '@shared/types/classifier.types'
import {
  getNatureConfig,
  getAllNatures,
  type NodeNature,
} from '../../../../shared/constants/nature.constants'
import { HelpIcon } from '../ui/help-icon'
import { cn } from '../../lib/utils'
import { CSV_TEMPLATE_CONTENT, CSV_TEMPLATE_FILENAME } from '@shared/constants/csv-template'

const NATURE_ICONS: Record<string, LucideIcon> = { Monitor, Box, Zap, GitBranch, CircleDot, Scale }

interface ImportFeaturesDialogProps {
  projectId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onImportComplete: () => void
  existingFeatureNames: string[]
}

export function ImportFeaturesDialog({
  projectId,
  open,
  onOpenChange,
  onImportComplete,
  existingFeatureNames,
}: ImportFeaturesDialogProps) {
  const {
    step,
    source,
    csvAnalysis,
    analysisStage,
    hierarchyPreview,
    importConfig,
    parseResult,
    importResult,
    importProgress,
    cancelling,
    loading,
    error,
    inferringNatures,
    natureInferenceStats,
    aiAvailable,
    useAIForInference,
    setUseAIForInference,
    selectFile,
    applyConfiguration,
    regenerateHierarchyPreview,
    executeImport,
    cancelImport,
    discardImport,
    retryFailed,
    goBack,
    reset,
  } = useImport(projectId)

  const [selectedFeatures, setSelectedFeatures] = useState<Set<number>>(new Set())
  const [editedNatures, setEditedNatures] = useState<Map<number, NodeNature | null>>(new Map())
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [skipDuplicates, setSkipDuplicates] = useState(true)

  // Initialize selection when parse result changes
  useEffect(() => {
    if (parseResult?.features) {
      setSelectedFeatures(new Set(parseResult.features.map((_, i) => i)))
      setEditedNatures(new Map())
    }
  }, [parseResult])

  const handleNatureChange = useCallback((index: number, nature: NodeNature | null) => {
    setEditedNatures((prev) => {
      const next = new Map(prev)
      next.set(index, nature)
      return next
    })
  }, [])

  const existingNamesSet = useMemo(
    () => new Set(existingFeatureNames.map((n) => n.toLowerCase())),
    [existingFeatureNames]
  )

  const handleClose = () => {
    if (step === 'importing') {
      cancelImport()
      return
    }
    reset()
    setSelectedFeatures(new Set())
    setEditedNatures(new Map())
    setMode('merge')
    setSkipDuplicates(true)
    onOpenChange(false)
  }

  const handleSourceSelect = async (sourceType: ImportSourceType) => {
    await selectFile(sourceType)
  }

  const handleConfigComplete = useCallback(
    async (config: ImportConfiguration) => {
      await applyConfiguration(config)
    },
    [applyConfiguration]
  )

  const handleRegeneratePreview = useCallback(
    (classifiers: string[]) => {
      regenerateHierarchyPreview(classifiers)
    },
    [regenerateHierarchyPreview]
  )

  const toggleFeature = (index: number) => {
    setSelectedFeatures((prev) => {
      const next = new Set(prev)
      if (next.has(index)) {
        next.delete(index)
      } else {
        next.add(index)
      }
      return next
    })
  }

  const toggleAll = (visibleIndices?: number[]) => {
    if (!parseResult?.features) return

    if (visibleIndices && visibleIndices.length > 0) {
      setSelectedFeatures((prev) => {
        const allVisibleSelected = visibleIndices.every((i) => prev.has(i))
        const next = new Set(prev)
        if (allVisibleSelected) {
          visibleIndices.forEach((i) => next.delete(i))
        } else {
          visibleIndices.forEach((i) => next.add(i))
        }
        return next
      })
    } else {
      if (selectedFeatures.size === parseResult.features.length) {
        setSelectedFeatures(new Set())
      } else {
        setSelectedFeatures(new Set(parseResult.features.map((_, i) => i)))
      }
    }
  }

  const handleImport = async () => {
    if (!parseResult?.features) return

    const featuresToImport = parseResult.features
      .map((f, i) => {
        if (!selectedFeatures.has(i)) return null
        const editedNature = editedNatures.get(i)
        if (editedNature !== undefined) {
          return { ...f, nature: editedNature }
        }
        return f
      })
      .filter((f): f is ParsedFeature => f !== null)

    const options: ImportOptions = {
      mode,
      skipDuplicates,
      classifierConfig: importConfig?.classifiers,
    }

    const result = await executeImport(featuresToImport, options)
    if (result?.success) {
      onImportComplete()
    }
  }

  const handleDone = () => {
    if (importResult?.success || (importResult?.cancelled && importResult.imported > 0)) {
      onImportComplete()
    }
    reset()
    setSelectedFeatures(new Set())
    setEditedNatures(new Map())
    setMode('merge')
    setSkipDuplicates(true)
    onOpenChange(false)
  }

  const handleDiscard = async () => {
    await discardImport()
    onImportComplete()
    reset()
    setSelectedFeatures(new Set())
    setEditedNatures(new Map())
    setMode('merge')
    setSkipDuplicates(true)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        className={cn(
          'max-h-[85vh] flex flex-col',
          step === 'preview' && importConfig?.classifiers?.some((c) => c.enabled)
            ? 'max-w-4xl'
            : 'max-w-2xl'
        )}
      >
        {step === 'select' && (
          <SelectSourceStep
            loading={loading}
            analysisStage={analysisStage}
            onSelect={handleSourceSelect}
            projectId={projectId}
            existingFeatureCount={existingFeatureNames.length}
          />
        )}

        {step === 'configure' &&
          (csvAnalysis ? (
            <UnifiedConfigStep
              analysis={csvAnalysis}
              analysisStage={analysisStage}
              hierarchyPreview={hierarchyPreview}
              loading={loading}
              aiAvailable={aiAvailable}
              useAIForInference={useAIForInference}
              onToggleAI={setUseAIForInference}
              onConfigComplete={handleConfigComplete}
              onRegeneratePreview={handleRegeneratePreview}
              onBack={goBack}
            />
          ) : (
            <div className="flex flex-col items-center justify-center py-12 gap-4">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Preparando configuración...</p>
            </div>
          ))}

        {step === 'preview' && parseResult && (
          <PreviewStep
            source={source!}
            parseResult={parseResult}
            selectedFeatures={selectedFeatures}
            existingNamesSet={existingNamesSet}
            editedNatures={editedNatures}
            natureInferenceStats={natureInferenceStats}
            inferringNatures={inferringNatures}
            mode={mode}
            skipDuplicates={skipDuplicates}
            loading={loading}
            error={error}
            classifierConfig={importConfig?.classifiers}
            onToggleFeature={toggleFeature}
            onToggleAll={toggleAll}
            onNatureChange={handleNatureChange}
            onModeChange={setMode}
            onSkipDuplicatesChange={setSkipDuplicates}
            onBack={goBack}
            onImport={handleImport}
          />
        )}

        {step === 'importing' && (
          <ImportingStep
            progress={importProgress}
            cancelling={cancelling}
            onCancel={cancelImport}
          />
        )}

        {step === 'result' && importResult && (
          <ResultStep
            result={importResult}
            error={error}
            loading={loading}
            onDone={handleDone}
            onRetry={retryFailed}
            onDiscard={handleDiscard}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

// Step 1: Select source type
interface SelectSourceStepProps {
  loading: boolean
  analysisStage: import('@shared/types/classifier.types').AnalysisStage
  onSelect: (type: ImportSourceType) => void
  projectId: string
  existingFeatureCount: number
}

function SelectSourceStep({
  loading,
  analysisStage,
  onSelect,
  projectId,
  existingFeatureCount,
}: SelectSourceStepProps) {
  const sources: Array<{
    type: ImportSourceType
    icon: React.ReactNode
    title: string
    description: string
  }> = [
    {
      type: 'json',
      icon: <FileJson className="h-8 w-8" />,
      title: 'Archivo JSON',
      description: 'Array de objetos con name, description, keywords',
    },
    {
      type: 'csv',
      icon: <FileSpreadsheet className="h-8 w-8" />,
      title: 'Archivo CSV',
      description: 'Mapeo de columnas automático',
    },
    {
      type: 'markdown',
      icon: <FileText className="h-8 w-8" />,
      title: 'Documento PRD',
      description: 'Markdown con headers ## como features',
    },
    {
      type: 'folder',
      icon: <FolderTree className="h-8 w-8" />,
      title: 'Carpeta / Repo',
      description: 'Extrae de README y estructura de carpetas',
    },
  ]

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Upload className="h-5 w-5" />
          Importar Features
          <HelpIcon
            description="Importa estructura desde CSV, JSON, Markdown o carpetas. Descarga la plantilla para ver el formato esperado."
            size="md"
          />
        </DialogTitle>
        <DialogDescription>Selecciona una fuente para importar features</DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-2 gap-4 py-4">
        {sources.map(({ type, icon, title, description }) => (
          <button
            key={type}
            onClick={() => onSelect(type)}
            disabled={loading}
            className={cn(
              'flex flex-col items-center gap-3 p-6 rounded-lg border border-border',
              'hover:bg-accent hover:border-primary/50 transition-colors text-left',
              'disabled:opacity-50 disabled:cursor-not-allowed'
            )}
          >
            <div className="text-muted-foreground">{icon}</div>
            <div className="text-center">
              <div className="font-medium text-foreground">{title}</div>
              <div className="text-xs text-muted-foreground mt-1">{description}</div>
            </div>
          </button>
        ))}
      </div>

      <div className="flex justify-center gap-4">
        <button
          onClick={() => {
            const blob = new Blob([CSV_TEMPLATE_CONTENT], { type: 'text/csv;charset=utf-8;' })
            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = CSV_TEMPLATE_FILENAME
            link.click()
            URL.revokeObjectURL(url)
          }}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <Download className="h-3.5 w-3.5" />
          Descargar plantilla CSV
        </button>

        {existingFeatureCount > 0 && (
          <button
            onClick={async () => {
              const result = await window.api.invoke<{
                success: boolean
                csv?: string
                count?: number
              }>(IPC_CHANNELS.FEATURE_EXPORT_SAMPLE, projectId)
              if (result.success && result.csv) {
                const blob = new Blob([result.csv], { type: 'text/csv;charset=utf-8;' })
                const url = URL.createObjectURL(blob)
                const link = document.createElement('a')
                link.href = url
                link.download = `muestra-features-${result.count}.csv`
                link.click()
                URL.revokeObjectURL(url)
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar muestra ({Math.min(existingFeatureCount, 10)})
          </button>
        )}
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>
            {analysisStage === 'idle' && 'Seleccionando archivo...'}
            {analysisStage === 'reading' && 'Leyendo archivo...'}
            {analysisStage === 'parsing' && 'Parseando datos...'}
            {analysisStage === 'statistics' && 'Calculando estadísticas...'}
            {analysisStage === 'ai-classification' && 'Analizando con IA...'}
            {analysisStage === 'hierarchy-detection' && 'Detectando jerarquía...'}
          </span>
        </div>
      )}
    </>
  )
}

// Step 2: Preview parsed features

interface PreviewStepProps {
  source: { type: ImportSourceType; path: string }
  parseResult: {
    features: ParsedFeature[]
    warnings: string[]
    errors: string[]
  }
  selectedFeatures: Set<number>
  existingNamesSet: Set<string>
  editedNatures: Map<number, NodeNature | null>
  natureInferenceStats: NatureInferenceStats | null
  inferringNatures: boolean
  mode: 'merge' | 'replace'
  skipDuplicates: boolean
  loading: boolean
  error: string | null
  classifierConfig?: ClassifierConfig[]
  onToggleFeature: (index: number) => void
  onToggleAll: (visibleIndices?: number[]) => void
  onNatureChange: (index: number, nature: NodeNature | null) => void
  onModeChange: (mode: 'merge' | 'replace') => void
  onSkipDuplicatesChange: (skip: boolean) => void
  onBack: () => void
  onImport: () => void
}

/** Construye HierarchyNode[] desde features parseadas + clasificadores */
function buildFeatureTree(
  features: ParsedFeature[],
  classifierConfig: ClassifierConfig[]
): HierarchyNode[] {
  const enabledClassifiers = classifierConfig
    .filter((c) => c.enabled)
    .sort((a, b) => a.orderIndex - b.orderIndex)

  if (!enabledClassifiers.length) return []

  function buildLevel(featureIndices: number[], levelIdx: number): HierarchyNode[] {
    if (levelIdx >= enabledClassifiers.length) return []

    const cls = enabledClassifiers[levelIdx]
    const grouped = new Map<string, number[]>()

    for (const idx of featureIndices) {
      const feature = features[idx]
      const value = feature.classifiers?.[cls.name] || feature.classifiers?.[cls.csvColumn]
      if (!value) continue
      if (!grouped.has(value)) grouped.set(value, [])
      grouped.get(value)!.push(idx)
    }

    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([value, indices]) => ({
        value,
        classifier: cls.name,
        children: buildLevel(indices, levelIdx + 1),
        featureCount: indices.length,
      }))
  }

  return buildLevel(
    features.map((_, i) => i),
    0
  )
}

function NaturePicker({
  nature,
  onChange,
}: {
  nature: NodeNature | null | undefined
  onChange: (nature: NodeNature | null) => void
}) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 })
  const config = getNatureConfig(nature as NodeNature | null)
  const Icon = NATURE_ICONS[config.icon]
  const allNatures = getAllNatures()

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect()
      setDropdownPos({ top: rect.bottom + 4, left: rect.left })
    }
    setOpen(!open)
  }

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleOpen}
        className={cn(
          'flex items-center gap-1 px-1.5 py-0.5 rounded text-xs shrink-0',
          'border border-transparent hover:border-border transition-colors',
          config.colorClass
        )}
        title={`Naturaleza: ${config.displayName}`}
      >
        {Icon && <Icon className="h-3 w-3" />}
        <span className="max-w-[60px] truncate">{config.displayName}</span>
      </button>
      {open &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[59]"
              onClick={(e) => {
                e.stopPropagation()
                setOpen(false)
              }}
            />
            <div
              className="fixed z-[60] bg-background border border-border rounded-md shadow-md py-1 w-40"
              style={{ top: dropdownPos.top, left: dropdownPos.left }}
            >
              {allNatures.map((n) => {
                const NIcon = NATURE_ICONS[n.icon]
                const isActive = (nature || 'componente') === n.key
                return (
                  <button
                    key={n.key}
                    type="button"
                    className={cn(
                      'flex items-center gap-2 w-full px-3 py-1.5 text-xs text-left hover:bg-accent transition-colors',
                      isActive && 'bg-accent'
                    )}
                    onClick={(e) => {
                      e.stopPropagation()
                      onChange(n.key)
                      setOpen(false)
                    }}
                  >
                    {NIcon && (
                      <NIcon className={cn('h-3.5 w-3.5 shrink-0', n.colorClass.split(' ')[0])} />
                    )}
                    <span>{n.displayName}</span>
                  </button>
                )
              })}
            </div>
          </>,
          document.body
        )}
    </div>
  )
}

function FeatureRow({
  feature,
  index,
  isDuplicate,
  isSelected,
  displayNature,
  onToggle,
  onNatureChange,
}: {
  feature: ParsedFeature
  index: number
  isDuplicate: boolean
  isSelected: boolean
  displayNature: NodeNature | null | undefined
  onToggle: (index: number) => void
  onNatureChange?: (index: number, nature: NodeNature | null) => void
}) {
  return (
    <div
      className={cn(
        'flex items-start gap-3 px-3 py-2 border-b border-border last:border-0',
        'hover:bg-accent/50 cursor-pointer',
        isDuplicate && 'bg-yellow-500/5'
      )}
      onClick={() => onToggle(index)}
    >
      <input
        type="checkbox"
        checked={isSelected}
        onChange={() => onToggle(index)}
        className="mt-1 rounded"
        onClick={(e) => e.stopPropagation()}
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-foreground truncate">{feature.name}</span>
          {onNatureChange && (
            <NaturePicker nature={displayNature} onChange={(n) => onNatureChange(index, n)} />
          )}
          {isDuplicate && (
            <span className="text-xs px-1.5 py-0.5 bg-yellow-500/20 text-yellow-600 rounded">
              Existente
            </span>
          )}
        </div>
        {feature.description && (
          <p className="text-xs text-muted-foreground truncate mt-0.5">{feature.description}</p>
        )}
        <div className="flex flex-wrap gap-1 mt-1">
          {feature.keywords.slice(0, 5).map((kw) => (
            <span key={kw} className="text-xs px-1.5 py-0.5 bg-secondary rounded">
              {kw}
            </span>
          ))}
          {feature.keywords.length > 5 && (
            <span className="text-xs text-muted-foreground">+{feature.keywords.length - 5}</span>
          )}
        </div>
      </div>
    </div>
  )
}

function PreviewStep({
  source,
  parseResult,
  selectedFeatures,
  existingNamesSet,
  editedNatures,
  natureInferenceStats,
  inferringNatures,
  mode,
  skipDuplicates,
  loading,
  error,
  classifierConfig,
  onToggleFeature,
  onToggleAll,
  onNatureChange,
  onModeChange,
  onSkipDuplicatesChange,
  onBack,
  onImport,
}: PreviewStepProps) {
  const fileName = source.path.split('/').pop() || source.path
  const [selectedPath, setSelectedPath] = useState<string[] | null>(null)
  const listContainerRef = useRef<HTMLDivElement>(null)

  // Construir árbol desde features parseadas
  const featureTree = useMemo(() => {
    if (!classifierConfig?.length) return null
    const tree = buildFeatureTree(parseResult.features, classifierConfig)
    return tree.length > 0 ? tree : null
  }, [parseResult.features, classifierConfig])

  // Clasificadores habilitados para filtrar
  const enabledClassifiers = useMemo(
    () =>
      classifierConfig?.filter((c) => c.enabled).sort((a, b) => a.orderIndex - b.orderIndex) ?? [],
    [classifierConfig]
  )

  // Filtrar features por nodo seleccionado
  const filteredFeatures = useMemo(() => {
    const all = parseResult.features.map((feature, index) => ({
      feature,
      originalIndex: index,
    }))

    if (!selectedPath || selectedPath.length === 0 || !enabledClassifiers.length) return all

    return all.filter(({ feature }) =>
      selectedPath.every((pathValue, i) => {
        const cls = enabledClassifiers[i]
        const value = feature.classifiers?.[cls.name] || feature.classifiers?.[cls.csvColumn]
        return value === pathValue
      })
    )
  }, [parseResult.features, selectedPath, enabledClassifiers])

  const visibleIndices = useMemo(
    () => filteredFeatures.map((f) => f.originalIndex),
    [filteredFeatures]
  )

  const allVisibleSelected =
    visibleIndices.length > 0 && visibleIndices.every((i) => selectedFeatures.has(i))

  const visibleSelectedCount = visibleIndices.filter((i) => selectedFeatures.has(i)).length

  const duplicateCount = parseResult.features.filter((f) =>
    existingNamesSet.has(f.name.toLowerCase())
  ).length

  const handleSelectNode = (path: string[]) => {
    // path vacío = "Todos"
    setSelectedPath(path.length === 0 ? null : path)
  }

  const handleToggleVisible = () => {
    onToggleAll(visibleIndices)
  }

  const rowVirtualizer = useVirtualizer({
    count: filteredFeatures.length,
    getScrollElement: () => listContainerRef.current,
    estimateSize: () => 56,
    overscan: 5,
    getItemKey: (index) => filteredFeatures[index].originalIndex,
  })

  // Reset scroll when filter changes
  const prevFilterKeyRef = useRef(selectedPath?.join('/') ?? '')
  useEffect(() => {
    const key = selectedPath?.join('/') ?? ''
    if (key !== prevFilterKeyRef.current) {
      rowVirtualizer.scrollToOffset(0)
      prevFilterKeyRef.current = key
    }
  }, [selectedPath, rowVirtualizer])

  return (
    <>
      <DialogHeader>
        <DialogTitle>Preview de Importación</DialogTitle>
        <DialogDescription>
          {parseResult.features.length} features detectadas desde {fileName}
          {inferringNatures && (
            <span className="ml-2 inline-flex items-center gap-1 text-xs">
              <Loader2 className="h-3 w-3 animate-spin" />
              Infiriendo naturalezas...
            </span>
          )}
        </DialogDescription>
        {natureInferenceStats && (
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground mt-1">
            {natureInferenceStats.alreadySet > 0 && (
              <span>{natureInferenceStats.alreadySet} del CSV</span>
            )}
            {natureInferenceStats.heuristicInferred > 0 && (
              <span>{natureInferenceStats.heuristicInferred} por nombre</span>
            )}
            {natureInferenceStats.aiInferred > 0 && (
              <span>{natureInferenceStats.aiInferred} por IA</span>
            )}
            {natureInferenceStats.unchanged > 0 && (
              <span>{natureInferenceStats.unchanged} sin inferir</span>
            )}
          </div>
        )}
      </DialogHeader>

      {/* Warnings */}
      {parseResult.warnings.length > 0 && (
        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
          <div className="flex items-center gap-2 text-yellow-500 text-sm font-medium mb-2">
            <AlertTriangle className="h-4 w-4" />
            {parseResult.warnings.length} advertencias
          </div>
          <div className="text-xs text-muted-foreground max-h-20 overflow-auto space-y-1">
            {parseResult.warnings.slice(0, 5).map((w, i) => (
              <div key={i}>{w}</div>
            ))}
            {parseResult.warnings.length > 5 && (
              <div>+{parseResult.warnings.length - 5} más...</div>
            )}
          </div>
        </div>
      )}

      {/* Options */}
      <div className="flex items-center gap-4 py-2">
        <div className="flex items-center gap-2">
          <label className="text-sm text-muted-foreground">Modo:</label>
          <select
            value={mode}
            onChange={(e) => onModeChange(e.target.value as 'merge' | 'replace')}
            className="text-sm bg-background border border-border rounded px-2 py-1"
          >
            <option value="merge">Fusionar</option>
            <option value="replace">Reemplazar existentes</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={skipDuplicates}
            onChange={(e) => onSkipDuplicatesChange(e.target.checked)}
            className="rounded"
          />
          <span className="text-muted-foreground">Omitir duplicados</span>
        </label>
      </div>

      {/* Features — dos paneles o lista plana */}
      <div className="flex-1 border border-border rounded-lg overflow-hidden min-h-0 flex">
        {/* Panel izquierdo: Árbol navegable */}
        {featureTree && (
          <div className="w-56 shrink-0 border-r border-border overflow-auto bg-muted/20">
            <HierarchyTreePreview
              nodes={featureTree}
              onSelectNode={handleSelectNode}
              selectedPath={selectedPath}
              showAllOption={{
                label: 'Todas',
                count: parseResult.features.length,
              }}
              className="border-0 rounded-none bg-transparent"
            />
            {/* Stats en footer */}
            {duplicateCount > 0 && (
              <div className="px-3 py-2 border-t border-border">
                <span className="text-xs text-yellow-600">
                  {duplicateCount} duplicado{duplicateCount !== 1 ? 's' : ''}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Panel derecho: Lista de features */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Breadcrumb + select all */}
          <div className="flex items-center justify-between px-3 py-2 bg-muted/50 border-b border-border">
            <label className="flex items-center gap-2 text-sm cursor-pointer min-w-0">
              <input
                type="checkbox"
                checked={allVisibleSelected}
                onChange={handleToggleVisible}
                className="rounded shrink-0"
              />
              <span className="truncate">
                {selectedPath && selectedPath.length > 0
                  ? selectedPath.join(' \u2192 ')
                  : 'Seleccionar todas'}
              </span>
            </label>
            <span className="text-xs text-muted-foreground shrink-0 ml-2">
              {visibleSelectedCount}/{filteredFeatures.length}
            </span>
          </div>

          {/* Lista de features filtradas (virtualizada) */}
          <div ref={listContainerRef} className="overflow-auto flex-1 max-h-[300px]">
            {filteredFeatures.length > 0 ? (
              <div
                style={{
                  height: `${rowVirtualizer.getTotalSize()}px`,
                  width: '100%',
                  position: 'relative',
                }}
              >
                {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                  const { feature, originalIndex } = filteredFeatures[virtualRow.index]
                  return (
                    <div
                      key={originalIndex}
                      data-index={virtualRow.index}
                      ref={rowVirtualizer.measureElement}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        transform: `translateY(${virtualRow.start}px)`,
                      }}
                    >
                      <FeatureRow
                        feature={feature}
                        index={originalIndex}
                        isDuplicate={existingNamesSet.has(feature.name.toLowerCase())}
                        isSelected={selectedFeatures.has(originalIndex)}
                        displayNature={
                          editedNatures.has(originalIndex)
                            ? editedNatures.get(originalIndex)
                            : (feature.nature as NodeNature | null)
                        }
                        onToggle={onToggleFeature}
                        onNatureChange={onNatureChange}
                      />
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
                No hay features en este grupo
              </div>
            )}
          </div>
        </div>
      </div>

      {error && <div className="text-sm text-red-500">{error}</div>}

      <DialogFooter>
        <Button variant="outline" onClick={onBack} disabled={loading}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Atrás
        </Button>
        <Button onClick={onImport} disabled={loading || selectedFeatures.size === 0}>
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Importando...
            </>
          ) : (
            <>
              <Upload className="h-4 w-4 mr-2" />
              Importar {selectedFeatures.size} features
            </>
          )}
        </Button>
      </DialogFooter>
    </>
  )
}

// Step 3: Importing
interface ImportingStepProps {
  progress: import('@shared/types').ImportProgress | null
  cancelling: boolean
  onCancel: () => void
}

function ImportingStep({ progress, cancelling, onCancel }: ImportingStepProps) {
  const percentage = progress
    ? Math.round((progress.globalCurrent / progress.globalTotal) * 100)
    : 0

  const etaText = useMemo(() => {
    if (!progress || progress.globalCurrent < 3) return null
    const elapsed = Date.now() - progress.startedAt
    const rate = progress.globalCurrent / elapsed
    const remaining = progress.globalTotal - progress.globalCurrent
    const etaMs = remaining / rate

    if (etaMs < 1000) return '<1s'
    if (etaMs < 60000) return `~${Math.ceil(etaMs / 1000)}s`
    return `~${Math.ceil(etaMs / 60000)}min`
  }, [progress])

  const phases = [
    { key: 'containers', label: 'Estructura' },
    { key: 'features', label: 'Elementos' },
    { key: 'finalizing', label: 'Commits' },
  ] as const

  return (
    <div className="flex flex-col items-center justify-center py-12 gap-4">
      <Loader2 className="h-10 w-10 animate-spin text-primary" />

      {progress ? (
        <>
          {/* Progress bar */}
          <div className="w-full max-w-xs">
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-300"
                style={{ width: `${percentage}%` }}
              />
            </div>
            <div className="flex justify-between mt-1">
              <p className="text-xs text-muted-foreground">{percentage}%</p>
              {etaText && <p className="text-xs text-muted-foreground">{etaText} restante</p>}
            </div>
          </div>

          {/* Phase info */}
          <div className="text-center">
            <p className="text-sm text-foreground">
              {progress.phase === 'containers'
                ? `Creando estructura ${progress.current} de ${progress.total}...`
                : progress.phase === 'finalizing'
                  ? 'Vinculando commits...'
                  : `Importando elemento ${progress.current} de ${progress.total}`}
            </p>
            {progress.phase !== 'finalizing' && (
              <p className="text-xs text-muted-foreground mt-1 truncate max-w-[280px]">
                {progress.featureName}
              </p>
            )}
          </div>

          {/* Phase stepper */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {phases.map((p, i) => (
              <span key={p.key} className="flex items-center gap-2">
                {i > 0 && <span>→</span>}
                <span className={cn(progress.phase === p.key && 'text-primary font-medium')}>
                  {p.label}
                </span>
              </span>
            ))}
          </div>

          {/* Cancel button */}
          <Button variant="outline" size="sm" onClick={onCancel} disabled={cancelling}>
            {cancelling ? (
              <>
                <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                Cancelando...
              </>
            ) : (
              'Cancelar importación'
            )}
          </Button>
        </>
      ) : (
        <p className="text-muted-foreground">Preparando importación...</p>
      )}
    </div>
  )
}

// Step 4: Result

const ERROR_TYPE_LABELS: Record<ImportErrorType, string> = {
  duplicate: 'Duplicados',
  missing_required: 'Campos faltantes',
  invalid_value: 'Valores inválidos',
  parent_not_found: 'Padre no encontrado',
  other: 'Otros errores',
}

function generateErrorsCsv(errors: ImportError[]): string {
  const headers = ['nombre', 'descripcion', 'keywords', 'naturaleza', 'motivo_error']
  const rows = errors.map((e) => [
    e.originalData.name,
    e.originalData.description || '',
    (e.originalData.keywords || []).join('; '),
    e.originalData.nature || '',
    `[${e.errorType}] ${e.message}`,
  ])

  const escape = (v: string) => {
    if (v.includes(',') || v.includes('"') || v.includes('\n')) {
      return `"${v.replace(/"/g, '""')}"`
    }
    return v
  }

  return [headers.join(','), ...rows.map((row) => row.map(escape).join(','))].join('\n')
}

interface ResultStepProps {
  result: {
    success: boolean
    cancelled?: boolean
    imported: number
    importedFeatures?: number
    createdContainers?: number
    skipped: number
    replaced: number
    errors: ImportError[]
    featureIds?: string[]
  }
  error: string | null
  loading: boolean
  onDone: () => void
  onRetry: () => void
  onDiscard: () => void
}

function ResultStep({ result, error, loading, onDone, onRetry, onDiscard }: ResultStepProps) {
  const hasErrors = result.errors.length > 0
  const hasContainers = (result.createdContainers ?? 0) > 0
  const isPartial = result.success && hasErrors
  const totalAttempted =
    (result.importedFeatures ?? result.imported) +
    result.replaced +
    result.skipped +
    result.errors.length

  // Agrupar errores por tipo
  const errorSummary = useMemo(() => {
    const summary = new Map<ImportErrorType, number>()
    for (const err of result.errors) {
      summary.set(err.errorType, (summary.get(err.errorType) || 0) + 1)
    }
    return summary
  }, [result.errors])

  const handleDownloadErrors = () => {
    const csv = generateErrorsCsv(result.errors)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `errores-import-${result.errors.length}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  // Cancelled state
  if (result.cancelled) {
    return (
      <>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-yellow-500" />
            Importación cancelada
          </DialogTitle>
          <DialogDescription>
            {result.imported > 0
              ? `Se importaron ${result.imported} elementos antes de cancelar.`
              : 'No se importó ningún elemento.'}
          </DialogDescription>
        </DialogHeader>

        {result.imported > 0 && (
          <div className="py-6">
            <div
              className={cn(
                'grid gap-4 text-center',
                hasContainers ? 'grid-cols-2' : 'grid-cols-1'
              )}
            >
              {hasContainers ? (
                <>
                  <div className="p-4 bg-green-500/10 rounded-lg">
                    <div className="text-2xl font-bold text-green-500">
                      {result.importedFeatures}
                    </div>
                    <div className="text-sm text-muted-foreground">Elementos importados</div>
                  </div>
                  <div className="p-4 bg-purple-500/10 rounded-lg">
                    <div className="text-2xl font-bold text-purple-500">
                      {result.createdContainers}
                    </div>
                    <div className="text-sm text-muted-foreground">Contenedores creados</div>
                  </div>
                </>
              ) : (
                <div className="p-4 bg-green-500/10 rounded-lg">
                  <div className="text-2xl font-bold text-green-500">{result.imported}</div>
                  <div className="text-sm text-muted-foreground">Elementos importados</div>
                </div>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="gap-2">
          {result.imported > 0 && (
            <Button variant="outline" onClick={onDiscard} disabled={loading}>
              {loading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4 mr-2" />
              )}
              Descartar importados
            </Button>
          )}
          <Button onClick={onDone}>
            {result.imported > 0 ? `Conservar ${result.imported} elementos` : 'Cerrar'}
          </Button>
        </DialogFooter>
      </>
    )
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          {!result.success && !hasErrors ? (
            <X className="h-5 w-5 text-red-500" />
          ) : isPartial ? (
            <AlertTriangle className="h-5 w-5 text-yellow-500" />
          ) : hasErrors && !result.success ? (
            <X className="h-5 w-5 text-red-500" />
          ) : (
            <Check className="h-5 w-5 text-green-500" />
          )}
          {!result.success && !hasErrors
            ? 'Error en importación'
            : isPartial
              ? 'Importación parcial'
              : hasErrors
                ? 'Error en importación'
                : 'Importación completada'}
        </DialogTitle>
        {isPartial && (
          <DialogDescription>
            {result.imported + result.replaced} de {totalAttempted} elementos importados
            correctamente
          </DialogDescription>
        )}
      </DialogHeader>

      <div className="py-6 space-y-4">
        {hasContainers ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-4 text-center">
              <div className="p-4 bg-green-500/10 rounded-lg">
                <div className="text-2xl font-bold text-green-500">{result.importedFeatures}</div>
                <div className="text-sm text-muted-foreground">Elementos importados</div>
              </div>
              <div className="p-4 bg-purple-500/10 rounded-lg">
                <div className="text-2xl font-bold text-purple-500">{result.createdContainers}</div>
                <div className="text-sm text-muted-foreground">Contenedores creados</div>
              </div>
            </div>
            <div
              className={cn('grid gap-4 text-center', hasErrors ? 'grid-cols-3' : 'grid-cols-2')}
            >
              <div className="p-3 bg-blue-500/10 rounded-lg">
                <div className="text-lg font-bold text-blue-500">{result.replaced}</div>
                <div className="text-xs text-muted-foreground">Reemplazadas</div>
              </div>
              <div className="p-3 bg-yellow-500/10 rounded-lg">
                <div className="text-lg font-bold text-yellow-500">{result.skipped}</div>
                <div className="text-xs text-muted-foreground">Omitidas</div>
              </div>
              {hasErrors && (
                <div className="p-3 bg-red-500/10 rounded-lg">
                  <div className="text-lg font-bold text-red-500">{result.errors.length}</div>
                  <div className="text-xs text-muted-foreground">Con errores</div>
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground text-center">
              Total: {result.imported} elementos en el mapa ({result.importedFeatures} del CSV +{' '}
              {result.createdContainers} nodos de jerarquía)
            </p>
          </div>
        ) : (
          <div className={cn('grid gap-4 text-center', hasErrors ? 'grid-cols-4' : 'grid-cols-3')}>
            <div className="p-4 bg-green-500/10 rounded-lg">
              <div className="text-2xl font-bold text-green-500">{result.imported}</div>
              <div className="text-sm text-muted-foreground">Importadas</div>
            </div>
            <div className="p-4 bg-blue-500/10 rounded-lg">
              <div className="text-2xl font-bold text-blue-500">{result.replaced}</div>
              <div className="text-sm text-muted-foreground">Reemplazadas</div>
            </div>
            <div className="p-4 bg-yellow-500/10 rounded-lg">
              <div className="text-2xl font-bold text-yellow-500">{result.skipped}</div>
              <div className="text-sm text-muted-foreground">Omitidas</div>
            </div>
            {hasErrors && (
              <div className="p-4 bg-red-500/10 rounded-lg">
                <div className="text-2xl font-bold text-red-500">{result.errors.length}</div>
                <div className="text-sm text-muted-foreground">Con errores</div>
              </div>
            )}
          </div>
        )}

        {/* Error summary by category */}
        {hasErrors && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-red-500 text-sm font-medium">
                <AlertTriangle className="h-4 w-4" />
                {result.errors.length} error{result.errors.length !== 1 ? 'es' : ''}
              </div>
              <button
                onClick={handleDownloadErrors}
                className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Descargar CSV
              </button>
            </div>
            <div className="text-xs text-muted-foreground space-y-1">
              {Array.from(errorSummary.entries()).map(([type, count]) => (
                <div key={type} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                  <span>
                    {count} {ERROR_TYPE_LABELS[type].toLowerCase()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && !hasErrors && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
            <div className="text-sm text-red-500">{error}</div>
          </div>
        )}
      </div>

      <DialogFooter className="gap-2">
        {hasErrors && (
          <Button variant="outline" onClick={onRetry}>
            <RotateCcw className="h-4 w-4 mr-2" />
            Reintentar fallidos ({result.errors.length})
          </Button>
        )}
        <Button onClick={onDone}>{result.success ? 'Listo' : 'Cerrar'}</Button>
      </DialogFooter>
    </>
  )
}
