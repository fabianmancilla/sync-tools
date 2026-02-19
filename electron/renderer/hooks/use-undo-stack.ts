import { useState, useCallback } from 'react'

interface UndoEntry {
  featureId: string
  previousParentId: string | null
  previousSortOrder: number
  timestamp: number
}

export function useUndoStack(maxSize = 10) {
  const [stack, setStack] = useState<UndoEntry[]>([])

  const push = useCallback(
    (entry: Omit<UndoEntry, 'timestamp'>) => {
      setStack((prev) => [{ ...entry, timestamp: Date.now() }, ...prev].slice(0, maxSize))
    },
    [maxSize]
  )

  const pop = useCallback((): UndoEntry | undefined => {
    let entry: UndoEntry | undefined
    setStack((prev) => {
      if (prev.length === 0) return prev
      entry = prev[0]
      return prev.slice(1)
    })
    return entry
  }, [])

  const clear = useCallback(() => setStack([]), [])

  return { stack, push, pop, clear, canUndo: stack.length > 0 }
}
