import { useState, useCallback } from 'react'
import {
  DEFAULT_VIEW_MODE,
  isValidViewMode,
  type ViewMode,
} from '../../../shared/constants/views.constants'

const STORAGE_PREFIX = 'view-mode-'

function getStoredViewMode(projectId: string): ViewMode {
  try {
    const stored = localStorage.getItem(`${STORAGE_PREFIX}${projectId}`)
    if (stored && isValidViewMode(stored)) return stored
    return DEFAULT_VIEW_MODE
  } catch {
    return DEFAULT_VIEW_MODE
  }
}

export function useViewMode(projectId: string) {
  const [viewMode, setViewModeState] = useState<ViewMode>(() => getStoredViewMode(projectId))

  const setViewMode = useCallback(
    (mode: ViewMode) => {
      setViewModeState(mode)
      try {
        localStorage.setItem(`${STORAGE_PREFIX}${projectId}`, mode)
      } catch {
        // localStorage no disponible
      }
    },
    [projectId]
  )

  return { viewMode, setViewMode }
}
