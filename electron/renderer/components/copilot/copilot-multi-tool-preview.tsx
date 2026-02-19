import {
  ListChecks,
  Play,
  StepForward,
  X,
  Plus,
  Pencil,
  Trash2,
  Brain,
  StickyNote,
} from 'lucide-react'
import { Button } from '../ui'
import type { MultiToolPreviewInfo } from '../../../../shared/types/copilot.types'

const TOOL_ICONS: Record<string, typeof Plus> = {
  create_feature: Plus,
  update_feature: Pencil,
  delete_feature: Trash2,
  save_memory: Brain,
  add_note: StickyNote,
}

interface CopilotMultiToolPreviewProps {
  preview: MultiToolPreviewInfo
  onExecuteAll: () => void
  onStepByStep: () => void
  onCancel: () => void
}

export function CopilotMultiToolPreview({
  preview,
  onExecuteAll,
  onStepByStep,
  onCancel,
}: CopilotMultiToolPreviewProps) {
  return (
    <div className="mx-1 rounded-lg border border-primary/30 bg-primary/5 p-3 animate-scale-in">
      <div className="flex items-start gap-2">
        <ListChecks className="w-4 h-4 text-primary shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-foreground">
            {preview.operations.length} operaciones planificadas
          </p>
          <ul className="mt-2 space-y-1">
            {preview.operations.map((op, i) => {
              const Icon = TOOL_ICONS[op.toolName] || Plus
              return (
                <li key={i} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{op.description}</span>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
      <div className="flex items-center gap-2 mt-3">
        <Button variant="default" size="sm" className="h-7 text-xs" onClick={onExecuteAll}>
          <Play className="w-3 h-3 mr-1" />
          Ejecutar todo
        </Button>
        <Button variant="outline" size="sm" className="h-7 text-xs" onClick={onStepByStep}>
          <StepForward className="w-3 h-3 mr-1" />
          Paso a paso
        </Button>
        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={onCancel}>
          <X className="w-3 h-3 mr-1" />
          Cancelar
        </Button>
      </div>
    </div>
  )
}
