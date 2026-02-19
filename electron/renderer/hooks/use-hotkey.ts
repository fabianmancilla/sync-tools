import { useCallback, useEffect } from 'react'

type Modifier = 'meta' | 'ctrl' | 'shift' | 'alt'

interface HotkeyOptions {
  allowInInputs?: boolean
}

export function useHotkey(
  key: string,
  modifiers: Modifier[],
  callback: () => void,
  options?: HotkeyOptions
): void {
  const handler = useCallback(
    (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== key.toLowerCase()) return

      const needsMeta = modifiers.includes('meta')
      const needsCtrl = modifiers.includes('ctrl')
      const needsShift = modifiers.includes('shift')
      const needsAlt = modifiers.includes('alt')

      // En Mac, Cmd = metaKey. En Windows/Linux, Ctrl = ctrlKey.
      // Si se pide 'meta', aceptar metaKey OR ctrlKey para cross-platform.
      const metaOrCtrl = e.metaKey || e.ctrlKey

      if (needsMeta && !metaOrCtrl) return
      if (needsCtrl && !e.ctrlKey) return
      if (needsShift && !e.shiftKey) return
      if (needsAlt && !e.altKey) return

      // Evitar activar si el foco está en un input/textarea (salvo Escape)
      const target = e.target as HTMLElement
      if (
        key !== 'Escape' &&
        !options?.allowInInputs &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        // Permitir Cmd+K incluso en inputs
        if (needsMeta && key.toLowerCase() === 'k') {
          e.preventDefault()
          callback()
          return
        }
        return
      }

      e.preventDefault()
      callback()
    },
    [key, modifiers, callback, options?.allowInInputs]
  )

  useEffect(() => {
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [handler])
}
