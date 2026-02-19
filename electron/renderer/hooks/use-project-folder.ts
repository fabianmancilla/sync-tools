import { useState, useEffect, useCallback } from 'react'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import type {
  FolderStructure,
  SetFolderResult,
  StaleDocInfo,
} from '../../../shared/types/project-folder.types'
import type { DocGenerationResult } from '../../../shared/types/doc-generator.types'
import type { DocType } from '../../../shared/constants/project-folder.constants'

export function useProjectFolder(
  projectId: string | undefined,
  folderPath: string | null | undefined
) {
  const [files, setFiles] = useState<FolderStructure | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [staleDocs, setStaleDocs] = useState<StaleDocInfo[]>([])

  const checkStaleness = useCallback(async () => {
    if (!folderPath || !projectId) {
      setStaleDocs([])
      return
    }
    try {
      const result = await window.api.invoke<StaleDocInfo[]>(
        IPC_CHANNELS.FOLDER_CHECK_STALENESS,
        folderPath,
        projectId
      )
      setStaleDocs(result || [])
    } catch {
      setStaleDocs([])
    }
  }, [folderPath, projectId])

  const refresh = useCallback(async () => {
    if (!folderPath) {
      setFiles(null)
      setStaleDocs([])
      return
    }
    setLoading(true)
    setError(null)
    try {
      const result = await window.api.invoke<{
        success: boolean
        error?: string
        result?: FolderStructure
      }>(IPC_CHANNELS.FOLDER_LIST_FILES, folderPath)
      if (result?.success && result.result) {
        setFiles(result.result)
      } else {
        setError(result?.error || 'Error al listar archivos')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado')
    } finally {
      setLoading(false)
    }
  }, [folderPath])

  useEffect(() => {
    refresh()
  }, [refresh])

  // Check staleness after files are loaded
  useEffect(() => {
    if (files && files.files.some((f) => f.category === 'doc')) {
      checkStaleness()
    }
  }, [files, checkStaleness])

  const setFolder = useCallback(async (): Promise<SetFolderResult | null> => {
    if (!projectId) return null
    try {
      const result = await window.api.invoke<SetFolderResult>(IPC_CHANNELS.FOLDER_SET, projectId)
      return result
    } catch {
      return null
    }
  }, [projectId])

  const createFolder = useCallback(async (): Promise<SetFolderResult | null> => {
    if (!projectId) return null
    try {
      const result = await window.api.invoke<SetFolderResult>(IPC_CHANNELS.FOLDER_CREATE, projectId)
      return result
    } catch {
      return null
    }
  }, [projectId])

  const openFile = useCallback(async (absolutePath: string) => {
    await window.api.invoke(IPC_CHANNELS.FOLDER_OPEN_FILE, absolutePath)
  }, [])

  const openInEditor = useCallback(async (absolutePath: string) => {
    await window.api.invoke(IPC_CHANNELS.FOLDER_OPEN_IN_EDITOR, absolutePath)
  }, [])

  const generateDoc = useCallback(
    async (
      docType: DocType,
      projectName: string,
      moduleId?: string,
      includeAI?: boolean
    ): Promise<DocGenerationResult | null> => {
      if (!projectId || !folderPath) return null
      try {
        return await window.api.invoke<DocGenerationResult>(IPC_CHANNELS.FOLDER_GENERATE_DOC, {
          projectId,
          projectName,
          folderPath,
          docType,
          moduleId,
          includeAI,
        })
      } catch {
        return null
      }
    },
    [projectId, folderPath]
  )

  const importMockup = useCallback(async (): Promise<string[] | null> => {
    if (!folderPath) return null
    try {
      const result = await window.api.invoke<{
        success: boolean
        error?: string
        importedPaths?: string[]
      }>(IPC_CHANNELS.FOLDER_IMPORT_MOCKUP, folderPath)
      if (result?.success) {
        await refresh()
        return result.importedPaths || []
      }
      return null
    } catch {
      return null
    }
  }, [folderPath, refresh])

  return {
    files,
    loading,
    error,
    staleDocs,
    refresh,
    checkStaleness,
    setFolder,
    createFolder,
    openFile,
    openInEditor,
    generateDoc,
    importMockup,
  }
}
