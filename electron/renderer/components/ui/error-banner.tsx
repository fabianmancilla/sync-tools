import { AlertTriangle, X } from 'lucide-react'
import { cn } from '../../lib/utils'

interface ErrorBannerProps {
  message: string
  variant?: 'inline' | 'banner'
  onDismiss?: () => void
  className?: string
}

function ErrorBanner({ message, variant = 'inline', onDismiss, className }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-2 text-sm rounded-lg border',
        variant === 'banner'
          ? 'px-4 py-3 bg-status-error/10 border-status-error/30 text-status-error'
          : 'px-3 py-2 bg-destructive/10 border-destructive/20 text-destructive',
        className
      )}
    >
      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
      <span className="flex-1">{message}</span>
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="shrink-0 p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
          aria-label="Cerrar error"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  )
}

export { ErrorBanner }
export type { ErrorBannerProps }
