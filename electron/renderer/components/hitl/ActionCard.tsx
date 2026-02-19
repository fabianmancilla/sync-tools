import { useState } from 'react'
import { Check, X, AlertTriangle, GitCommit, ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { cn } from '../../lib/utils'
import type { HITLAction } from '../../../../shared/types/hitl.types'

interface ActionCardProps {
  action: HITLAction
  onApprove: () => void
  onReject: (reason?: string) => void
  disabled?: boolean
}

export function ActionCard({ action, onApprove, onReject, disabled }: ActionCardProps) {
  const [expanded, setExpanded] = useState(false)
  const [showRejectReason, setShowRejectReason] = useState(false)
  const [rejectReason, setRejectReason] = useState('')

  const typeLabels: Record<string, string> = {
    update_task: 'Actualizar tarea',
    create_update: 'Crear actualización',
    change_status: 'Cambiar estado',
    create_item: 'Crear item',
  }

  const typeColors: Record<string, string> = {
    update_task: 'bg-status-info/20 text-status-info',
    create_update: 'bg-status-success/20 text-status-success',
    change_status: 'bg-primary/20 text-primary',
    create_item: 'bg-status-success/20 text-status-success',
  }

  const confidenceColor =
    action.confidence >= 0.8
      ? 'text-status-success'
      : action.confidence >= 0.5
        ? 'text-status-warning'
        : 'text-status-error'

  const handleReject = () => {
    if (showRejectReason) {
      onReject(rejectReason || undefined)
      setShowRejectReason(false)
      setRejectReason('')
    } else {
      setShowRejectReason(true)
    }
  }

  const isReviewed = action.status !== 'pending'

  return (
    <div
      className={cn(
        'bg-card border rounded-lg overflow-hidden transition-colors',
        isReviewed ? 'border-border opacity-60' : 'border-border hover:border-primary/50',
        action.status === 'approved' && 'border-status-success/30',
        action.status === 'rejected' && 'border-status-error/30'
      )}
    >
      {/* Header */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className={cn('px-2 py-0.5 text-xs rounded-full', typeColors[action.type])}>
                {typeLabels[action.type]}
              </span>
              <span className="text-sm font-medium text-foreground">{action.featureName}</span>
            </div>

            <p className="text-sm text-muted-foreground">{action.reason}</p>

            <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
              <span className={cn('font-medium', confidenceColor)}>
                {Math.round(action.confidence * 100)}% confianza
              </span>
              <span>Target: {action.target}</span>
              {action.field && <span>Campo: {action.field}</span>}
            </div>
          </div>

          {!isReviewed && (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleReject}
                disabled={disabled}
                className="text-destructive hover:bg-destructive/10"
              >
                <X className="w-4 h-4" />
              </Button>
              <Button size="sm" onClick={onApprove} disabled={disabled}>
                <Check className="w-4 h-4" />
              </Button>
            </div>
          )}

          {isReviewed && (
            <div
              className={cn(
                'flex items-center gap-1.5 px-3 py-1 text-xs rounded-full',
                action.status === 'approved' && 'bg-status-success/20 text-status-success',
                action.status === 'rejected' && 'bg-status-error/20 text-status-error',
                action.status === 'expired' && 'bg-muted text-muted-foreground'
              )}
            >
              {action.status === 'approved' && (
                <>
                  <Check className="w-3 h-3" aria-hidden="true" />
                  Aprobado
                </>
              )}
              {action.status === 'rejected' && (
                <>
                  <X className="w-3 h-3" aria-hidden="true" />
                  Rechazado
                </>
              )}
              {action.status === 'expired' && (
                <>
                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                  Expirado
                </>
              )}
            </div>
          )}
        </div>

        {/* Reject reason input */}
        {showRejectReason && (
          <div className="mt-3 flex gap-2">
            <Input
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Razón del rechazo (opcional)"
              aria-label="Razón del rechazo"
              className="flex-1"
              onKeyDown={(e) => e.key === 'Enter' && handleReject()}
              autoFocus
            />
            <Button size="sm" variant="destructive" onClick={handleReject}>
              Confirmar
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setShowRejectReason(false)
                setRejectReason('')
              }}
            >
              Cancelar
            </Button>
          </div>
        )}

        {/* Expand toggle */}
        <button
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          className="flex items-center gap-1 mt-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          {expanded ? 'Menos detalles' : 'Más detalles'}
        </button>
      </div>

      {/* Expanded details */}
      {expanded && (
        <div className="px-4 pb-4 pt-0 border-t border-border mt-2">
          <div className="pt-3 space-y-3">
            {/* Value change */}
            {action.value !== undefined && (
              <div>
                <span className="text-xs text-muted-foreground block mb-1">Nuevo valor:</span>
                <code className="text-sm bg-secondary px-2 py-1 rounded">
                  {String(action.value)}
                </code>
              </div>
            )}

            {action.previousValue !== undefined && (
              <div>
                <span className="text-xs text-muted-foreground block mb-1">Valor anterior:</span>
                <code className="text-sm bg-secondary px-2 py-1 rounded line-through opacity-50">
                  {String(action.previousValue)}
                </code>
              </div>
            )}

            {/* Related commits */}
            {action.relatedCommits && action.relatedCommits.length > 0 && (
              <div>
                <span className="text-xs text-muted-foreground block mb-1">
                  Commits relacionados:
                </span>
                <div className="space-y-1">
                  {action.relatedCommits.slice(0, 3).map((commit) => (
                    <div key={commit} className="flex items-center gap-2 text-xs">
                      <GitCommit className="w-3 h-3 text-muted-foreground" />
                      <code className="text-primary">{commit.slice(0, 7)}</code>
                    </div>
                  ))}
                  {action.relatedCommits.length > 3 && (
                    <span className="text-xs text-muted-foreground">
                      +{action.relatedCommits.length - 3} más
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Message */}
            {action.message && (
              <div>
                <span className="text-xs text-muted-foreground block mb-1">Mensaje:</span>
                <p className="text-sm">{action.message}</p>
              </div>
            )}

            {/* Rejection reason if rejected */}
            {action.status === 'rejected' && action.rejectionReason && (
              <div className="bg-status-error/10 rounded p-2">
                <span className="text-xs text-status-error block mb-1">Razón del rechazo:</span>
                <p className="text-sm text-status-error">{action.rejectionReason}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
