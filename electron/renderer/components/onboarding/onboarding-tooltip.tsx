import { useEffect, useRef } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { X } from 'lucide-react'
import { ONBOARDING_TOOLTIP_CONFIGS } from '../../../../shared/constants/onboarding.constants'
import type { OnboardingTooltipId } from '../../../../shared/constants/onboarding.constants'
import { useOnboarding } from './onboarding-provider'
import { cn } from '../../lib/utils'

interface OnboardingTooltipProps {
  id: OnboardingTooltipId
  children: React.ReactNode
  side?: 'top' | 'bottom' | 'left' | 'right'
  align?: 'start' | 'center' | 'end'
  sideOffset?: number
}

export function OnboardingTooltip({
  id,
  children,
  side = 'bottom',
  align = 'start',
  sideOffset = 8,
}: OnboardingTooltipProps) {
  const { isActive, dismiss, dismissAll } = useOnboarding(id)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const config = ONBOARDING_TOOLTIP_CONFIGS.find((c) => c.id === id)

  // Auto-focus "Entendido" button when tooltip becomes active
  useEffect(() => {
    if (isActive && buttonRef.current) {
      // Small delay to allow Popover to mount
      const timer = setTimeout(() => buttonRef.current?.focus(), 100)
      return () => clearTimeout(timer)
    }
  }, [isActive])

  if (!config) return <>{children}</>

  return (
    <Popover.Root open={isActive}>
      <Popover.Anchor asChild>{children}</Popover.Anchor>
      {isActive && (
        <Popover.Portal>
          <Popover.Content
            side={side}
            align={align}
            sideOffset={sideOffset}
            className={cn(
              'z-[100] max-w-[280px] rounded-lg border border-primary/20 bg-popover p-3',
              'shadow-lg animate-scale-in',
              'focus:outline-none'
            )}
            onInteractOutside={(e) => {
              e.preventDefault()
              dismiss()
            }}
            onEscapeKeyDown={dismiss}
          >
            <div className="flex items-start justify-between gap-2 mb-1">
              <p className="text-sm font-semibold text-popover-foreground">{config.title}</p>
              <button
                type="button"
                onClick={dismiss}
                className="shrink-0 text-muted-foreground/50 hover:text-muted-foreground transition-colors"
                aria-label="Cerrar"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-popover-foreground/80 leading-relaxed mb-3">
              {config.message}
            </p>
            <div className="flex items-center justify-between">
              <button
                ref={buttonRef}
                type="button"
                onClick={dismiss}
                className={cn(
                  'px-3 py-1 text-xs font-medium rounded-md',
                  'bg-primary text-primary-foreground',
                  'hover:bg-primary/90 transition-colors',
                  'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
                )}
              >
                Entendido
              </button>
              <button
                type="button"
                onClick={dismissAll}
                className="text-[11px] text-muted-foreground/60 hover:text-muted-foreground transition-colors"
              >
                No mostrar más
              </button>
            </div>
            <Popover.Arrow className="fill-popover stroke-primary/20 stroke-1" />
          </Popover.Content>
        </Popover.Portal>
      )}
    </Popover.Root>
  )
}
