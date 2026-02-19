import { useEffect, useMemo } from 'react'
import {
  Loader2,
  AlertCircle,
  Plus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  ArrowLeftRight,
  Settings2,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { useMondayColumns } from '../../hooks/use-monday'
import { Select } from '../ui/select'
import { Switch } from '../ui/switch'
import { Button } from '../ui/button'
import type { MondayFieldMapping, SyncableField } from '../../../../shared/types/monday.types'
import type { ProjectClassifier } from '../../../../shared/types/classifier.types'

// Campos locales predefinidos
const PREDEFINED_LOCAL_FIELDS: Array<{
  id: SyncableField
  label: string
  description: string
  compatibleMondayTypes: string[]
}> = [
  {
    id: 'status',
    label: 'Estado',
    description: 'Estado de la feature',
    compatibleMondayTypes: ['status', 'dropdown', 'text'],
  },
  {
    id: 'progress',
    label: 'Progreso',
    description: 'Porcentaje de avance',
    compatibleMondayTypes: ['numbers', 'text'],
  },
  {
    id: 'description',
    label: 'Descripción',
    description: 'Descripción de la feature',
    compatibleMondayTypes: ['text', 'long-text'],
  },
  {
    id: 'startDate',
    label: 'Fecha inicio',
    description: 'Fecha de inicio',
    compatibleMondayTypes: ['date', 'timeline'],
  },
  {
    id: 'endDate',
    label: 'Fecha fin',
    description: 'Fecha estimada de fin',
    compatibleMondayTypes: ['date', 'timeline'],
  },
  {
    id: 'dueDate',
    label: 'Fecha límite',
    description: 'Fecha límite',
    compatibleMondayTypes: ['date'],
  },
]

const DIRECTION_OPTIONS = [
  { value: 'local-to-monday', label: 'Local → Monday', icon: ArrowRight },
  { value: 'monday-to-local', label: 'Monday → Local', icon: ArrowLeft },
  { value: 'bidirectional', label: 'Bidireccional', icon: ArrowLeftRight },
] as const

interface ColumnMappingEditorProps {
  boardId: string
  mappings: MondayFieldMapping[]
  classifiers?: ProjectClassifier[]
  onChange: (mappings: MondayFieldMapping[]) => void
  onEditValueMapping?: (mapping: MondayFieldMapping) => void
  disabled?: boolean
}

export function ColumnMappingEditor({
  boardId,
  mappings,
  classifiers = [],
  onChange,
  onEditValueMapping,
  disabled = false,
}: ColumnMappingEditorProps) {
  const { columns, loading, error, refresh } = useMondayColumns(boardId)

  useEffect(() => {
    if (boardId) {
      refresh()
    }
  }, [boardId, refresh])

  // Combinar campos predefinidos + clasificadores dinámicos
  const allLocalFields = useMemo(() => {
    const classifierFields = classifiers.map((c) => ({
      id: 'classifier' as SyncableField,
      classifierKey: c.name,
      label: c.displayName,
      description: `Clasificador: ${c.displayName}`,
      compatibleMondayTypes: ['status', 'dropdown', 'text'],
    }))

    return [...PREDEFINED_LOCAL_FIELDS, ...classifierFields]
  }, [classifiers])

  const handleAddMapping = () => {
    const unusedFields = allLocalFields.filter((field) => {
      if (field.id === 'classifier') {
        return !mappings.some(
          (m) =>
            m.localField === 'classifier' &&
            m.classifierKey === (field as typeof field & { classifierKey?: string }).classifierKey
        )
      }
      return !mappings.some((m) => m.localField === field.id)
    })

    if (unusedFields.length === 0) return

    const firstUnused = unusedFields[0]
    const newMapping: MondayFieldMapping = {
      id: `mapping-${Date.now()}`,
      localField: firstUnused.id,
      classifierKey: (firstUnused as typeof firstUnused & { classifierKey?: string }).classifierKey,
      mondayColumnId: '',
      mondayColumnTitle: '',
      mondayColumnType: '',
      direction: 'local-to-monday',
      enabled: true,
    }

    onChange([...mappings, newMapping])
  }

  const handleRemoveMapping = (id: string) => {
    onChange(mappings.filter((m) => m.id !== id))
  }

  const handleUpdateMapping = (id: string, updates: Partial<MondayFieldMapping>) => {
    onChange(mappings.map((m) => (m.id === id ? { ...m, ...updates } : m)))
  }

  const handleColumnSelect = (mappingId: string, columnId: string) => {
    const column = columns.find((c) => c.id === columnId)
    if (!column) {
      handleUpdateMapping(mappingId, {
        mondayColumnId: '',
        mondayColumnTitle: '',
        mondayColumnType: '',
      })
      return
    }

    handleUpdateMapping(mappingId, {
      mondayColumnId: column.id,
      mondayColumnTitle: column.title,
      mondayColumnType: column.type,
    })
  }

  const handleLocalFieldSelect = (mappingId: string, fieldId: string, classifierKey?: string) => {
    handleUpdateMapping(mappingId, {
      localField: fieldId as SyncableField,
      classifierKey,
    })
  }

  const _getFieldLabel = (mapping: MondayFieldMapping) => {
    if (mapping.localField === 'classifier' && mapping.classifierKey) {
      const classifier = classifiers.find((c) => c.name === mapping.classifierKey)
      return classifier?.displayName || mapping.classifierKey
    }
    const field = PREDEFINED_LOCAL_FIELDS.find((f) => f.id === mapping.localField)
    return field?.label || mapping.localField
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin mr-2" />
        <span>Cargando columnas del tablero...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-destructive">
        <AlertCircle className="h-8 w-8 mb-2" />
        <p className="text-sm">{error}</p>
        <Button variant="outline" size="sm" onClick={() => refresh()} className="mt-2">
          Reintentar
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium">Mapeo de Columnas</h4>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAddMapping}
          disabled={disabled || allLocalFields.length === mappings.length}
        >
          <Plus className="h-4 w-4 mr-1" />
          Agregar mapeo
        </Button>
      </div>

      {mappings.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-6 text-center">
          <p className="text-sm text-muted-foreground">
            No hay mapeos configurados. Agrega un mapeo para sincronizar campos con Monday.
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Campo Local</th>
                <th className="px-3 py-2 text-left font-medium">Columna Monday</th>
                <th className="px-3 py-2 text-left font-medium">Dirección</th>
                <th className="px-3 py-2 text-center font-medium w-20">Activo</th>
                <th className="px-3 py-2 w-16"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {mappings.map((mapping) => (
                <tr key={mapping.id} className={cn(!mapping.enabled && 'opacity-50')}>
                  <td className="px-3 py-2">
                    <Select
                      value={
                        mapping.localField === 'classifier'
                          ? `classifier:${mapping.classifierKey}`
                          : mapping.localField
                      }
                      onChange={(e) => {
                        const value = e.target.value
                        if (value.startsWith('classifier:')) {
                          handleLocalFieldSelect(
                            mapping.id,
                            'classifier',
                            value.replace('classifier:', '')
                          )
                        } else {
                          handleLocalFieldSelect(mapping.id, value)
                        }
                      }}
                      disabled={disabled}
                      className="text-sm"
                    >
                      <option value="">Seleccionar...</option>
                      <optgroup label="Campos básicos">
                        {PREDEFINED_LOCAL_FIELDS.map((field) => (
                          <option key={field.id} value={field.id}>
                            {field.label}
                          </option>
                        ))}
                      </optgroup>
                      {classifiers.length > 0 && (
                        <optgroup label="Clasificadores">
                          {classifiers.map((c) => (
                            <option key={c.name} value={`classifier:${c.name}`}>
                              {c.displayName}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </Select>
                  </td>
                  <td className="px-3 py-2">
                    <Select
                      value={mapping.mondayColumnId}
                      onChange={(e) => handleColumnSelect(mapping.id, e.target.value)}
                      disabled={disabled}
                      className="text-sm"
                    >
                      <option value="">Seleccionar columna...</option>
                      {columns.map((col) => (
                        <option key={col.id} value={col.id}>
                          {col.title} ({col.type})
                        </option>
                      ))}
                    </Select>
                  </td>
                  <td className="px-3 py-2">
                    <Select
                      value={mapping.direction}
                      onChange={(e) =>
                        handleUpdateMapping(mapping.id, {
                          direction: e.target.value as MondayFieldMapping['direction'],
                        })
                      }
                      disabled={disabled}
                      className="text-sm"
                    >
                      {DIRECTION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Select>
                  </td>
                  <td className="px-3 py-2 text-center">
                    <Switch
                      checked={mapping.enabled}
                      onCheckedChange={(checked) =>
                        handleUpdateMapping(mapping.id, { enabled: checked })
                      }
                      disabled={disabled}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1">
                      {mapping.mondayColumnType === 'status' && onEditValueMapping && (
                        <button
                          type="button"
                          onClick={() => onEditValueMapping(mapping)}
                          disabled={disabled}
                          className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-50"
                          title="Configurar mapeo de valores"
                        >
                          <Settings2 className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveMapping(mapping.id)}
                        disabled={disabled}
                        className="p-1 text-muted-foreground hover:text-destructive disabled:opacity-50"
                        title="Eliminar mapeo"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {columns.length} columnas disponibles en el tablero
      </p>
    </div>
  )
}
