import { useState, useCallback } from 'react'

interface UseAsyncState<T> {
  data: T | null
  loading: boolean
  error: string | null
}

interface UseAsyncReturn<T, A extends unknown[]> extends UseAsyncState<T> {
  execute: (...args: A) => Promise<T | null>
  reset: () => void
}

/**
 * Generic hook for async operations with loading/error state
 */
export function useAsync<T, A extends unknown[]>(
  asyncFn: (...args: A) => Promise<T>
): UseAsyncReturn<T, A> {
  const [state, setState] = useState<UseAsyncState<T>>({
    data: null,
    loading: false,
    error: null,
  })

  const execute = useCallback(
    async (...args: A): Promise<T | null> => {
      setState({ data: null, loading: true, error: null })

      try {
        const result = await asyncFn(...args)
        setState({ data: result, loading: false, error: null })
        return result
      } catch (err) {
        const error = err instanceof Error ? err.message : 'Unknown error'
        setState({ data: null, loading: false, error })
        return null
      }
    },
    [asyncFn]
  )

  const reset = useCallback(() => {
    setState({ data: null, loading: false, error: null })
  }, [])

  return { ...state, execute, reset }
}

/**
 * Hook for IPC invoke calls with automatic loading state
 */
export function useIpcInvoke<T, A extends unknown[]>(channel: string): UseAsyncReturn<T, A> {
  const invoke = useCallback(
    async (...args: A): Promise<T> => {
      return window.api.invoke(channel, ...args)
    },
    [channel]
  )

  return useAsync<T, A>(invoke)
}
