import { useCallback, useEffect, useState } from 'react'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import type { MondayBoard, MondayColumn } from '../../../shared/types/monday.types'

interface MondayTestResult {
  success: boolean
  user?: {
    id: string
    name: string
    email: string
  }
  error?: string
}

/**
 * Hook para probar la conexión con Monday
 */
export function useMondayTest() {
  const [result, setResult] = useState<MondayTestResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const test = useCallback(async (token?: string) => {
    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<MondayTestResult>(IPC_CHANNELS.MONDAY_TEST, token)
      setResult(result)
      if (!result.success) {
        setError(result.error || 'Error de conexión')
      }
      return result
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Error al probar conexión'
      setError(errorMsg)
      setResult({ success: false, error: errorMsg })
      return { success: false, error: errorMsg }
    } finally {
      setLoading(false)
    }
  }, [])

  return { result, loading, error, test }
}

/**
 * Hook para obtener los tableros de Monday
 */
export function useMondayBoards() {
  const [boards, setBoards] = useState<MondayBoard[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async (token?: string, limit = 50) => {
    setLoading(true)
    setError(null)

    try {
      const result = await window.api.invoke<MondayBoard[]>(
        IPC_CHANNELS.MONDAY_BOARDS,
        token,
        limit
      )
      setBoards(result ?? [])
      return result
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Error al cargar tableros'
      setError(errorMsg)
      return []
    } finally {
      setLoading(false)
    }
  }, [])

  return { boards, loading, error, refresh }
}

/**
 * Hook para obtener un tablero específico
 */
export function useMondayBoard(boardId: string | null, token?: string) {
  const [board, setBoard] = useState<MondayBoard | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(
    async (overrideToken?: string) => {
      if (!boardId) {
        setBoard(null)
        return null
      }

      setLoading(true)
      setError(null)

      try {
        const result = await window.api.invoke<MondayBoard | null>(
          IPC_CHANNELS.MONDAY_BOARD,
          overrideToken ?? token,
          boardId
        )
        setBoard(result)
        return result
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Error al cargar tablero'
        setError(errorMsg)
        return null
      } finally {
        setLoading(false)
      }
    },
    [boardId, token]
  )

  useEffect(() => {
    refresh()
  }, [refresh])

  return { board, loading, error, refresh }
}

/**
 * Hook para obtener las columnas de un tablero
 */
export function useMondayColumns(boardId: string | null, token?: string) {
  const [columns, setColumns] = useState<MondayColumn[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(
    async (overrideToken?: string) => {
      if (!boardId) {
        setColumns([])
        return []
      }

      setLoading(true)
      setError(null)

      try {
        const result = await window.api.invoke<MondayColumn[]>(
          IPC_CHANNELS.MONDAY_COLUMNS,
          overrideToken ?? token,
          boardId
        )
        setColumns(result ?? [])
        return result
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Error al cargar columnas'
        setError(errorMsg)
        return []
      } finally {
        setLoading(false)
      }
    },
    [boardId, token]
  )

  useEffect(() => {
    refresh()
  }, [refresh])

  return { columns, loading, error, refresh }
}

/**
 * Hook combinado para operaciones Monday
 */
export function useMonday() {
  const testConnection = useCallback(async (token?: string) => {
    return window.api.invoke<MondayTestResult>(IPC_CHANNELS.MONDAY_TEST, token)
  }, [])

  const getBoards = useCallback(async (token?: string, limit = 50) => {
    return window.api.invoke<MondayBoard[]>(IPC_CHANNELS.MONDAY_BOARDS, token, limit)
  }, [])

  const getBoard = useCallback(async (token: string | undefined, boardId: string) => {
    return window.api.invoke<MondayBoard | null>(IPC_CHANNELS.MONDAY_BOARD, token, boardId)
  }, [])

  const getColumns = useCallback(async (token: string | undefined, boardId: string) => {
    return window.api.invoke<MondayColumn[]>(IPC_CHANNELS.MONDAY_COLUMNS, token, boardId)
  }, [])

  return { testConnection, getBoards, getBoard, getColumns }
}
