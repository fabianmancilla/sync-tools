import { AlertTriangle, RefreshCw, Settings, Search } from 'lucide-react'
import { Button } from '../ui/button'

interface CopilotErrorMessageProps {
  error: string
  onRetry?: () => void
  onDismiss: () => void
}

/** Derive actionable suggestions from error message */
function getErrorSuggestions(
  error: string
): { label: string; icon: typeof Search; action: 'retry' | 'settings' | 'search' }[] {
  const lower = error.toLowerCase()

  if (
    lower.includes('conexi') ||
    lower.includes('connect') ||
    lower.includes('timeout') ||
    lower.includes('network')
  ) {
    return [
      { label: 'Reintentar', icon: RefreshCw, action: 'retry' },
      { label: 'Verificar configuración', icon: Settings, action: 'settings' },
    ]
  }

  if (lower.includes('no encontr') || lower.includes('not found')) {
    return [
      { label: 'Buscar similar', icon: Search, action: 'search' },
      { label: 'Reintentar', icon: RefreshCw, action: 'retry' },
    ]
  }

  if (lower.includes('config') || lower.includes('api key') || lower.includes('modelo')) {
    return [{ label: 'Ir a configuración', icon: Settings, action: 'settings' }]
  }

  return [{ label: 'Reintentar', icon: RefreshCw, action: 'retry' }]
}

export function CopilotErrorMessage({ error, onRetry, onDismiss }: CopilotErrorMessageProps) {
  const suggestions = getErrorSuggestions(error)

  return (
    <div
      className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 space-y-2 animate-fade-up"
      role="alert"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm text-destructive font-medium">Error</p>
          <p className="text-xs text-muted-foreground mt-0.5">{error}</p>
        </div>
        <button
          onClick={onDismiss}
          className="text-muted-foreground hover:text-foreground shrink-0"
          aria-label="Descartar error"
        >
          <span className="text-xs">✕</span>
        </button>
      </div>

      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {suggestions.map((suggestion) => (
            <Button
              key={suggestion.label}
              variant="ghost"
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => {
                if (suggestion.action === 'retry' && onRetry) {
                  onRetry()
                } else if (suggestion.action === 'settings') {
                  window.location.hash = '#/settings'
                } else if (suggestion.action === 'search' && onRetry) {
                  onRetry()
                }
              }}
            >
              <suggestion.icon className="w-3 h-3 mr-1" />
              {suggestion.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
