import {
  Loader2,
  Search,
  Plus,
  Pencil,
  Trash2,
  BarChart3,
  FileText,
  GitBranch,
  Wand2,
  Brain,
  StickyNote,
  BrainCircuit,
  Pen,
} from 'lucide-react'

const TOOL_LABELS: Record<string, { label: string; icon: typeof Search }> = {
  list_features: { label: 'Listando elementos...', icon: FileText },
  get_feature: { label: 'Obteniendo detalle...', icon: FileText },
  search_features: { label: 'Buscando elementos...', icon: Search },
  create_feature: { label: 'Creando elemento...', icon: Plus },
  update_feature: { label: 'Actualizando elemento...', icon: Pencil },
  delete_feature: { label: 'Eliminando elemento...', icon: Trash2 },
  get_project_summary: { label: 'Obteniendo resumen...', icon: BarChart3 },
  get_branch: { label: 'Explorando rama...', icon: GitBranch },
  generate_description: { label: 'Generando descripcion...', icon: Wand2 },
  save_memory: { label: 'Guardando memoria...', icon: Brain },
  get_memory: { label: 'Recuperando memoria...', icon: Brain },
  add_note: { label: 'Agregando nota...', icon: StickyNote },
  get_notes: { label: 'Obteniendo notas...', icon: StickyNote },
}

const PHASE_LABELS: Record<string, { label: string; icon: typeof Search }> = {
  thinking: { label: 'Analizando tu solicitud...', icon: BrainCircuit },
  writing: { label: 'Generando respuesta...', icon: Pen },
}

interface CopilotToolIndicatorProps {
  toolName?: string
  phase?: string
  toolStep?: number
}

export function CopilotToolIndicator({ toolName, phase, toolStep }: CopilotToolIndicatorProps) {
  // If there's an active tool, show tool-specific label
  if (toolName) {
    const tool = TOOL_LABELS[toolName] || { label: `Ejecutando ${toolName}...`, icon: FileText }
    const Icon = tool.icon

    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 text-muted-foreground text-xs animate-fade-up"
      >
        <Loader2 className="w-3 h-3 animate-spin shrink-0" />
        <Icon className="w-3 h-3 shrink-0" />
        <span className="flex-1">{tool.label}</span>
        {toolStep && toolStep > 1 && (
          <span className="text-[10px] opacity-60">Paso {toolStep}</span>
        )}
      </div>
    )
  }

  // Otherwise show phase label (thinking/writing)
  if (phase && phase in PHASE_LABELS) {
    const phaseInfo = PHASE_LABELS[phase]
    const Icon = phaseInfo.icon

    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 text-muted-foreground text-xs animate-fade-up"
      >
        <Loader2 className="w-3 h-3 animate-spin shrink-0" />
        <Icon className="w-3 h-3 shrink-0" />
        <span>{phaseInfo.label}</span>
      </div>
    )
  }

  return null
}
