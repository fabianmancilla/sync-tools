import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { toast } from 'sonner'
import {
  computeDiscoveryLevel,
  getNaturesForLevel,
  MAX_DISCOVERY_LEVEL,
  NATURE_DISCOVERY_LEVELS,
  type NodeNatureConfig,
} from '../../../shared/constants/nature.constants'

const STORAGE_PREFIX = 'nature-discovery-'

function getStoredLevel(projectId: string): number {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${projectId}`)
    if (raw === null) return 0
    const parsed = JSON.parse(raw)
    return typeof parsed.maxLevel === 'number' ? parsed.maxLevel : 0
  } catch {
    return 0
  }
}

function setStoredLevel(projectId: string, level: number): void {
  localStorage.setItem(`${STORAGE_PREFIX}${projectId}`, JSON.stringify({ maxLevel: level }))
}

interface UseNatureDiscoveryResult {
  /** Naturalezas disponibles según el nivel actual */
  availableNatures: NodeNatureConfig[]
  /** Nivel de descubrimiento actual (0, 1, o 2) */
  discoveryLevel: number
  /** Desbloquea todas las naturalezas para este proyecto */
  unlockAll: () => void
  /** true si todas las naturalezas están desbloqueadas */
  isFullyUnlocked: boolean
}

export function useNatureDiscovery(
  projectId: string | null,
  featureCount: number,
  unlockAllGlobal: boolean = false
): UseNatureDiscoveryResult {
  const [maxStoredLevel, setMaxStoredLevel] = useState(() =>
    projectId ? getStoredLevel(projectId) : 0
  )
  const prevLevelRef = useRef(maxStoredLevel)

  // Recalcular al cambiar de proyecto
  useEffect(() => {
    if (projectId) {
      const stored = getStoredLevel(projectId)
      setMaxStoredLevel(stored)
      prevLevelRef.current = stored
    }
  }, [projectId])

  // Calcular nivel por feature count, tomar max con almacenado
  const computedLevel = useMemo(() => computeDiscoveryLevel(featureCount), [featureCount])
  const effectiveLevel = unlockAllGlobal
    ? MAX_DISCOVERY_LEVEL
    : Math.max(computedLevel, maxStoredLevel)

  // Persistir y notificar si el nivel sube
  useEffect(() => {
    if (!projectId || unlockAllGlobal) return
    if (effectiveLevel > maxStoredLevel) {
      setStoredLevel(projectId, effectiveLevel)
      setMaxStoredLevel(effectiveLevel)
    }
    if (effectiveLevel > prevLevelRef.current) {
      // Notificar naturalezas nuevas
      const prevNatures = new Set(NATURE_DISCOVERY_LEVELS[prevLevelRef.current].natures)
      const newNatures = getNaturesForLevel(effectiveLevel).filter((n) => !prevNatures.has(n.key))
      if (newNatures.length > 0) {
        const names = newNatures.map((n) => n.displayName).join(', ')
        toast.info(`Nuevas naturalezas disponibles: ${names}`, {
          description: 'Tu mapa crece. Ahora puedes clasificar con más precisión.',
          duration: 5000,
        })
      }
      prevLevelRef.current = effectiveLevel
    }
  }, [effectiveLevel, maxStoredLevel, projectId, unlockAllGlobal])

  const unlockAll = useCallback(() => {
    if (!projectId) return
    setStoredLevel(projectId, MAX_DISCOVERY_LEVEL)
    setMaxStoredLevel(MAX_DISCOVERY_LEVEL)
    prevLevelRef.current = MAX_DISCOVERY_LEVEL
  }, [projectId])

  const availableNatures = useMemo(() => getNaturesForLevel(effectiveLevel), [effectiveLevel])

  return {
    availableNatures,
    discoveryLevel: effectiveLevel,
    unlockAll,
    isFullyUnlocked: effectiveLevel >= MAX_DISCOVERY_LEVEL,
  }
}
