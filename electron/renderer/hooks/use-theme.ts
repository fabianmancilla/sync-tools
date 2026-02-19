import { useEffect, useState, useCallback } from 'react'
import type { ThemeMode } from '../../../shared/types/settings.types'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'

/**
 * Hook para gestionar el tema claro/oscuro de la aplicación.
 * Carga el tema guardado al iniciar y lo aplica al elemento <html>.
 */
export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>('dark')
  const [isLoading, setIsLoading] = useState(true)

  // Aplicar tema al documento
  const applyTheme = useCallback((newTheme: ThemeMode) => {
    const root = document.documentElement
    if (newTheme === 'light') {
      root.classList.add('light')
      root.classList.remove('dark')
    } else {
      root.classList.add('dark')
      root.classList.remove('light')
    }
  }, [])

  // Cambiar tema y persistir
  const setTheme = useCallback(
    async (newTheme: ThemeMode) => {
      setThemeState(newTheme)
      applyTheme(newTheme)
    },
    [applyTheme]
  )

  // Cargar tema al montar
  useEffect(() => {
    async function loadTheme() {
      try {
        const settings = await window.api.invoke<{ theme: ThemeMode }>(IPC_CHANNELS.SETTINGS_GET)
        const savedTheme = settings?.theme || 'dark'
        setThemeState(savedTheme)
        applyTheme(savedTheme)
      } catch (_error) {
        // Si falla, aplicar tema oscuro por defecto
        applyTheme('dark')
      } finally {
        setIsLoading(false)
      }
    }

    loadTheme()
  }, [applyTheme])

  return { theme, setTheme, isLoading }
}
