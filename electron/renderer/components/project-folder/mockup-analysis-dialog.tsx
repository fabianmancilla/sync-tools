import { useState, useCallback } from 'react'
import { Trash2, ChevronRight, Sparkles } from 'lucide-react'
import { Button } from '../ui'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '../ui/dialog'
import { NatureBadge } from '../features/nature-badge'
import { NatureSelect } from '../features/nature-select'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'
import type { InferredUIElement } from '../../../../shared/types/mockup-analysis.types'
import type { NodeNature } from '../../../../shared/constants/nature.constants'

interface MockupAnalysisDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
  parentFeatureId?: string
  imagePath: string
  elements: InferredUIElement[]
  onCreated: () => Promise<void>
}

export function MockupAnalysisDialog({
  open,
  onOpenChange,
  projectId,
  parentFeatureId,
  imagePath,
  elements: initialElements,
  onCreated,
}: MockupAnalysisDialogProps) {
  const [elements, setElements] = useState<InferredUIElement[]>(initialElements)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const totalCount = countElements(elements)

  const updateElement = useCallback(
    (path: number[], updater: (el: InferredUIElement) => InferredUIElement | null) => {
      setElements((prev) => updateAtPath(prev, path, updater))
    },
    []
  )

  const handleCreate = useCallback(async () => {
    setCreating(true)
    setError(null)
    try {
      const result = await window.api.invoke<{
        success: boolean
        createdFeatureIds?: string[]
        error?: string
      }>(IPC_CHANNELS.MOCKUP_CREATE_FROM_ANALYSIS, { projectId, parentFeatureId, elements })
      if (result?.success) {
        onOpenChange(false)
        await onCreated()
      } else {
        setError(result?.error || 'Error al crear elementos')
      }
    } catch {
      setError('Error inesperado al crear elementos')
    } finally {
      setCreating(false)
    }
  }, [projectId, parentFeatureId, elements, onOpenChange, onCreated])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" aria-hidden="true" />
            Elementos detectados
          </DialogTitle>
          <DialogDescription>
            Revisa y edita los elementos antes de crearlos. Puedes renombrar, cambiar naturaleza o
            eliminar.
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-4 flex-1 min-h-0 overflow-hidden">
          {/* Left: Image preview */}
          <div className="w-1/3 shrink-0 rounded-md overflow-hidden border border-border/50 bg-muted/20">
            <img
              alt={`Mockup: ${imagePath.split('/').pop() || 'image'}`}
              src={`file://${imagePath}`}
              className="w-full h-full object-contain"
              draggable={false}
            />
          </div>

          {/* Right: Editable element tree */}
          <div className="flex-1 overflow-y-auto pr-1 space-y-1">
            {elements.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                No quedan elementos. Cierra el dialog o analiza otra imagen.
              </p>
            ) : (
              elements.map((el, i) => (
                <ElementRow
                  key={`${i}-${el.name}`}
                  element={el}
                  path={[i]}
                  depth={0}
                  onUpdate={updateElement}
                />
              ))
            )}
          </div>
        </div>

        {error && <p className="text-sm text-destructive mt-2">{error}</p>}

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleCreate} disabled={creating || totalCount === 0}>
            {creating ? 'Creando...' : `Crear ${totalCount} elemento${totalCount !== 1 ? 's' : ''}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// --- Element Row ---

interface ElementRowProps {
  element: InferredUIElement
  path: number[]
  depth: number
  onUpdate: (path: number[], updater: (el: InferredUIElement) => InferredUIElement | null) => void
}

function ElementRow({ element, path, depth, onUpdate }: ElementRowProps) {
  const [editing, setEditing] = useState(false)
  const [natureOpen, setNatureOpen] = useState(false)

  const handleNameChange = useCallback(
    (newName: string) => {
      const trimmed = newName.trim()
      if (trimmed) {
        onUpdate(path, (el) => ({ ...el, name: trimmed }))
      }
      setEditing(false)
    },
    [path, onUpdate]
  )

  const handleNatureChange = useCallback(
    (nature: NodeNature | null) => {
      onUpdate(path, (el) => ({ ...el, nature: nature || ('componente' as NodeNature) }))
      setNatureOpen(false)
    },
    [path, onUpdate]
  )

  const handleDelete = useCallback(() => {
    onUpdate(path, () => null)
  }, [path, onUpdate])

  return (
    <div>
      <div
        className="flex items-center gap-1.5 py-1 px-1.5 rounded-md hover:bg-muted/50 group"
        style={{ paddingLeft: `${depth * 16 + 6}px` }}
      >
        {element.children && element.children.length > 0 && (
          <ChevronRight className="w-3 h-3 text-muted-foreground shrink-0" aria-hidden="true" />
        )}

        {/* Nature badge (clickeable) */}
        <div className="relative shrink-0">
          <button
            onClick={() => setNatureOpen(!natureOpen)}
            className="cursor-pointer"
            title="Cambiar naturaleza"
          >
            <NatureBadge nature={element.nature} variant="icon-only" />
          </button>
          {natureOpen && (
            <div className="absolute left-0 top-full z-50 mt-1">
              <NatureSelect value={element.nature} onChange={handleNatureChange} compact />
            </div>
          )}
        </div>

        {/* Name (inline editable) */}
        {editing ? (
          <input
            type="text"
            defaultValue={element.name}
            className="flex-1 text-sm bg-transparent border-b border-primary/50 outline-none px-0.5"
            autoFocus
            onBlur={(e) => handleNameChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleNameChange(e.currentTarget.value)
              if (e.key === 'Escape') setEditing(false)
            }}
          />
        ) : (
          <button
            className="flex-1 text-left text-sm truncate hover:text-primary cursor-text"
            onClick={() => setEditing(true)}
            title="Click para editar nombre"
          >
            {element.name}
          </button>
        )}

        {/* Delete */}
        <button
          onClick={handleDelete}
          className="shrink-0 p-0.5 rounded opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
          title="Eliminar"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Children */}
      {element.children?.map((child, ci) => (
        <ElementRow
          key={`${ci}-${child.name}`}
          element={child}
          path={[...path, ci]}
          depth={depth + 1}
          onUpdate={onUpdate}
        />
      ))}
    </div>
  )
}

// --- Helpers ---

function countElements(elements: InferredUIElement[]): number {
  let count = 0
  for (const el of elements) {
    count += 1
    if (el.children) count += countElements(el.children)
  }
  return count
}

function updateAtPath(
  elements: InferredUIElement[],
  path: number[],
  updater: (el: InferredUIElement) => InferredUIElement | null
): InferredUIElement[] {
  if (path.length === 0) return elements

  const [idx, ...rest] = path

  if (rest.length === 0) {
    // Apply updater at this index
    const result = updater(elements[idx])
    if (result === null) {
      // Remove element
      return elements.filter((_, i) => i !== idx)
    }
    return elements.map((el, i) => (i === idx ? result : el))
  }

  // Recurse into children
  return elements.map((el, i) => {
    if (i !== idx || !el.children) return el
    return { ...el, children: updateAtPath(el.children, rest, updater) }
  })
}
