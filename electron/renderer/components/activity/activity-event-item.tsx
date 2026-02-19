import {
  Plus,
  Pencil,
  Trash2,
  ArrowRightLeft,
  CircleDot,
  Shapes,
  FileUp,
  Bot,
  Upload,
  Settings,
  type LucideIcon,
} from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import type {
  ActivityEvent,
  ActivityActionType,
  ActivityActor,
} from '../../../../shared/types/activity.types'
import {
  ACTIVITY_ACTION_CONFIG,
  ACTIVITY_ACTOR_CONFIG,
} from '../../../../shared/constants/activity.constants'

const ACTION_ICONS: Record<ActivityActionType, LucideIcon> = {
  feature_created: Plus,
  feature_updated: Pencil,
  feature_deleted: Trash2,
  feature_moved: ArrowRightLeft,
  status_changed: CircleDot,
  nature_changed: Shapes,
  import_completed: FileUp,
  bulk_delete: Trash2,
}

const ACTOR_ICONS: Partial<Record<ActivityActor, LucideIcon>> = {
  import: Upload,
  copilot: Bot,
  system: Settings,
}

function formatActivityMessage(event: ActivityEvent): { text: string; detail?: string } {
  const name = event.featureName
  const changes = event.changesJson as Record<string, { from?: string; to?: string }> | null

  switch (event.actionType) {
    case 'feature_created':
      return { text: `Se creó ${name ?? 'un elemento'}` }

    case 'feature_updated': {
      const fields = changes
        ? Object.keys(changes).filter((k) => k !== 'status' && k !== 'nature')
        : []
      const detail = fields.length > 0 ? fields.join(', ') : undefined
      return { text: `Se actualizó ${name ?? 'un elemento'}`, detail }
    }

    case 'feature_deleted':
      return { text: `Se eliminó ${name ?? 'un elemento'}` }

    case 'feature_moved': {
      const detail = changes?.newParent ? `a ${changes.newParent as unknown as string}` : undefined
      return { text: `Se movió ${name ?? 'un elemento'}`, detail }
    }

    case 'status_changed': {
      const statusChange = changes?.status
      const to = statusChange?.to ?? ''
      return { text: `${name ?? 'Elemento'} cambió a ${to}` }
    }

    case 'nature_changed': {
      const natureChange = changes?.nature
      const to = natureChange?.to ?? ''
      return { text: `${name ?? 'Elemento'} → naturaleza ${to}` }
    }

    case 'import_completed': {
      const raw = event.changesJson as Record<string, unknown> | null
      const count = raw?.imported ?? raw?.count ?? '?'
      return { text: `Se importaron ${count} elementos` }
    }

    case 'bulk_delete': {
      const raw = event.changesJson as Record<string, unknown> | null
      const count = raw?.count ?? '?'
      return { text: `Se eliminaron ${count} elementos` }
    }

    default:
      return { text: 'Acción registrada' }
  }
}

interface ActivityEventItemProps {
  event: ActivityEvent
  isLast: boolean
  onNavigate?: (featureId: string) => void
}

export function ActivityEventItem({ event, isLast, onNavigate }: ActivityEventItemProps) {
  const config = ACTIVITY_ACTION_CONFIG[event.actionType]
  const Icon = ACTION_ICONS[event.actionType]
  const actorConfig = ACTIVITY_ACTOR_CONFIG[event.actor]
  const ActorIcon = event.actor !== 'user' ? ACTOR_ICONS[event.actor] : undefined
  const { text, detail } = formatActivityMessage(event)

  const isClickable =
    !!event.featureId &&
    !!onNavigate &&
    event.actionType !== 'feature_deleted' &&
    event.actionType !== 'bulk_delete'

  const handleClick = () => {
    if (isClickable && event.featureId) {
      onNavigate(event.featureId)
    }
  }

  return (
    <div className="relative flex gap-3 pb-4 last:pb-0">
      {/* Connector line */}
      {!isLast && (
        <div className="absolute left-[9px] top-6 bottom-0 w-px bg-border" aria-hidden="true" />
      )}

      {/* Dot with icon */}
      <div
        className={`relative z-10 flex items-center justify-center w-5 h-5 rounded-full shrink-0 mt-0.5 ${config.dotClass}/15`}
      >
        <Icon className={`w-3 h-3 ${config.colorClass}`} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm text-foreground leading-snug">
              {isClickable ? (
                <button
                  onClick={handleClick}
                  className="text-left hover:text-primary transition-colors"
                >
                  {text}
                </button>
              ) : (
                text
              )}
            </p>
            {detail && <p className="text-xs text-muted-foreground mt-0.5">{detail}</p>}
          </div>

          {/* Timestamp + actor */}
          <div className="flex items-center gap-1.5 shrink-0">
            {ActorIcon && actorConfig && (
              <span
                className="flex items-center gap-0.5 text-[10px] text-muted-foreground bg-muted/50 rounded px-1 py-0.5"
                title={actorConfig.label}
              >
                <ActorIcon className="w-3 h-3" />
              </span>
            )}
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              {formatDistanceToNow(new Date(event.createdAt), { addSuffix: true, locale: es })}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
