import { AlertTriangle, Check, X } from 'lucide-react'
import { Button } from '../ui'
import type { CopilotConfirmationInfo } from '../../../../shared/types/copilot.types'

interface CopilotConfirmationProps {
  confirmation: CopilotConfirmationInfo
  onConfirm: () => void
  onCancel: () => void
}

export function CopilotConfirmation({
  confirmation,
  onConfirm,
  onCancel,
}: CopilotConfirmationProps) {
  return (
    <div className="mx-1 rounded-lg border border-destructive/30 bg-destructive/5 p-3 animate-scale-in">
      <div className="flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-foreground">Confirmar acción destructiva</p>
          <p className="text-xs text-muted-foreground mt-1">{confirmation.description}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 mt-3">
        <Button variant="destructive" size="sm" className="h-7 text-xs" onClick={onConfirm}>
          <Check className="w-3 h-3 mr-1" />
          Confirmar
        </Button>
        <Button variant="outline" size="sm" className="h-7 text-xs" onClick={onCancel}>
          <X className="w-3 h-3 mr-1" />
          Cancelar
        </Button>
      </div>
    </div>
  )
}
