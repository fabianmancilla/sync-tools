import { useState, useEffect, useCallback } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { Label } from '../ui/label'
import { NatureSelect } from './nature-select'
import { ChevronRight, ChevronDown, Plus, X, Loader2, Settings2 } from 'lucide-react'
import {
  getHierarchyLevel,
  getChildrenLabel,
} from '../../../../shared/constants/hierarchy.constants'
import type { NodeNature, NodeNatureConfig } from '../../../../shared/constants/nature.constants'
import type { LocalFeature, LocalFeatureCreateParams } from '../../../../shared/types/feature.types'
import { generateKeywords } from '../../hooks/use-features'

interface SubElement {
  name: string
  nature: NodeNature | null
}

interface CreateFeatureDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreate: (params: LocalFeatureCreateParams) => Promise<LocalFeature | null>
  loading?: boolean
  parentFeatureId?: string
  parentFeatureName?: string
  depth?: number
  availableNatures?: NodeNatureConfig[]
  onUnlockAllNatures?: () => void
}

export function CreateFeatureDialog({
  open,
  onOpenChange,
  onCreate,
  loading: externalLoading,
  parentFeatureId,
  parentFeatureName,
  depth = 0,
  availableNatures,
  onUnlockAllNatures,
}: CreateFeatureDialogProps) {
  // Basic fields
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [nature, setNature] = useState<NodeNature | null>(null)

  // Sub-elements
  const [showSubElements, setShowSubElements] = useState(false)
  const [subElements, setSubElements] = useState<SubElement[]>([])
  const [newSubName, setNewSubName] = useState('')
  const [newSubNature, setNewSubNature] = useState<NodeNature | null>(null)

  // Advanced keywords (collapsed)
  const [showKeywords, setShowKeywords] = useState(false)
  const [customKeywords, setCustomKeywords] = useState('')
  const [keywordsEdited, setKeywordsEdited] = useState(false)

  // Creation state
  const [creating, setCreating] = useState(false)
  const [progressMsg, setProgressMsg] = useState('')

  const level = getHierarchyLevel(depth)
  const childLevel = getHierarchyLevel(depth + 1)
  const canAddSubElements = depth < 3

  useEffect(() => {
    if (!open) {
      setName('')
      setDescription('')
      setNature(null)
      setShowSubElements(false)
      setSubElements([])
      setNewSubName('')
      setNewSubNature(null)
      setShowKeywords(false)
      setCustomKeywords('')
      setKeywordsEdited(false)
      setCreating(false)
      setProgressMsg('')
    }
  }, [open])

  const addSubElement = useCallback(() => {
    const trimmed = newSubName.trim()
    if (!trimmed) return
    setSubElements((prev) => [...prev, { name: trimmed, nature: newSubNature }])
    setNewSubName('')
    setNewSubNature(null)
  }, [newSubName, newSubNature])

  const removeSubElement = useCallback((index: number) => {
    setSubElements((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || creating) return

    setCreating(true)

    try {
      // Generate keywords for the parent element
      let keywords: string[]
      let patterns: string[] = []

      if (keywordsEdited && customKeywords.trim()) {
        keywords = customKeywords
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean)
      } else {
        setProgressMsg('Generando keywords...')
        const result = await generateKeywords({
          name: name.trim(),
          description: description.trim() || undefined,
          nature: nature ?? undefined,
          parentName: parentFeatureName,
          depth,
        })
        keywords = result.keywords
        patterns = result.patterns
      }

      // Create parent element
      setProgressMsg(
        subElements.length > 0 ? `Creando ${level.displayName.toLowerCase()}...` : 'Creando...'
      )

      const parent = await onCreate({
        name: name.trim(),
        description: description.trim() || undefined,
        keywords,
        patterns: patterns.length > 0 ? patterns : undefined,
        nature: nature ?? undefined,
        parentFeatureId,
      })

      if (!parent) {
        setCreating(false)
        setProgressMsg('')
        return
      }

      // Create sub-elements
      if (subElements.length > 0) {
        for (let i = 0; i < subElements.length; i++) {
          const sub = subElements[i]
          setProgressMsg(
            `Creando ${childLevel.displayName.toLowerCase()} ${i + 1} de ${subElements.length}...`
          )

          // Generate keywords for each sub-element
          const subResult = await generateKeywords({
            name: sub.name,
            parentName: name.trim(),
            nature: sub.nature ?? undefined,
            depth: depth + 1,
          })

          await onCreate({
            name: sub.name,
            keywords: subResult.keywords,
            patterns: subResult.patterns.length > 0 ? subResult.patterns : undefined,
            nature: sub.nature ?? undefined,
            parentFeatureId: parent.id,
          })
        }
      }

      onOpenChange(false)
    } catch (err) {
      console.error('[CreateFeatureDialog] Error:', err)
    } finally {
      setCreating(false)
      setProgressMsg('')
    }
  }

  const isValid = name.trim().length > 0

  return (
    <Dialog open={open} onOpenChange={creating ? undefined : onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {parentFeatureId
              ? `${level.displayName} en ${parentFeatureName}`
              : `Nuevo ${level.displayName}`}
          </DialogTitle>
          <DialogDescription>
            Describe el elemento y el sistema generara automaticamente las reglas de mapeo de
            commits.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name */}
          <div className="space-y-1.5">
            <Label htmlFor="create-name">Nombre</Label>
            <Input
              id="create-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={`Ej: Autenticacion de usuarios`}
              disabled={creating}
              autoFocus
              required
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label htmlFor="create-desc">
              Descripcion <span className="text-muted-foreground font-normal">(recomendado)</span>
            </Label>
            <Textarea
              id="create-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe brevemente la funcionalidad para mejorar la generacion de keywords"
              disabled={creating}
              rows={2}
              className="min-h-0 resize-none"
            />
          </div>

          {/* Nature (only for sub-elements) */}
          {parentFeatureId && (
            <div className="space-y-1.5">
              <Label>Naturaleza</Label>
              <NatureSelect
                value={nature}
                onChange={setNature}
                compact
                availableNatures={availableNatures}
                onUnlockAll={onUnlockAllNatures}
              />
            </div>
          )}

          {/* Sub-elements section */}
          {canAddSubElements && (
            <div className="border border-border rounded-lg overflow-hidden">
              <button
                type="button"
                className="flex items-center gap-2 w-full px-3 py-2.5 text-sm hover:bg-muted/50 transition-colors"
                onClick={() => setShowSubElements(!showSubElements)}
                disabled={creating}
              >
                {showSubElements ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
                <span className="font-medium">Agregar {getChildrenLabel(depth)}</span>
                {subElements.length > 0 && (
                  <span className="ml-auto text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">
                    {subElements.length}
                  </span>
                )}
              </button>

              {showSubElements && (
                <div className="border-t border-border px-3 py-2.5 space-y-2">
                  {/* Existing sub-elements */}
                  {subElements.map((sub, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 px-2 py-1.5 bg-muted/30 rounded-md group"
                    >
                      <span className="text-sm flex-1 truncate">{sub.name}</span>
                      {sub.nature && (
                        <span className="text-xs text-muted-foreground">{sub.nature}</span>
                      )}
                      <button
                        type="button"
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => removeSubElement(idx)}
                      >
                        <X className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                      </button>
                    </div>
                  ))}

                  {/* Add new sub-element */}
                  <div className="flex items-center gap-2">
                    <Input
                      value={newSubName}
                      onChange={(e) => setNewSubName(e.target.value)}
                      placeholder={`Nombre de ${childLevel.displayName.toLowerCase()}`}
                      disabled={creating}
                      className="h-8 text-sm flex-1"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          addSubElement()
                        }
                      }}
                    />
                    <NatureSelect
                      value={newSubNature}
                      onChange={setNewSubNature}
                      compact
                      className="shrink-0"
                      availableNatures={availableNatures}
                      onUnlockAll={onUnlockAllNatures}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0"
                      onClick={addSubElement}
                      disabled={!newSubName.trim() || creating}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>

                  {subElements.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      Agrega {getChildrenLabel(depth)} para estructurar este{' '}
                      {level.displayName.toLowerCase()}. Las keywords se generaran automaticamente
                      para cada uno.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Advanced: Custom keywords */}
          <div className="border border-border rounded-lg overflow-hidden">
            <button
              type="button"
              className="flex items-center gap-2 w-full px-3 py-2.5 text-sm hover:bg-muted/50 transition-colors"
              onClick={() => setShowKeywords(!showKeywords)}
              disabled={creating}
            >
              {showKeywords ? (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              )}
              <Settings2 className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">Personalizar keywords</span>
              {keywordsEdited && (
                <span className="ml-auto text-xs text-amber-600 bg-amber-500/10 px-1.5 py-0.5 rounded-full">
                  editado
                </span>
              )}
            </button>

            {showKeywords && (
              <div className="border-t border-border px-3 py-2.5 space-y-2">
                <Input
                  value={customKeywords}
                  onChange={(e) => {
                    setCustomKeywords(e.target.value)
                    setKeywordsEdited(true)
                  }}
                  placeholder="auth, login, session, jwt"
                  disabled={creating}
                  className="h-8 text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  Separadas por coma. Si no se especifican, se generan automaticamente con IA.
                </p>
              </div>
            )}
          </div>

          {/* Footer */}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={creating}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={externalLoading || creating || !isValid}>
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {progressMsg || 'Creando...'}
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-2" />
                  Crear
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
