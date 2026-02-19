import { useState } from 'react'
import { ChevronRight, Check, X } from 'lucide-react'
import { cn } from '../../lib/utils'

interface CopilotToolCardProps {
  toolName: string
  result: { name: string; result: unknown; success: boolean }
}

const TOOL_LABELS: Record<string, string> = {
  list_features: 'Listar elementos',
  get_feature: 'Obtener detalle',
  search_features: 'Buscar elementos',
  create_feature: 'Crear elemento',
  update_feature: 'Actualizar elemento',
  delete_feature: 'Eliminar elemento',
  get_project_summary: 'Resumen del proyecto',
  get_branch: 'Explorar rama',
  generate_description: 'Generar descripcion',
  save_memory: 'Guardar memoria',
  get_memory: 'Recuperar memoria',
  add_note: 'Agregar nota',
  get_notes: 'Obtener notas',
}

export function CopilotToolCard({ toolName, result }: CopilotToolCardProps) {
  const [expanded, setExpanded] = useState(false)
  const label = TOOL_LABELS[toolName] || toolName

  const resultPreview = (() => {
    try {
      const data = result.result
      if (Array.isArray(data)) return `${data.length} resultados`
      if (data && typeof data === 'object' && 'name' in data)
        return String((data as { name: string }).name)
      return result.success ? 'Completado' : 'Error'
    } catch {
      return result.success ? 'Completado' : 'Error'
    }
  })()

  return (
    <div className="rounded-md border border-border bg-muted/30 text-xs overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 px-2.5 py-1.5 hover:bg-muted/50 transition-colors"
      >
        <ChevronRight
          className={cn(
            'w-3 h-3 shrink-0 text-muted-foreground transition-transform duration-150',
            expanded && 'rotate-90'
          )}
        />
        {result.success ? (
          <Check className="w-3 h-3 shrink-0 text-emerald-500" />
        ) : (
          <X className="w-3 h-3 shrink-0 text-destructive" />
        )}
        <span className="font-medium text-foreground">{label}</span>
        <span className="text-muted-foreground ml-auto truncate max-w-[120px]">
          {resultPreview}
        </span>
      </button>
      {expanded && (
        <div className="px-2.5 py-2 border-t border-border bg-muted/20">
          <pre className="text-[10px] text-muted-foreground whitespace-pre-wrap break-all max-h-32 overflow-y-auto">
            {JSON.stringify(result.result, null, 2)}
          </pre>
        </div>
      )}
    </div>
  )
}
