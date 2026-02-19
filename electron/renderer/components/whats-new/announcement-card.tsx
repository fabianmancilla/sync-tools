import { ExternalLink } from 'lucide-react'
import { Button } from '../ui'
import { cn } from '../../lib/utils'
import type { Announcement } from '../../../../shared/constants/whats-new.constants'

interface AnnouncementCardProps {
  announcement: Announcement
  isUnread?: boolean
  onAction?: (announcement: Announcement) => void
}

export function AnnouncementCard({ announcement, isUnread, onAction }: AnnouncementCardProps) {
  return (
    <div
      className={cn(
        'border rounded-lg p-3 transition-colors',
        isUnread ? 'border-l-[3px] border-l-primary border-border bg-primary/5' : 'border-border'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className={cn('text-sm font-medium', !isUnread && 'text-muted-foreground')}>
          {announcement.title}
        </h3>
        <span className="text-[10px] text-muted-foreground whitespace-nowrap mt-0.5">
          v{announcement.version}
        </span>
      </div>
      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
        {announcement.description}
      </p>
      {announcement.action && onAction && (
        <Button
          variant="outline"
          size="sm"
          className="mt-2 h-7 text-xs gap-1"
          onClick={() => onAction(announcement)}
        >
          <ExternalLink className="w-3 h-3" />
          {announcement.action.label}
        </Button>
      )}
    </div>
  )
}
