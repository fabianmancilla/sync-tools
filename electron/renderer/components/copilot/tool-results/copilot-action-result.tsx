import { Plus, Pencil, Trash2, type LucideIcon } from 'lucide-react'
import { cn } from '../../../lib/utils'
import { useCopilotStore } from '../../../store/copilot.store'
import type {
  CreateFeatureResult,
  UpdateFeatureResult,
  DeleteFeatureResult,
} from './tool-result.types'

type ActionType = 'create' | 'update' | 'delete'

const ACTION_CONFIG: Record<
  ActionType,
  { icon: LucideIcon; color: string; bgColor: string; label: string }
> = {
  create: {
    icon: Plus,
    color: 'text-emerald-600 dark:text-emerald-400',
    bgColor: 'bg-emerald-500/10',
    label: 'Creado',
  },
  update: {
    icon: Pencil,
    color: 'text-blue-600 dark:text-blue-400',
    bgColor: 'bg-blue-500/10',
    label: 'Actualizado',
  },
  delete: {
    icon: Trash2,
    color: 'text-red-600 dark:text-red-400',
    bgColor: 'bg-red-500/10',
    label: 'Eliminado',
  },
}

interface CopilotActionResultProps {
  action: ActionType
  data: CreateFeatureResult | UpdateFeatureResult | DeleteFeatureResult
}

export function CopilotActionResult({ action, data }: CopilotActionResultProps) {
  const config = ACTION_CONFIG[action]
  const Icon = config.icon
  const id = 'id' in data ? data.id : undefined

  const handleNavigate = () => {
    if (id) useCopilotStore.getState().setSelectedFeatureId(id)
  }

  return (
    <div className="rounded-md border border-border bg-muted/30 animate-fade-up">
      <div
        className={cn(
          'flex items-center gap-2.5 px-3 py-2.5',
          id && 'cursor-pointer hover:bg-accent/50 transition-colors'
        )}
        onClick={id ? handleNavigate : undefined}
        role={id ? 'button' : undefined}
        tabIndex={id ? 0 : undefined}
        onKeyDown={
          id
            ? (e) => {
                if (e.key === 'Enter') handleNavigate()
              }
            : undefined
        }
      >
        <span
          className={cn(
            'flex items-center justify-center h-6 w-6 rounded-full shrink-0',
            config.bgColor
          )}
        >
          <Icon className={cn('h-3.5 w-3.5', config.color)} />
        </span>
        <div className="flex-1 min-w-0">
          <span className="text-xs font-medium truncate block">{data.name}</span>
          <span className={cn('text-[10px]', config.color)}>{config.label}</span>
        </div>
      </div>
    </div>
  )
}
