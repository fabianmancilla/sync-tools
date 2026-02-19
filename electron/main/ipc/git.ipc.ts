import type { IpcMain } from 'electron'
import { IPC_CHANNELS } from '../../../shared/constants/ipc-channels'
import { GitService, createGitServiceForProject } from '../services/git.service'
import type { GitFileNode, GitStatusResult } from '../../../shared/types/ipc.types'
import { safeHandle } from './ipc-wrapper'

function getGitService(projectIdOrPath: string): GitService {
  // Check if it's a project ID or a direct path
  if (projectIdOrPath.startsWith('proj-') || !projectIdOrPath.startsWith('/')) {
    const service = createGitServiceForProject(projectIdOrPath)
    if (!service) {
      throw new Error(`Could not create GitService for project: ${projectIdOrPath}`)
    }
    return service
  }
  return new GitService(projectIdOrPath)
}

export function registerGitHandlers(ipcMain: IpcMain) {
  // Get file tree for a project
  safeHandle(
    ipcMain,
    IPC_CHANNELS.GIT_FILE_TREE,
    async (_event, projectIdOrPath: string, maxDepth = 4): Promise<GitFileNode> => {
      return getGitService(projectIdOrPath).getFileTree(maxDepth)
    }
  )

  // Get git status
  safeHandle(
    ipcMain,
    IPC_CHANNELS.GIT_STATUS,
    async (_event, projectIdOrPath: string): Promise<GitStatusResult> => {
      return getGitService(projectIdOrPath).getStatus()
    }
  )

  // Get git log
  safeHandle(ipcMain, IPC_CHANNELS.GIT_LOG, async (_event, projectIdOrPath: string, limit = 50) => {
    return getGitService(projectIdOrPath).getLog(limit)
  })

  // Get branches
  safeHandle(ipcMain, IPC_CHANNELS.GIT_BRANCHES, async (_event, projectIdOrPath: string) => {
    return getGitService(projectIdOrPath).getBranches()
  })

  // Get remote origin info (owner/repo)
  safeHandle(ipcMain, IPC_CHANNELS.GIT_REMOTE_INFO, async (_event, projectIdOrPath: string) => {
    return getGitService(projectIdOrPath).getRemoteInfo()
  })
}
