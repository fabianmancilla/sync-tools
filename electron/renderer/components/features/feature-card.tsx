import { useState, memo } from 'react'
import {
  Link2,
  Trash2,
  GitCommit,
  Check,
  X,
  Split,
  GitBranch,
  Pencil,
  Square,
  CheckSquare,
} from 'lucide-react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { cn } from '../../lib/utils'
import { AIProgressIndicator } from './ai-progress-indicator'
import type { LocalFeature, LocalFeatureUpdateParams } from '../../../../shared/types/feature.types'

interface FeatureCardProps {
  feature: LocalFeature
  onEdit: (featureId: string, updates: LocalFeatureUpdateParams) => void
  onDelete: (featureId: string) => void
  onLinkMonday: (featureId: string) => void
  onUnlinkMonday: (featureId: string) => void
  onSelect?: (featureId: string) => void
  onAnalyzeAI?: (featureId: string) => void
  onDecompose?: (featureId: string) => void
  selected?: boolean
  isAnalyzing?: boolean
  childCount?: number
  bulkSelectable?: boolean
  bulkSelected?: boolean
  onBulkToggle?: (featureId: string) => void
}

export const FeatureCard = memo(function FeatureCard({
  feature,
  onEdit,
  onDelete,
  onLinkMonday,
  onUnlinkMonday,
  onSelect,
  onAnalyzeAI,
  onDecompose,
  selected,
  isAnalyzing,
  childCount = 0,
  bulkSelectable,
  bulkSelected,
  onBulkToggle,
}: FeatureCardProps) {
  type EditableField = 'name' | 'description' | 'keywords'
  const [editingFields, setEditingFields] = useState<Partial<Record<EditableField, string>>>({})
  const [newKeyword, setNewKeyword] = useState('')

  const startEdit = (field: EditableField) => {
    const value = field === 'keywords' ? feature.keywords.join(', ') : feature[field]
    setEditingFields((prev) => ({ ...prev, [field]: value }))
  }

  const setFieldValue = (field: EditableField, value: string) => {
    setEditingFields((prev) => ({ ...prev, [field]: value }))
  }

  const saveEdit = (field: EditableField) => {
    const value = editingFields[field]
    if (value === undefined) return

    const updates: LocalFeatureUpdateParams = {}
    if (field === 'keywords') {
      const tags = value
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
      if (newKeyword.trim() && !tags.includes(newKeyword.trim())) {
        tags.push(newKeyword.trim())
      }
      updates.keywords = tags
      setNewKeyword('')
    } else {
      updates[field] = value
    }

    onEdit(feature.id, updates)
    setEditingFields((prev) => {
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const cancelEdit = (field: EditableField) => {
    if (field === 'keywords') setNewKeyword('')
    setEditingFields((prev) => {
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const handleKeyDown = (field: EditableField) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      saveEdit(field)
    } else if (e.key === 'Escape') {
      cancelEdit(field)
    }
  }

  const isLinked = !!feature.mondayItemId

  return (
    <div
      className={cn(
        'group border rounded-lg p-4 space-y-3 transition-all duration-150 cursor-pointer bg-card',
        selected
          ? 'border-primary/40 bg-primary/5 shadow-sm'
          : 'border-border/50 hover:border-primary/30 hover:shadow-md',
        bulkSelected && 'ring-1 ring-primary/30 bg-primary/5'
      )}
      onClick={() => {
        if (bulkSelectable) {
          onBulkToggle?.(feature.id)
        } else {
          onSelect?.(feature.id)
        }
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between">
        {bulkSelectable && (
          <button
            className="flex-shrink-0 mr-2 mt-0.5"
            onClick={(e) => {
              e.stopPropagation()
              onBulkToggle?.(feature.id)
            }}
            aria-label={bulkSelected ? 'Deseleccionar' : 'Seleccionar'}
          >
            {bulkSelected ? (
              <CheckSquare className="h-4 w-4 text-primary" />
            ) : (
              <Square className="h-4 w-4 text-muted-foreground" />
            )}
          </button>
        )}
        {'name' in editingFields ? (
          <div className="flex items-center gap-2 flex-1">
            <Input
              value={editingFields.name ?? ''}
              onChange={(e) => setFieldValue('name', e.target.value)}
              onKeyDown={handleKeyDown('name')}
              className="h-7 text-sm"
              autoFocus
              onClick={(e) => e.stopPropagation()}
            />
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              onClick={(e) => {
                e.stopPropagation()
                saveEdit('name')
              }}
              aria-label="Guardar nombre"
            >
              <Check className="h-3 w-3" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              onClick={(e) => {
                e.stopPropagation()
                cancelEdit('name')
              }}
              aria-label="Cancelar edición de nombre"
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        ) : (
          <h3
            className="group/edit font-medium text-foreground hover:text-primary cursor-pointer inline-flex items-center gap-1 focus-visible:text-primary focus-visible:outline-none"
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation()
              startEdit('name')
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                e.stopPropagation()
                startEdit('name')
              }
            }}
            aria-label={`Editar nombre: ${feature.name}`}
          >
            {feature.name}
            <Pencil className="h-3 w-3 opacity-0 group-hover/edit:opacity-50 group-focus-visible/edit:opacity-50 transition-opacity" />
          </h3>
        )}

        <div className="flex items-center gap-1">
          {onDecompose && (
            <Button
              size="icon"
              variant="ghost"
              className={`h-7 w-7 ${childCount > 0 ? 'text-status-info' : 'text-muted-foreground'}`}
              onClick={(e) => {
                e.stopPropagation()
                onDecompose(feature.id)
              }}
              title={
                childCount > 0 ? `${childCount} sub-elementos` : 'Descomponer en sub-elementos'
              }
              aria-label={
                childCount > 0 ? `${childCount} sub-elementos` : 'Descomponer en sub-elementos'
              }
            >
              {childCount > 0 ? <GitBranch className="h-4 w-4" /> : <Split className="h-4 w-4" />}
            </Button>
          )}
          {isLinked ? (
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-primary"
              onClick={(e) => {
                e.stopPropagation()
                onUnlinkMonday(feature.id)
              }}
              title="Desvincular de Monday"
              aria-label="Desvincular de Monday"
            >
              <Link2 className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              onClick={(e) => {
                e.stopPropagation()
                onLinkMonday(feature.id)
              }}
              title="Vincular a Monday"
              aria-label="Vincular a Monday"
            >
              <Link2 className="h-4 w-4 text-muted-foreground" />
            </Button>
          )}
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 text-destructive hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={(e) => {
              e.stopPropagation()
              onDelete(feature.id)
            }}
            title="Eliminar"
            aria-label="Eliminar"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Description */}
      {'description' in editingFields ? (
        <div className="flex items-center gap-2">
          <Input
            value={editingFields.description ?? ''}
            onChange={(e) => setFieldValue('description', e.target.value)}
            onKeyDown={handleKeyDown('description')}
            className="h-7 text-xs"
            autoFocus
            onClick={(e) => e.stopPropagation()}
          />
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6"
            onClick={(e) => {
              e.stopPropagation()
              saveEdit('description')
            }}
            aria-label="Guardar descripción"
          >
            <Check className="h-3 w-3" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6"
            onClick={(e) => {
              e.stopPropagation()
              cancelEdit('description')
            }}
            aria-label="Cancelar edición de descripción"
          >
            <X className="h-3 w-3" />
          </Button>
        </div>
      ) : (
        <p
          className="group/edit text-xs text-muted-foreground hover:text-foreground cursor-pointer inline-flex items-center gap-1 focus-visible:text-foreground focus-visible:outline-none"
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation()
            startEdit('description')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              e.stopPropagation()
              startEdit('description')
            }
          }}
          aria-label={`Editar descripción de ${feature.name}`}
        >
          {feature.description || 'Sin descripcion - click para agregar'}
          <Pencil className="h-2.5 w-2.5 flex-shrink-0 opacity-0 group-hover/edit:opacity-50 group-focus-visible/edit:opacity-50 transition-opacity" />
        </p>
      )}

      {/* Keywords */}
      {'keywords' in editingFields ? (
        <div onClick={(e) => e.stopPropagation()}>
          <div className="flex flex-wrap items-center gap-1 p-1.5 border border-input rounded-md bg-background min-h-[28px]">
            {(editingFields.keywords ?? '')
              .split(',')
              .map((k) => k.trim())
              .filter(Boolean)
              .map((kw) => (
                <span
                  key={kw}
                  className="inline-flex items-center gap-0.5 px-2 py-0.5 bg-secondary text-xs rounded text-secondary-foreground"
                >
                  {kw}
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground ml-0.5"
                    onClick={() => {
                      const tags = (editingFields.keywords ?? '')
                        .split(',')
                        .map((k) => k.trim())
                        .filter(Boolean)
                      setFieldValue('keywords', tags.filter((t) => t !== kw).join(', '))
                    }}
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
            <input
              value={newKeyword}
              onChange={(e) => setNewKeyword(e.target.value)}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ',') && newKeyword.trim()) {
                  e.preventDefault()
                  const current = (editingFields.keywords ?? '')
                    .split(',')
                    .map((k) => k.trim())
                    .filter(Boolean)
                  const tag = newKeyword.trim()
                  if (!current.includes(tag)) {
                    setFieldValue('keywords', [...current, tag].join(', '))
                  }
                  setNewKeyword('')
                } else if (e.key === 'Backspace' && !newKeyword) {
                  const current = (editingFields.keywords ?? '')
                    .split(',')
                    .map((k) => k.trim())
                    .filter(Boolean)
                  if (current.length > 0) {
                    setFieldValue('keywords', current.slice(0, -1).join(', '))
                  }
                } else if (e.key === 'Escape') {
                  cancelEdit('keywords')
                }
              }}
              placeholder="Agregar keyword..."
              aria-label="Agregar keyword"
              className="flex-1 min-w-[80px] bg-transparent text-xs outline-none placeholder:text-muted-foreground"
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-1 mt-1">
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6"
              onClick={() => saveEdit('keywords')}
              aria-label="Guardar keywords"
            >
              <Check className="h-3 w-3" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6"
              onClick={() => cancelEdit('keywords')}
              aria-label="Cancelar edición de keywords"
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        </div>
      ) : (
        <div
          className="group/edit flex flex-wrap items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded"
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation()
            startEdit('keywords')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              e.stopPropagation()
              startEdit('keywords')
            }
          }}
          aria-label={`Editar keywords de ${feature.name}`}
        >
          {feature.keywords.map((kw) => (
            <span
              key={kw}
              className="px-2 py-0.5 bg-secondary text-xs rounded text-secondary-foreground"
            >
              {kw}
            </span>
          ))}
          {feature.keywords.length === 0 && (
            <span className="text-xs text-muted-foreground">Sin keywords - click para agregar</span>
          )}
          <Pencil className="h-2.5 w-2.5 flex-shrink-0 opacity-0 group-hover/edit:opacity-50 group-focus-visible/edit:opacity-50 transition-opacity" />
        </div>
      )}

      {/* Progress Section */}
      <div onClick={(e) => e.stopPropagation()}>
        <AIProgressIndicator
          manualProgress={feature.progress}
          aiProgress={feature.aiProgressEstimate}
          aiConfidence={feature.aiConfidence}
          aiLastAnalyzed={feature.aiLastAnalyzed}
          isAnalyzing={isAnalyzing}
          onAnalyze={onAnalyzeAI ? () => onAnalyzeAI(feature.id) : undefined}
          compact
        />
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <GitCommit className="h-3 w-3" />
            <span>{feature.commits?.length || 0} commits</span>
          </div>
          {feature.parentFeatureId && (
            <div className="flex items-center gap-1 text-purple-500">
              <GitBranch className="h-3 w-3" />
              <span>sub-elemento</span>
            </div>
          )}
          {childCount > 0 && (
            <div className="flex items-center gap-1 text-purple-500">
              <Split className="h-3 w-3" />
              <span>{childCount} sub-elementos</span>
            </div>
          )}
        </div>
        {feature.mondayItemName && (
          <span className="text-primary truncate max-w-[150px]">{feature.mondayItemName}</span>
        )}
      </div>
    </div>
  )
})
