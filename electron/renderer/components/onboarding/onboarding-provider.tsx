import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  ALL_ONBOARDING_IDS,
  ONBOARDING_TOOLTIP_CONFIGS,
} from '../../../../shared/constants/onboarding.constants'
import type { OnboardingTooltipId } from '../../../../shared/constants/onboarding.constants'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'
import type { AppSettings } from '../../../../shared/types/settings.types'

interface OnboardingContextValue {
  activeTooltipId: OnboardingTooltipId | null
  register: (id: OnboardingTooltipId) => void
  unregister: (id: OnboardingTooltipId) => void
  dismiss: (id: OnboardingTooltipId) => void
  dismissAll: () => void
  resetAll: () => void
  isLoading: boolean
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null)

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())
  const [registered, setRegistered] = useState<Set<OnboardingTooltipId>>(new Set())
  const [isLoading, setIsLoading] = useState(true)
  const persistTimeoutRef = useRef<ReturnType<typeof setTimeout>>()

  // Load dismissed tooltips from settings on mount
  useEffect(() => {
    async function load() {
      try {
        const settings = await window.api.invoke<AppSettings>(IPC_CHANNELS.SETTINGS_GET)
        const ids = settings.dismissedOnboardingTooltips ?? []
        setDismissed(new Set(ids))
      } catch {
        // Settings unavailable, start fresh
      } finally {
        setIsLoading(false)
      }
    }
    load()
  }, [])

  // Persist dismissed tooltips to settings (debounced)
  const persistDismissed = useCallback((ids: Set<string>) => {
    if (persistTimeoutRef.current) clearTimeout(persistTimeoutRef.current)
    persistTimeoutRef.current = setTimeout(() => {
      window.api
        .invoke(IPC_CHANNELS.SETTINGS_SET, {
          dismissedOnboardingTooltips: [...ids],
        })
        .catch(() => {})
    }, 300)
  }, [])

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (persistTimeoutRef.current) clearTimeout(persistTimeoutRef.current)
    }
  }, [])

  // Compute active tooltip: highest priority among registered & not dismissed
  const activeTooltipId = useMemo<OnboardingTooltipId | null>(() => {
    if (isLoading) return null
    const eligible = ONBOARDING_TOOLTIP_CONFIGS.filter(
      (c) => registered.has(c.id) && !dismissed.has(c.id)
    ).sort((a, b) => a.priority - b.priority)
    return eligible.length > 0 ? eligible[0].id : null
  }, [registered, dismissed, isLoading])

  const register = useCallback((id: OnboardingTooltipId) => {
    setRegistered((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }, [])

  const unregister = useCallback((id: OnboardingTooltipId) => {
    setRegistered((prev) => {
      if (!prev.has(id)) return prev
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }, [])

  const dismiss = useCallback(
    (id: OnboardingTooltipId) => {
      setDismissed((prev) => {
        if (prev.has(id)) return prev
        const next = new Set(prev)
        next.add(id)
        persistDismissed(next)
        return next
      })
    },
    [persistDismissed]
  )

  const dismissAll = useCallback(() => {
    const allDismissed = new Set<string>(ALL_ONBOARDING_IDS)
    setDismissed(allDismissed)
    persistDismissed(allDismissed)
  }, [persistDismissed])

  const resetAll = useCallback(() => {
    setDismissed(new Set())
    persistDismissed(new Set())
  }, [persistDismissed])

  const value = useMemo<OnboardingContextValue>(
    () => ({
      activeTooltipId,
      register,
      unregister,
      dismiss,
      dismissAll,
      resetAll,
      isLoading,
    }),
    [activeTooltipId, register, unregister, dismiss, dismissAll, resetAll, isLoading]
  )

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>
}

// --- Hook ---

interface UseOnboardingReturn {
  isActive: boolean
  dismiss: () => void
  dismissAll: () => void
}

export function useOnboarding(id: OnboardingTooltipId): UseOnboardingReturn {
  const ctx = useContext(OnboardingContext)
  if (!ctx) throw new Error('useOnboarding must be used within OnboardingProvider')

  const { activeTooltipId, register, unregister, dismiss, dismissAll } = ctx

  useEffect(() => {
    register(id)
    return () => unregister(id)
  }, [id, register, unregister])

  return {
    isActive: activeTooltipId === id,
    dismiss: () => dismiss(id),
    dismissAll,
  }
}

export function useOnboardingReset() {
  const ctx = useContext(OnboardingContext)
  if (!ctx) throw new Error('useOnboardingReset must be used within OnboardingProvider')
  return ctx.resetAll
}
