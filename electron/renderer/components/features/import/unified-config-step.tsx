import { useState, useMemo, useEffect, useRef } from 'react'
import {
  DndContext,
  DragOverlay,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  GripVertical,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowDownToLine,
  ArrowUpToLine,
  Loader2,
  TreePine,
  Brain,
} from 'lucide-react'
import { DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../ui/dialog'
import { Button } from '../../ui/button'
import { Label } from '../../ui/label'
import { Switch } from '../../ui/switch'
import { Badge } from '../../ui/badge'
import { Select } from '../../ui/select'
import { cn } from '../../../lib/utils'
import { AIAnalysisStatus } from './ai-analysis-status'
import { HierarchyTreePreview } from './hierarchy-tree-preview'
import type {
  CsvAnalysisResult,
  AnalyzedColumn,
  ImportConfiguration,
  ClassifierConfig,
  HierarchyNode,
  AnalysisStage,
} from '@shared/types/classifier.types'

interface UnifiedConfigStepProps {
  analysis: CsvAnalysisResult
  analysisStage: AnalysisStage
  hierarchyPreview: HierarchyNode[]
  loading?: boolean
  aiAvailable: boolean
  useAIForInference: boolean
  onToggleAI: (useAI: boolean) => void
  onConfigComplete: (config: ImportConfiguration) => void
  onRegeneratePreview: (classifiers: string[]) => void
  onBack: () => void
}

/** Cuenta recursivamente todos los nodos contenedor del árbol de preview */
function countContainerNodes(nodes: HierarchyNode[]): number {
  return nodes.reduce((acc, n) => acc + 1 + countContainerNodes(n.children), 0)
}

export function UnifiedConfigStep({
  analysis,
  analysisStage,
  hierarchyPreview,
  loading,
  aiAvailable,
  useAIForInference,
  onToggleAI,
  onConfigComplete,
  onRegeneratePreview,
  onBack,
}: UnifiedConfigStepProps) {
  // Estado de configuración
  const [nameColumn, setNameColumn] = useState<string>('')
  const [descriptionColumn, setDescriptionColumn] = useState<string>('')
  const [keywordsColumn, setKeywordsColumn] = useState<string>('')
  const [patternsColumn, setPatternsColumn] = useState<string>('')
  const [natureColumn, setNatureColumn] = useState<string>('')

  // Clasificadores con orden y estado habilitado
  const [classifiers, setClassifiers] = useState<ClassifierConfig[]>([])

  // Metadata seleccionada
  const [selectedMetadata, setSelectedMetadata] = useState<Set<string>>(new Set())

  // Ref para controlar inicialización única
  const initializedRef = useRef(false)

  // Inicializar desde el análisis SOLO UNA VEZ
  useEffect(() => {
    // Solo inicializar si no se ha hecho antes y el análisis es exitoso
    if (initializedRef.current || !analysis.success) return
    initializedRef.current = true

    // Buscar columnas por tipo
    const nameCol = analysis.columns.find((c) => c.suggestedMapping === 'name')
    const descCol = analysis.columns.find((c) => c.suggestedMapping === 'description')
    const kwCol = analysis.columns.find((c) => c.suggestedMapping === 'keywords')
    const patCol = analysis.columns.find((c) => c.suggestedMapping === 'patterns')
    const natCol = analysis.columns.find((c) => c.suggestedMapping === 'nature')

    if (nameCol) setNameColumn(nameCol.csvColumn)
    if (descCol) setDescriptionColumn(descCol.csvColumn)
    if (kwCol) setKeywordsColumn(kwCol.csvColumn)
    if (patCol) setPatternsColumn(patCol.csvColumn)
    if (natCol) setNatureColumn(natCol.csvColumn)

    // Inicializar clasificadores
    const classifierCols = analysis.columns
      .filter((c) => c.suggestedMapping === 'classifier')
      .sort((a, b) => (a.hierarchyOrder ?? 0) - (b.hierarchyOrder ?? 0))
      .map((c, idx) => ({
        csvColumn: c.csvColumn,
        name: c.normalizedName,
        displayName: c.displayName,
        orderIndex: idx,
        enabled: true,
      }))
    setClassifiers(classifierCols)

    // Inicializar metadata seleccionada (todas activadas por defecto si no están vacías)
    const metadataCols = analysis.columns
      .filter((c) => c.suggestedMapping === 'metadata' && !c.stats.isEmpty)
      .map((c) => c.csvColumn)
    setSelectedMetadata(new Set(metadataCols))
  }, [analysis])

  // Columnas disponibles para selects
  const availableForName = useMemo(() => {
    return analysis.columns.filter(
      (c) => c.suggestedMapping !== 'ignore' && c.suggestedMapping !== 'classifier'
    )
  }, [analysis.columns])

  const availableForOptional = useMemo(() => {
    // Mostrar todas las columnas: primero las no-ignoradas, luego las ignoradas
    // Esto permite al usuario seleccionar manualmente cualquier columna
    const nonIgnored = analysis.columns.filter((c) => c.suggestedMapping !== 'ignore')
    const ignored = analysis.columns.filter((c) => c.suggestedMapping === 'ignore')
    return [...nonIgnored, ...ignored]
  }, [analysis.columns])

  // Metadata disponible (incluyendo columnas movidas desde classifier)
  const metadataColumns = useMemo(() => {
    // Obtener csvColumns de los clasificadores actuales
    const classifierCsvColumns = new Set(classifiers.map((c) => c.csvColumn))

    return analysis.columns.filter((c) => {
      // Incluir si está en selectedMetadata (movidas manualmente)
      if (selectedMetadata.has(c.csvColumn)) return true
      // Incluir si fue sugerida como metadata y no está en classifiers
      if (c.suggestedMapping === 'metadata' && !classifierCsvColumns.has(c.csvColumn)) return true
      if (
        analysis.suggestedMetadata.includes(c.csvColumn) &&
        !classifierCsvColumns.has(c.csvColumn)
      )
        return true
      return false
    })
  }, [analysis.columns, analysis.suggestedMetadata, classifiers, selectedMetadata])

  // Drag and drop para reordenar clasificadores
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const [activeClassifier, setActiveClassifier] = useState<ClassifierConfig | null>(null)

  const handleDragStart = (event: DragStartEvent) => {
    const classifier = classifiers.find((c) => c.csvColumn === event.active.id)
    if (classifier) setActiveClassifier(classifier)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveClassifier(null)

    if (over && active.id !== over.id) {
      setClassifiers((items) => {
        const oldIndex = items.findIndex((c) => c.csvColumn === active.id)
        const newIndex = items.findIndex((c) => c.csvColumn === over.id)
        const newItems = arrayMove(items, oldIndex, newIndex)
        // Actualizar orderIndex
        return newItems.map((c, idx) => ({ ...c, orderIndex: idx }))
      })
    }
  }

  // Regenerar preview cuando cambian los clasificadores
  useEffect(() => {
    const enabledClassifiers = classifiers
      .filter((c) => c.enabled)
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((c) => c.csvColumn)

    // Debounce para evitar llamadas excesivas
    const timeoutId = setTimeout(() => {
      onRegeneratePreview(enabledClassifiers)
    }, 300)

    return () => clearTimeout(timeoutId)
  }, [classifiers, onRegeneratePreview])

  // Toggle clasificador
  const toggleClassifier = (csvColumn: string) => {
    setClassifiers((items) =>
      items.map((c) => (c.csvColumn === csvColumn ? { ...c, enabled: !c.enabled } : c))
    )
  }

  // Toggle metadata
  const toggleMetadata = (csvColumn: string) => {
    setSelectedMetadata((prev) => {
      const next = new Set(prev)
      if (next.has(csvColumn)) {
        next.delete(csvColumn)
      } else {
        next.add(csvColumn)
      }
      return next
    })
  }

  // Mover classifier a metadata
  const moveToMetadata = (csvColumn: string) => {
    // Remover de classifiers
    setClassifiers((items) => {
      const filtered = items.filter((c) => c.csvColumn !== csvColumn)
      // Reindexar orderIndex
      return filtered.map((c, idx) => ({ ...c, orderIndex: idx }))
    })
    // Agregar a metadata
    setSelectedMetadata((prev) => new Set([...prev, csvColumn]))
  }

  // Mover metadata a classifier
  const moveToClassifier = (csvColumn: string) => {
    const column = analysis.columns.find((c) => c.csvColumn === csvColumn)
    if (!column) return

    // Remover de metadata
    setSelectedMetadata((prev) => {
      const next = new Set(prev)
      next.delete(csvColumn)
      return next
    })
    // Agregar a classifiers al final
    setClassifiers((items) => [
      ...items,
      {
        csvColumn: column.csvColumn,
        name: column.normalizedName,
        displayName: column.displayName,
        orderIndex: items.length,
        enabled: true,
      },
    ])
  }

  // Validación
  const isValid = nameColumn !== ''

  // Construir configuración final
  const buildConfiguration = (): ImportConfiguration => {
    const enabledClassifiers = classifiers
      .filter((c) => c.enabled)
      .sort((a, b) => a.orderIndex - b.orderIndex)

    return {
      nameColumn,
      descriptionColumn: descriptionColumn || undefined,
      keywordsColumn: keywordsColumn || undefined,
      patternsColumn: patternsColumn || undefined,
      natureColumn: natureColumn || undefined,
      classifiers: enabledClassifiers,
      metadata: Array.from(selectedMetadata),
    }
  }

  const handleContinue = () => {
    if (isValid) {
      onConfigComplete(buildConfiguration())
    }
  }

  const enabledClassifiersCount = classifiers.filter((c) => c.enabled).length

  return (
    <>
      <DialogHeader>
        <DialogTitle>Configurar Importación</DialogTitle>
        <DialogDescription>Configura cómo se mapearán las columnas del CSV</DialogDescription>
      </DialogHeader>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-4 py-4">
        {/* Estado del análisis */}
        <AIAnalysisStatus
          stage={analysisStage}
          aiUsed={analysis.aiUsed}
          aiProvider={analysis.aiProvider}
          confidence={analysis.overallConfidence}
        />

        {/* Toggle de IA para inferencia de naturalezas */}
        <div
          className={cn(
            'flex items-center justify-between rounded-lg border px-4 py-3',
            aiAvailable ? 'border-purple-500/20 bg-purple-500/5' : 'border-muted bg-muted/30'
          )}
        >
          <div className="flex items-center gap-3">
            <Brain className="h-4 w-4 text-purple-500 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium">Inferencia de naturalezas con IA</p>
              <p className="text-xs text-muted-foreground">
                {aiAvailable
                  ? 'La IA clasificará elementos que las heurísticas no puedan resolver'
                  : 'Configura un proveedor en Ajustes → IA para mejorar la precisión'}
              </p>
            </div>
          </div>
          <Switch
            checked={useAIForInference}
            onCheckedChange={onToggleAI}
            disabled={!aiAvailable}
            aria-label="Usar IA para inferencia de naturalezas"
          />
        </div>

        {/* Warnings de IA (filtrar el genérico de "IA no configurada") */}
        {(() => {
          const displayWarnings = analysis.aiWarnings.filter(
            (w) => !w.startsWith('IA no configurada')
          )
          return displayWarnings.length > 0 ? (
            <div className="flex gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3">
              <AlertTriangle className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
              <div className="text-sm">
                <ul className="list-disc list-inside space-y-1">
                  {displayWarnings.map((warning, idx) => (
                    <li key={idx}>{warning}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null
        })()}

        {/* Layout de dos columnas */}
        <div className="grid grid-cols-2 gap-4">
          {/* Columna izquierda: Configuración */}
          <div className="space-y-4">
            {/* Campos básicos */}
            <div className="space-y-3 rounded-lg border p-3">
              <div className="flex items-baseline justify-between">
                <h4 className="text-sm font-medium">Campos Básicos</h4>
                <span className="text-[10px] text-muted-foreground">
                  <span className="text-destructive">*</span> = requerido
                </span>
              </div>

              {/* Nombre (obligatorio) */}
              <div className="space-y-1.5">
                <Label htmlFor="name-column" className="text-xs">
                  Nombre de Feature <span className="text-destructive">*</span>
                </Label>
                <Select
                  id="name-column"
                  value={nameColumn}
                  onChange={(e) => setNameColumn(e.target.value)}
                  className="h-8"
                >
                  <option value="">Seleccionar columna</option>
                  {availableForName.map((col) => (
                    <option key={col.csvColumn} value={col.csvColumn}>
                      {col.csvColumn}
                      {col.suggestedMapping === 'name' ? ' (Sugerido)' : ''}
                    </option>
                  ))}
                </Select>
              </div>

              {/* Descripción (opcional) */}
              <div className="space-y-1.5">
                <Label htmlFor="desc-column" className="text-xs">
                  Descripción <span className="text-muted-foreground font-normal">(opcional)</span>
                </Label>
                <Select
                  id="desc-column"
                  value={descriptionColumn}
                  onChange={(e) => setDescriptionColumn(e.target.value)}
                  className="h-8"
                >
                  <option value="">Ninguna</option>
                  {availableForOptional.map((col) => (
                    <option key={col.csvColumn} value={col.csvColumn}>
                      {col.csvColumn}
                    </option>
                  ))}
                </Select>
              </div>

              {/* Naturaleza (opcional) */}
              <div className="space-y-1.5">
                <Label htmlFor="nature-column" className="text-xs">
                  Naturaleza <span className="text-muted-foreground font-normal">(opcional)</span>
                </Label>
                <Select
                  id="nature-column"
                  value={natureColumn}
                  onChange={(e) => setNatureColumn(e.target.value)}
                  className="h-8"
                >
                  <option value="">Ninguna</option>
                  {availableForOptional.map((col) => (
                    <option key={col.csvColumn} value={col.csvColumn}>
                      {col.csvColumn}
                      {col.suggestedMapping === 'nature' ? ' (Sugerido)' : ''}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {/* Jerarquía */}
            <div className="space-y-3 rounded-lg border border-purple-500/30 bg-purple-500/5 p-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium flex items-center gap-2">
                  <TreePine className="h-4 w-4 text-purple-500" />
                  Jerarquía
                </h4>
                <span className="text-xs text-muted-foreground">
                  {enabledClassifiersCount} nivel{enabledClassifiersCount !== 1 ? 'es' : ''}
                </span>
              </div>

              {classifiers.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No se detectaron columnas jerárquicas
                </p>
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext
                    items={classifiers.map((c) => c.csvColumn)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-1">
                      {classifiers.map((classifier, idx) => (
                        <SortableClassifierItem
                          key={classifier.csvColumn}
                          classifier={classifier}
                          level={idx + 1}
                          column={analysis.columns.find(
                            (c) => c.csvColumn === classifier.csvColumn
                          )}
                          onToggle={() => toggleClassifier(classifier.csvColumn)}
                          onMoveToMetadata={() => moveToMetadata(classifier.csvColumn)}
                        />
                      ))}
                    </div>
                  </SortableContext>

                  <DragOverlay>
                    {activeClassifier && (
                      <div className="rounded border bg-background p-2 shadow-lg">
                        {activeClassifier.displayName}
                      </div>
                    )}
                  </DragOverlay>
                </DndContext>
              )}
            </div>

            {/* Metadata */}
            <div className="space-y-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
              <h4 className="text-sm font-medium">Metadata</h4>

              {metadataColumns.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No se detectaron columnas de metadata
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {metadataColumns.map((col) => {
                    const isSelected = selectedMetadata.has(col.csvColumn)
                    // Verificar si esta columna ya está en classifiers
                    const isInClassifiers = classifiers.some((c) => c.csvColumn === col.csvColumn)
                    if (isInClassifiers) return null

                    return (
                      <div
                        key={col.csvColumn}
                        className={cn(
                          'flex items-center gap-2 rounded border p-2 cursor-pointer transition-colors',
                          isSelected
                            ? 'border-amber-500/50 bg-amber-500/10'
                            : 'border-muted hover:border-muted-foreground/30'
                        )}
                        onClick={() => toggleMetadata(col.csvColumn)}
                      >
                        <Switch
                          checked={isSelected}
                          onCheckedChange={() => toggleMetadata(col.csvColumn)}
                          className="h-4 w-7"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">{col.csvColumn}</p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            {col.stats.samples.slice(0, 2).join(', ')}
                            {col.stats.samples.length > 2 && '...'}
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            moveToClassifier(col.csvColumn)
                          }}
                          className="p-1 text-muted-foreground hover:text-purple-500 transition-colors"
                          title="Mover a jerarquía"
                        >
                          <ArrowUpToLine className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Columna derecha: Preview */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium">Vista Previa del Árbol</h4>
              <span className="text-xs text-muted-foreground">
                {analysis.totalRows} filas
                {hierarchyPreview.length > 0 && (
                  <span className="text-purple-500">
                    {' '}
                    + {countContainerNodes(hierarchyPreview)} contenedores
                  </span>
                )}
              </span>
            </div>

            <HierarchyTreePreview nodes={hierarchyPreview} className="h-[350px]" />
          </div>
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onBack} disabled={loading}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Atrás
        </Button>
        <Button onClick={handleContinue} disabled={!isValid || loading}>
          {loading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <ArrowRight className="mr-2 h-4 w-4" />
          )}
          Continuar
        </Button>
      </DialogFooter>
    </>
  )
}

// Componente sortable para clasificadores
interface SortableClassifierItemProps {
  classifier: ClassifierConfig
  level: number
  column?: AnalyzedColumn
  onToggle: () => void
  onMoveToMetadata: () => void
}

function SortableClassifierItem({
  classifier,
  level,
  column,
  onToggle,
  onMoveToMetadata,
}: SortableClassifierItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: classifier.csvColumn,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex items-center gap-2 rounded border p-2 bg-background',
        isDragging && 'opacity-50',
        classifier.enabled ? 'border-purple-500/50' : 'border-muted opacity-60'
      )}
    >
      <button
        {...attributes}
        {...listeners}
        className="cursor-grab text-muted-foreground hover:text-foreground"
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <Switch checked={classifier.enabled} onCheckedChange={onToggle} className="h-4 w-7" />

      <Badge
        variant="outline"
        className={cn(
          'text-[10px] px-1.5',
          classifier.enabled ? 'border-purple-500 text-purple-600' : ''
        )}
      >
        Nivel {level}
      </Badge>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{classifier.displayName}</p>
        {column && (
          <p className="text-[10px] text-muted-foreground truncate">
            {column.stats.uniqueCount} valores: {column.stats.samples.slice(0, 3).join(', ')}
          </p>
        )}
      </div>

      <button
        onClick={onMoveToMetadata}
        className="p-1 text-muted-foreground hover:text-amber-500 transition-colors"
        title="Mover a metadata"
      >
        <ArrowDownToLine className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}
