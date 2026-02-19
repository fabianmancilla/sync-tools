import { useState, useEffect, useCallback } from 'react'
import { BrainCircuit, Loader2, WifiOff, Wifi } from 'lucide-react'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'
import { cn } from '../../lib/utils'

type AIStatus = 'unknown' | 'checking' | 'connected' | 'disconnected'

interface AIStatusBadgeProps {
  className?: string
  showLabel?: boolean
  autoCheck?: boolean
  checkInterval?: number // ms
}

interface AITestResult {
  success: boolean
  error?: string
  provider?: string
  model?: string
}

export function AIStatusBadge({
  className,
  showLabel = true,
  autoCheck = true,
  checkInterval = 60000, // 1 minuto
}: AIStatusBadgeProps) {
  const [status, setStatus] = useState<AIStatus>('unknown')
  const [provider, setProvider] = useState<string | null>(null)

  const checkConnection = useCallback(async () => {
    setStatus('checking')
    try {
      const result = await window.api.invoke<AITestResult>(IPC_CHANNELS.AI_TEST_CONNECTION)
      if (result.success) {
        setStatus('connected')
        setProvider(result.provider || null)
      } else {
        setStatus('disconnected')
        setProvider(null)
      }
    } catch {
      setStatus('disconnected')
      setProvider(null)
    }
  }, [])

  useEffect(() => {
    if (autoCheck) {
      checkConnection()
      const interval = setInterval(checkConnection, checkInterval)
      return () => clearInterval(interval)
    }
  }, [autoCheck, checkInterval, checkConnection])

  const statusConfig = {
    unknown: {
      icon: BrainCircuit,
      color: 'text-muted-foreground',
      bg: 'bg-muted/50',
      label: 'IA',
    },
    checking: {
      icon: Loader2,
      color: 'text-muted-foreground',
      bg: 'bg-muted/50',
      label: 'Verificando...',
    },
    connected: {
      icon: Wifi,
      color: 'text-green-600',
      bg: 'bg-green-100 dark:bg-green-900/30',
      label: provider || 'IA Conectada',
    },
    disconnected: {
      icon: WifiOff,
      color: 'text-amber-600',
      bg: 'bg-amber-100 dark:bg-amber-900/30',
      label: 'IA Desconectada',
    },
  }

  const config = statusConfig[status]
  const Icon = config.icon

  return (
    <button
      onClick={checkConnection}
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium transition-colors',
        config.bg,
        config.color,
        'hover:opacity-80 cursor-pointer',
        className
      )}
      title={
        status === 'connected'
          ? `Conectado a ${provider || 'IA'}`
          : 'Click para verificar conexión IA'
      }
    >
      <Icon className={cn('w-3.5 h-3.5', status === 'checking' && 'animate-spin')} />
      {showLabel && <span className="max-w-[180px] truncate">{config.label}</span>}
    </button>
  )
}
