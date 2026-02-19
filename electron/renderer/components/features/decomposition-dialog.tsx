import { useState, useEffect } from 'react'
import {
  BrainCircuit,
  Split,
  Check,
  Loader2,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  Edit2,
  Clock,
  ArrowRight,
  GitBranch,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { Button } from '../ui'
import { Textarea } from '../ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog'
import { useFeatureDecomposition } from '../../hooks/use-feature-decomposition'
import { NatureBadge } from './nature-badge'
import { getHierarchyLevel } from '../../../../shared/constants/hierarchy.constants'
import type { LocalFeature } from '../../../../shared/types/feature.types'
import type { SuggestedSubtask } from '../../../../shared/types/ai-analysis.types'

interface DecompositionDialogProps {
  projectId: string
  feature: LocalFeature | null
  depth?: number
  isOpen: boolean
  onClose: () => void
  onCreated?: () => void
  className?: string
}

export function DecompositionDialog({
  projectId,
  feature,
  depth,
  isOpen,
  onClose,
  onCreated,
  className,
}: DecompositionDialogProps) {
  const {
    decomposition,
    decomposing,
    creating,
    error,
    decompose,
    createSubtasks,
    editSubtask,
    removeSubtask,
    addSubtask,
    reset,
    clearError,
  } = useFeatureDecomposition(projectId)

  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editForm, setEditForm] = useState<Partial<SuggestedSubtask>>({})
  const [createInMonday, setCreateInMonday] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)

  // Analizar al abrir
  useEffect(() => {
    if (isOpen && feature && !decomposition) {
      decompose(feature.id)
    }
  }, [isOpen, feature, decomposition, decompose])

  // Reset al cerrar
  useEffect(() => {
    if (!isOpen) {
      reset()
      setEditingIndex(null)
      setShowAddForm(false)
    }
  }, [isOpen, reset])

  if (!feature) return null

  const level = getHierarchyLevel(depth ?? 3)
  const childLabel = level.childLabel

  const handleCreate = async () => {
    if (!decomposition || decomposition.subtasks.length === 0) return

    const result = await createSubtasks(feature.id, decomposition.subtasks, { createInMonday })

    if (result && result.totalCreated > 0) {
      onCreated?.()
      onClose()
    }
  }

  const handleEditStart = (index: number) => {
    setEditingIndex(index)
    setEditForm({ ...decomposition!.subtasks[index] })
  }

  const handleEditSave = () => {
    if (editingIndex !== null && editForm.name) {
      editSubtask(editingIndex, editForm as SuggestedSubtask)
      setEditingIndex(null)
      setEditForm({})
    }
  }

  const handleEditCancel = () => {
    setEditingIndex(null)
    setEditForm({})
  }

  const handleAddSubtask = () => {
    if (editForm.name) {
      addSubtask({
        name: editForm.name,
        description: editForm.description || '',
        estimatedEffort: editForm.estimatedEffort || 'medium',
        suggestedStatus: editForm.suggestedStatus || 'Pendiente',
        dependencies: [],
      })
      setEditForm({})
      setShowAddForm(false)
    }
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent
        className={cn(
          'w-[600px] max-w-[600px] max-h-[80vh] p-0 flex flex-col overflow-hidden',
          className
        )}
      >
        {/* Header */}
        <DialogHeader className="px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <Split className="w-5 h-5 text-purple-500" />
            <div>
              <DialogTitle className="text-base font-semibold">
                Descomponer {level.displayName.toLowerCase()}
              </DialogTitle>
              <DialogDescription className="text-sm truncate max-w-[400px]">
                Sugerir {childLabel} para &ldquo;{feature.name}&rdquo;
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {error && (
            <div className="m-4 p-3 bg-destructive/10 border border-destructive/30 rounded-lg flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-destructive mt-0.5" />
              <div className="flex-1">
                <p className="text-sm text-destructive">{error}</p>
                <Button
                  variant="link"
                  size="sm"
                  className="p-0 h-auto text-xs"
                  onClick={clearError}
                >
                  Cerrar
                </Button>
              </div>
            </div>
          )}

          {decomposing && (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground mb-4" />
              <p className="text-sm text-muted-foreground">Analizando con IA...</p>
              <p className="text-xs text-muted-foreground">Generando {childLabel} sugeridos</p>
            </div>
          )}

          {!decomposing && decomposition && (
            <div className="p-4 space-y-4">
              {/* Reasoning */}
              <div className="bg-muted/30 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-2">
                  <BrainCircuit className="w-4 h-4 text-primary" />
                  <span className="text-sm font-medium">Razonamiento IA</span>
                  <span
                    className={cn(
                      'ml-auto px-2 py-0.5 rounded text-xs',
                      decomposition.confidence >= 0.7
                        ? 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400'
                        : decomposition.confidence >= 0.5
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400'
                          : 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400'
                    )}
                  >
                    {Math.round(decomposition.confidence * 100)}% confianza
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">{decomposition.reasoning}</p>
              </div>

              {/* Subtasks List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium">
                    {childLabel.charAt(0).toUpperCase() + childLabel.slice(1)} sugeridos (
                    {decomposition.subtasks.length})
                  </h3>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAddForm(true)}
                    disabled={showAddForm}
                  >
                    <Plus className="w-4 h-4" />
                    Agregar
                  </Button>
                </div>

                {/* Add Form */}
                {showAddForm && (
                  <div className="bg-muted/50 rounded-lg p-3 space-y-2">
                    <input
                      type="text"
                      placeholder="Nombre del sub-elemento"
                      value={editForm.name || ''}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      className="w-full px-3 py-1.5 bg-background border border-border rounded text-sm"
                      autoFocus
                    />
                    <Textarea
                      placeholder="Descripción (opcional)"
                      value={editForm.description || ''}
                      onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                      rows={2}
                      className="min-h-0 py-1.5 resize-none"
                    />
                    <div className="flex items-center gap-2">
                      <select
                        value={editForm.estimatedEffort || 'medium'}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            estimatedEffort: e.target.value as SuggestedSubtask['estimatedEffort'],
                          })
                        }
                        className="px-2 py-1 bg-background border border-border rounded text-sm"
                      >
                        <option value="small">Pequeña (1 día)</option>
                        <option value="medium">Mediana (2-3 días)</option>
                        <option value="large">Grande (4+ días)</option>
                      </select>
                      <div className="flex-1" />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setShowAddForm(false)
                          setEditForm({})
                        }}
                      >
                        Cancelar
                      </Button>
                      <Button size="sm" onClick={handleAddSubtask} disabled={!editForm.name}>
                        <Plus className="w-4 h-4" />
                        Agregar
                      </Button>
                    </div>
                  </div>
                )}

                {/* Subtask Cards */}
                <div className="space-y-2">
                  {decomposition.subtasks.map((subtask, index) =>
                    editingIndex === index ? (
                      <EditSubtaskForm
                        key={index}
                        form={editForm}
                        onChange={setEditForm}
                        onSave={handleEditSave}
                        onCancel={handleEditCancel}
                      />
                    ) : (
                      <SubtaskCard
                        key={index}
                        subtask={subtask}
                        onEdit={() => handleEditStart(index)}
                        onRemove={() => removeSubtask(index)}
                      />
                    )
                  )}
                </div>

                {decomposition.subtasks.length === 0 && !showAddForm && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Split className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p>No hay {childLabel} definidos</p>
                    <p className="text-sm">Agrega {childLabel} manualmente</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-border bg-muted/30">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={createInMonday}
                onChange={(e) => setCreateInMonday(e.target.checked)}
                className="rounded"
              />
              <span>Crear items en Monday</span>
            </label>

            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={onClose}>
                Cancelar
              </Button>
              <Button
                onClick={handleCreate}
                disabled={creating || !decomposition || decomposition.subtasks.length === 0}
              >
                {creating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creando...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Crear {decomposition?.subtasks.length || 0} {childLabel}
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

interface SubtaskCardProps {
  subtask: SuggestedSubtask
  onEdit: () => void
  onRemove: () => void
}

function SubtaskCard({ subtask, onEdit, onRemove }: SubtaskCardProps) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="bg-muted/30 rounded-lg p-3">
      <div className="flex items-start gap-2">
        <button onClick={() => setExpanded(!expanded)} className="mt-1">
          {expanded ? (
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-purple-500" />
            <span className="font-medium truncate">{subtask.name}</span>
            {subtask.suggestedNature && (
              <NatureBadge nature={subtask.suggestedNature} variant="icon-only" />
            )}
          </div>

          {!expanded && subtask.description && (
            <p className="text-sm text-muted-foreground mt-0.5 line-clamp-1">
              {subtask.description}
            </p>
          )}
        </div>

        <EffortBadge effort={subtask.estimatedEffort} />

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={onEdit}
            aria-label="Editar sub-elemento"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-destructive"
            onClick={onRemove}
            aria-label="Eliminar sub-elemento"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 ml-6 space-y-2">
          {subtask.description && (
            <p className="text-sm text-muted-foreground">{subtask.description}</p>
          )}

          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {subtask.suggestedStatus}
            </span>
            {subtask.suggestedGroup && <span>Grupo: {subtask.suggestedGroup}</span>}
          </div>

          {subtask.dependencies.length > 0 && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <ArrowRight className="w-3 h-3" />
              Depende de: {subtask.dependencies.join(', ')}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

interface EditSubtaskFormProps {
  form: Partial<SuggestedSubtask>
  onChange: (form: Partial<SuggestedSubtask>) => void
  onSave: () => void
  onCancel: () => void
}

function EditSubtaskForm({ form, onChange, onSave, onCancel }: EditSubtaskFormProps) {
  return (
    <div className="bg-blue-50 dark:bg-blue-950/30 rounded-lg p-3 space-y-2 border border-blue-200 dark:border-blue-800">
      <input
        type="text"
        value={form.name || ''}
        onChange={(e) => onChange({ ...form, name: e.target.value })}
        className="w-full px-3 py-1.5 bg-background border border-border rounded text-sm"
        autoFocus
      />
      <Textarea
        value={form.description || ''}
        onChange={(e) => onChange({ ...form, description: e.target.value })}
        rows={2}
        className="min-h-0 py-1.5 resize-none"
      />
      <div className="flex items-center gap-2">
        <select
          value={form.estimatedEffort || 'medium'}
          onChange={(e) =>
            onChange({
              ...form,
              estimatedEffort: e.target.value as SuggestedSubtask['estimatedEffort'],
            })
          }
          className="px-2 py-1 bg-background border border-border rounded text-sm"
        >
          <option value="small">Pequeña</option>
          <option value="medium">Mediana</option>
          <option value="large">Grande</option>
        </select>
        <select
          value={form.suggestedStatus || 'Pendiente'}
          onChange={(e) => onChange({ ...form, suggestedStatus: e.target.value })}
          className="px-2 py-1 bg-background border border-border rounded text-sm"
        >
          <option value="Pendiente">Pendiente</option>
          <option value="En Progreso">En Progreso</option>
          <option value="Bloqueado">Bloqueado</option>
        </select>
        <div className="flex-1" />
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancelar
        </Button>
        <Button size="sm" onClick={onSave} disabled={!form.name}>
          <Check className="w-4 h-4" />
          Guardar
        </Button>
      </div>
    </div>
  )
}

interface EffortBadgeProps {
  effort: SuggestedSubtask['estimatedEffort']
}

function EffortBadge({ effort }: EffortBadgeProps) {
  const config = {
    small: {
      label: 'S',
      color: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400',
      title: 'Pequeña (~1 día)',
    },
    medium: {
      label: 'M',
      color: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
      title: 'Mediana (~2-3 días)',
    },
    large: {
      label: 'L',
      color: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400',
      title: 'Grande (~4+ días)',
    },
  }

  const { label, color, title } = config[effort]

  return (
    <span className={cn('px-2 py-0.5 rounded text-xs font-medium', color)} title={title}>
      {label}
    </span>
  )
}
