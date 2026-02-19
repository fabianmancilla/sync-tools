import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { getRepoSyncService } from '../services/repo-sync.service'
import type { CloneResult, FetchResult, RepoInfo } from '../services/repo-sync.service'
import { safeHandle } from './ipc-wrapper'

export function registerRepoSyncHandlers(ipcMain: IpcMain) {
  const service = getRepoSyncService()

  // Clonar un repositorio
  safeHandle(
    ipcMain,
    IPC_CHANNELS.REPO_SYNC_CLONE,
    async (
      _event,
      owner: string,
      repo: string,
      options?: { branch?: string; token?: string }
    ): Promise<CloneResult> => {
      return service.clone(owner, repo, options || {})
    }
  )

  // Fetch cambios de un repositorio
  safeHandle(
    ipcMain,
    IPC_CHANNELS.REPO_SYNC_FETCH,
    async (_event, owner: string, repo: string, branch?: string): Promise<FetchResult> => {
      return service.fetch(owner, repo, branch)
    }
  )

  // Obtener estado de un repositorio
  safeHandle(
    ipcMain,
    IPC_CHANNELS.REPO_SYNC_STATUS,
    async (_event, owner: string, repo: string): Promise<RepoInfo> => {
      return service.getRepoInfo(owner, repo)
    }
  )

  // Obtener ruta local de un repositorio
  safeHandle(
    ipcMain,
    IPC_CHANNELS.REPO_SYNC_GET_PATH,
    async (_event, owner: string, repo: string): Promise<string> => {
      return service.getLocalPath(owner, repo)
    }
  )

  // Eliminar clone local
  safeHandle(
    ipcMain,
    IPC_CHANNELS.REPO_SYNC_REMOVE,
    async (_event, owner: string, repo: string): Promise<boolean> => {
      return service.removeClone(owner, repo)
    }
  )

  // Obtener información detallada del repo
  safeHandle(
    ipcMain,
    IPC_CHANNELS.REPO_SYNC_GET_INFO,
    async (_event, owner: string, repo: string): Promise<RepoInfo & { basePath: string }> => {
      const info = service.getRepoInfo(owner, repo)
      return {
        ...info,
        basePath: service.getBasePath(),
      }
    }
  )

  // Listar todos los clones locales
  safeHandle(
    ipcMain,
    IPC_CHANNELS.REPO_SYNC_LIST_CLONES,
    async (): Promise<Array<{ owner: string; repo: string; path: string }>> => {
      return service.listClones()
    }
  )

  // Limpiar clones huérfanos
  safeHandle(
    ipcMain,
    IPC_CHANNELS.REPO_SYNC_CLEANUP,
    async (
      _event,
      activeRepos: Array<{ owner: string; repo: string }>
    ): Promise<Array<{ owner: string; repo: string; path: string }>> => {
      return service.cleanupOrphanedClones(activeRepos)
    }
  )

  // Obtener tamaño de un clone específico
  safeHandle(
    ipcMain,
    IPC_CHANNELS.REPO_SYNC_GET_SIZE,
    async (_event, owner: string, repo: string): Promise<number> => {
      return service.getCloneSize(owner, repo)
    }
  )

  // Obtener tamaño total de todos los clones
  safeHandle(
    ipcMain,
    IPC_CHANNELS.REPO_SYNC_GET_TOTAL_SIZE,
    async (): Promise<{
      totalBytes: number
      clones: Array<{ owner: string; repo: string; bytes: number }>
    }> => {
      return service.getTotalClonesSize()
    }
  )
}
