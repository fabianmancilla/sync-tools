import { CheckCircle2, XCircle, Clock, AlertTriangle, Filter, Inbox } from 'lucide-react'
import { Button } from '../ui/button'
import { EmptyState } from '../ui/empty-state'
import { ActionCard } from './ActionCard'
import { cn } from '../../lib/utils'
import type { HITLAction, HITLQueueSummary } from '../../../../shared/types/hitl.types'
import { useState } from 'react'

type FilterStatus = 'all' | 'pending' | 'approved' | 'rejected'

interface ReviewQueueProps {
  actions: HITLAction[]
  summary: HITLQueueSummary
  loading: boolean
  onApprove: (actionId: string) => void
  onReject: (actionId: string, reason?: string) => void
  onApproveAll: () => void
  onRejectAll: () => void
}

export function ReviewQueue({
  actions,
  summary,
  loading,
  onApprove,
  onReject,
  onApproveAll,
  onRejectAll,
}: ReviewQueueProps) {
  const [filter, setFilter] = useState<FilterStatus>('pending')

  const filteredActions = filter === 'all' ? actions : actions.filter((a) => a.status === filter)

  const pendingActions = actions.filter((a) => a.status === 'pending')

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4">
        <SummaryCard
          icon={Clock}
          label="Pendientes"
          value={summary.pending}
          variant="warning"
          active={filter === 'pending'}
          onClick={() => setFilter('pending')}
        />
        <SummaryCard
          icon={CheckCircle2}
          label="Aprobadas"
          value={summary.approved}
          variant="success"
          active={filter === 'approved'}
          onClick={() => setFilter('approved')}
        />
        <SummaryCard
          icon={XCircle}
          label="Rechazadas"
          value={summary.rejected}
          variant="error"
          active={filter === 'rejected'}
          onClick={() => setFilter('rejected')}
        />
        <SummaryCard
          icon={AlertTriangle}
          label="Expiradas"
          value={summary.expired}
          variant="muted"
          active={false}
          onClick={() => {}}
        />
      </div>

      {/* Batch Actions */}
      {pendingActions.length > 0 && (
        <div className="flex items-center justify-between bg-card border border-border rounded-lg p-4">
          <div className="text-sm text-muted-foreground">
            {pendingActions.length} accion{pendingActions.length !== 1 ? 'es' : ''} pendiente
            {pendingActions.length !== 1 ? 's' : ''} de revisión
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onRejectAll} disabled={loading}>
              <XCircle className="w-4 h-4 mr-1" />
              Rechazar todas
            </Button>
            <Button size="sm" onClick={onApproveAll} disabled={loading}>
              <CheckCircle2 className="w-4 h-4 mr-1" />
              Aprobar todas
            </Button>
          </div>
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex items-center gap-2">
        <Filter className="w-4 h-4 text-muted-foreground" />
        <div className="flex gap-1">
          {(['all', 'pending', 'approved', 'rejected'] as FilterStatus[]).map((status) => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={cn(
                'px-3 py-1.5 text-xs rounded-full transition-colors',
                filter === status
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary text-muted-foreground hover:text-foreground'
              )}
            >
              {status === 'all' && 'Todas'}
              {status === 'pending' && 'Pendientes'}
              {status === 'approved' && 'Aprobadas'}
              {status === 'rejected' && 'Rechazadas'}
            </button>
          ))}
        </div>
      </div>

      {/* Actions List */}
      {filteredActions.length === 0 ? (
        <div className="bg-card border border-border rounded-lg">
          <EmptyState
            icon={filter === 'pending' ? CheckCircle2 : Inbox}
            title={filter === 'pending' ? 'Sin acciones pendientes' : 'Sin acciones'}
            description={
              filter === 'pending'
                ? 'Todas las acciones han sido revisadas'
                : 'No hay acciones en esta categoría'
            }
            size="lg"
          />
        </div>
      ) : (
        <div className="space-y-3">
          {filteredActions.map((action) => (
            <ActionCard
              key={action.id}
              action={action}
              onApprove={() => onApprove(action.id)}
              onReject={(reason) => onReject(action.id, reason)}
              disabled={loading}
            />
          ))}
        </div>
      )}
    </div>
  )
}

interface SummaryCardProps {
  icon: React.ElementType
  label: string
  value: number
  variant: 'warning' | 'success' | 'error' | 'muted'
  active: boolean
  onClick: () => void
}

function SummaryCard({ icon: Icon, label, value, variant, active, onClick }: SummaryCardProps) {
  const variantStyles = {
    warning: 'text-status-warning',
    success: 'text-status-success',
    error: 'text-status-error',
    muted: 'text-muted-foreground',
  }

  return (
    <button
      onClick={onClick}
      className={cn(
        'bg-card border rounded-lg p-4 text-left transition-all duration-200 hover:shadow-md',
        active ? 'border-primary' : 'border-border hover:border-primary/50'
      )}
    >
      <div className="flex items-center gap-2 mb-1">
        <Icon className={cn('w-4 h-4', variantStyles[variant])} />
        <span className="text-sm text-muted-foreground">{label}</span>
      </div>
      <div className="text-2xl font-bold text-foreground">{value}</div>
    </button>
  )
}
