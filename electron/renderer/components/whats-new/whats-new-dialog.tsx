import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog'
import { AnnouncementCard } from './announcement-card'
import { ANNOUNCEMENTS } from '../../../../shared/constants/whats-new.constants'
import type { Announcement } from '../../../../shared/constants/whats-new.constants'

interface WhatsNewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  unreadIds: Set<string>
  onAction: (announcement: Announcement) => void
}

export function WhatsNewDialog({ open, onOpenChange, unreadIds, onAction }: WhatsNewDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Novedades</DialogTitle>
          <DialogDescription>Ultimas mejoras en Sync Tools</DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] overflow-y-auto space-y-2 pr-1">
          {ANNOUNCEMENTS.map((announcement) => (
            <AnnouncementCard
              key={announcement.id}
              announcement={announcement}
              isUnread={unreadIds.has(announcement.id)}
              onAction={onAction}
            />
          ))}
          {ANNOUNCEMENTS.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">
              No hay novedades todavia.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
