import { Gift } from 'lucide-react'
import { Button } from '../ui'
import { useWhatsNewStore } from '../../store/whats-new.store'
import { ANNOUNCEMENTS } from '../../../../shared/constants/whats-new.constants'

export function WhatsNewButton() {
  const unreadCount = useWhatsNewStore((s) => s.unreadCount)
  const open = useWhatsNewStore((s) => s.open)
  const isLoaded = useWhatsNewStore((s) => s.isLoaded)

  if (!isLoaded || ANNOUNCEMENTS.length === 0) return null

  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-8 relative"
      onClick={open}
      aria-label={unreadCount > 0 ? `Novedades (${unreadCount} sin leer)` : 'Novedades'}
      title="Novedades"
    >
      <Gift className="w-4 h-4" />
      {unreadCount > 0 && (
        <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </Button>
  )
}
