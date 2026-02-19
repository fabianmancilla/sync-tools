import { useMemo } from 'react'
import { ArrowRight } from 'lucide-react'
import { Select } from '../ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog'
import { Button } from '../ui/button'
import type { MondayFieldMapping, MondayColumn } from '../../../../shared/types/monday.types'

// Valores de status locales predefinidos
const LOCAL_STATUS_VALUES = [
  { value: 'active', label: 'Activo' },
  { value: 'completed', label: 'Completado' },
  { value: 'paused', label: 'Pausado' },
  { value: 'cancelled', label: 'Cancelado' },
]

interface ValueMappingEditorProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mapping: MondayFieldMapping
  column: MondayColumn | null
  onSave: (valueMapping: Record<string, string>) => void
}

export function ValueMappingEditor({
  open,
  onOpenChange,
  mapping,
  column,
  onSave,
}: ValueMappingEditorProps) {
  // Parsear los labels de la columna Monday
  const mondayLabels = useMemo(() => {
    if (!column?.settings_str) return []

    try {
      const settings = JSON.parse(column.settings_str)
      if (settings.labels) {
        return Object.entries(settings.labels).map(([index, label]) => ({
          index,
          label: label as string,
        }))
      }
    } catch {
      // Ignorar errores de parsing
    }

    return []
  }, [column?.settings_str])

  const currentMapping = mapping.valueMapping || {}

  const handleValueChange = (localValue: string, mondayLabel: string) => {
    const newMapping = { ...currentMapping }
    if (mondayLabel) {
      newMapping[localValue] = mondayLabel
    } else {
      delete newMapping[localValue]
    }
    onSave(newMapping)
  }

  const handleAutoMap = () => {
    const newMapping: Record<string, string> = {}

    LOCAL_STATUS_VALUES.forEach((local) => {
      const normalizedLocal = local.label.toLowerCase()
      const match = mondayLabels.find(
        (m) =>
          m.label.toLowerCase().includes(normalizedLocal) ||
          normalizedLocal.includes(m.label.toLowerCase())
      )
      if (match) {
        newMapping[local.value] = match.label
      }
    })

    onSave(newMapping)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Mapeo de Valores: {mapping.mondayColumnTitle}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <p className="text-sm text-muted-foreground">
            Configura cómo se traducen los valores de estado local a las etiquetas de Monday.
          </p>

          {mondayLabels.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
              No se encontraron etiquetas en esta columna. Asegúrate de que sea una columna de tipo
              Status.
            </div>
          ) : (
            <div className="space-y-3">
              {LOCAL_STATUS_VALUES.map((local) => (
                <div key={local.value} className="flex items-center gap-3">
                  <div className="w-28 text-sm font-medium">{local.label}</div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  <Select
                    value={currentMapping[local.value] || ''}
                    onChange={(e) => handleValueChange(local.value, e.target.value)}
                    className="flex-1"
                  >
                    <option value="">Sin mapear</option>
                    {mondayLabels.map((m) => (
                      <option key={m.index} value={m.label}>
                        {m.label}
                      </option>
                    ))}
                  </Select>
                </div>
              ))}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleAutoMap} disabled={mondayLabels.length === 0}>
            Auto-detectar
          </Button>
          <Button onClick={() => onOpenChange(false)}>Cerrar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
