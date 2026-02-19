import { execSync, spawn } from 'child_process'
import { existsSync, mkdirSync, rmSync } from 'fs'
import { join } from 'path'
import { app } from 'electron'
import type { SyncRepoStatus } from '../../../shared/types/project.types'

export interface CloneOptions {
  branch?: string
  token?: string
}

export interface CloneResult {
  success: boolean
  localPath: string
  error?: string
}

export interface FetchResult {
  success: boolean
  newCommits: boolean
  latestCommit?: string
  error?: string
}

export interface RepoInfo {
  exists: boolean
  currentBranch?: string
  latestCommit?: string
  latestCommitDate?: string
  status: SyncRepoStatus
}

/**
 * Service para gestionar clones locales de repositorios remotos.
 * Los clones se guardan en ~/.sync-tools/repos/{owner}/{repo}
 */
export class RepoSyncService {
  private basePath: string

  constructor() {
    this.basePath = join(app.getPath('home'), '.sync-tools', 'repos')
    this.ensureBasePath()
  }

  /**
   * Asegura que el directorio base existe
   */
  private ensureBasePath(): void {
    if (!existsSync(this.basePath)) {
      mkdirSync(this.basePath, { recursive: true })
    }
  }

  /**
   * Obtiene la ruta local para un repo
   */
  getLocalPath(owner: string, repo: string): string {
    return join(this.basePath, owner, repo)
  }

  /**
   * Verifica si existe un clone local
   */
  hasLocalClone(owner: string, repo: string): boolean {
    const localPath = this.getLocalPath(owner, repo)
    const gitDir = join(localPath, '.git')
    return existsSync(gitDir)
  }

  /**
   * Construye la URL del repo (con o sin token)
   */
  private buildRepoUrl(owner: string, repo: string, token?: string): string {
    if (token) {
      return `https://${token}@github.com/${owner}/${repo}.git`
    }
    return `https://github.com/${owner}/${repo}.git`
  }

  /**
   * Ejecuta un comando git y retorna el output
   */
  private exec(command: string, cwd?: string): string {
    try {
      return execSync(command, {
        cwd: cwd || this.basePath,
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
        timeout: 300000, // 5 minutos max
      }).trim()
    } catch (error: unknown) {
      const execError = error as { stderr?: string; message?: string }
      throw new Error(execError.stderr || execError.message || 'Git command failed')
    }
  }

  /**
   * Clona un repositorio remoto (full clone)
   */
  async clone(owner: string, repo: string, options: CloneOptions = {}): Promise<CloneResult> {
    const localPath = this.getLocalPath(owner, repo)
    const url = this.buildRepoUrl(owner, repo, options.token)

    // Si ya existe, retornar
    if (this.hasLocalClone(owner, repo)) {
      return {
        success: true,
        localPath,
        error: undefined,
      }
    }

    // Crear directorio padre si no existe
    const ownerDir = join(this.basePath, owner)
    if (!existsSync(ownerDir)) {
      mkdirSync(ownerDir, { recursive: true })
    }

    try {
      // Clone con branch específico si se provee
      const branchArg = options.branch ? `--branch ${options.branch}` : ''
      const command = `git clone ${branchArg} "${url}" "${localPath}"`

      await this.execAsync(command, this.basePath)

      return {
        success: true,
        localPath,
      }
    } catch (error: unknown) {
      const execError = error as { message?: string }
      return {
        success: false,
        localPath,
        error: execError.message || 'Clone failed',
      }
    }
  }

  /**
   * Ejecuta comando de forma asíncrona (para operaciones largas como clone)
   */
  private execAsync(command: string, cwd: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const [cmd, ...args] = command.split(' ')
      const child = spawn(cmd, args, {
        cwd,
        shell: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      })

      let stdout = ''
      let stderr = ''

      child.stdout?.on('data', (data) => {
        stdout += data.toString()
      })

      child.stderr?.on('data', (data) => {
        stderr += data.toString()
      })

      child.on('close', (code) => {
        if (code === 0) {
          resolve(stdout)
        } else {
          reject(new Error(stderr || `Command failed with code ${code}`))
        }
      })

      child.on('error', (error) => {
        reject(error)
      })
    })
  }

  /**
   * Hace fetch de los cambios del remote
   */
  async fetch(owner: string, repo: string, branch?: string): Promise<FetchResult> {
    const localPath = this.getLocalPath(owner, repo)

    if (!this.hasLocalClone(owner, repo)) {
      return {
        success: false,
        newCommits: false,
        error: 'Repository not cloned',
      }
    }

    try {
      // Obtener commit actual antes del fetch
      const beforeCommit = this.exec('git rev-parse HEAD', localPath)

      // Fetch del remote
      await this.execAsync(`git fetch origin ${branch || ''}`, localPath)

      // Si hay branch especificado, hacer pull
      if (branch) {
        // Checkout al branch si no estamos en él
        const currentBranch = this.exec('git branch --show-current', localPath)
        if (currentBranch !== branch) {
          this.exec(`git checkout ${branch}`, localPath)
        }
        // Pull cambios
        await this.execAsync(`git pull origin ${branch}`, localPath)
      }

      // Obtener commit después del fetch
      const afterCommit = this.exec('git rev-parse HEAD', localPath)

      return {
        success: true,
        newCommits: beforeCommit !== afterCommit,
        latestCommit: afterCommit,
      }
    } catch (error: unknown) {
      const execError = error as { message?: string }
      return {
        success: false,
        newCommits: false,
        error: execError.message || 'Fetch failed',
      }
    }
  }

  /**
   * Cambia al branch especificado
   */
  checkout(owner: string, repo: string, branch: string): boolean {
    const localPath = this.getLocalPath(owner, repo)

    if (!this.hasLocalClone(owner, repo)) {
      throw new Error('Repository not cloned')
    }

    try {
      // Primero fetch para asegurar que tenemos el branch
      this.exec(`git fetch origin ${branch}`, localPath)
      // Checkout
      this.exec(`git checkout ${branch}`, localPath)
      // Pull para estar actualizado
      this.exec(`git pull origin ${branch}`, localPath)
      return true
    } catch {
      return false
    }
  }

  /**
   * Obtiene información del repo local
   */
  getRepoInfo(owner: string, repo: string): RepoInfo {
    const localPath = this.getLocalPath(owner, repo)

    if (!this.hasLocalClone(owner, repo)) {
      return {
        exists: false,
        status: 'not_cloned',
      }
    }

    try {
      const currentBranch = this.exec('git branch --show-current', localPath)
      const latestCommit = this.exec('git rev-parse HEAD', localPath)
      const latestCommitDate = this.exec('git log -1 --format=%aI', localPath)

      return {
        exists: true,
        currentBranch,
        latestCommit,
        latestCommitDate,
        status: 'synced',
      }
    } catch {
      return {
        exists: true,
        status: 'error',
      }
    }
  }

  /**
   * Elimina el clone local de un repo
   */
  removeClone(owner: string, repo: string): boolean {
    const localPath = this.getLocalPath(owner, repo)

    if (!existsSync(localPath)) {
      return true // Ya no existe
    }

    try {
      rmSync(localPath, { recursive: true, force: true })

      // Limpiar directorio del owner si está vacío
      const ownerDir = join(this.basePath, owner)
      if (existsSync(ownerDir)) {
        const remaining = existsSync(ownerDir) ? require('fs').readdirSync(ownerDir) : []
        if (remaining.length === 0) {
          rmSync(ownerDir, { recursive: true })
        }
      }

      return true
    } catch {
      return false
    }
  }

  /**
   * Lista todos los clones locales
   */
  listClones(): Array<{ owner: string; repo: string; path: string }> {
    const clones: Array<{ owner: string; repo: string; path: string }> = []

    if (!existsSync(this.basePath)) {
      return clones
    }

    try {
      const owners = require('fs').readdirSync(this.basePath)
      for (const owner of owners) {
        const ownerPath = join(this.basePath, owner)
        const stat = require('fs').statSync(ownerPath)
        if (!stat.isDirectory()) continue

        const repos = require('fs').readdirSync(ownerPath)
        for (const repo of repos) {
          const repoPath = join(ownerPath, repo)
          const gitDir = join(repoPath, '.git')
          if (existsSync(gitDir)) {
            clones.push({ owner, repo, path: repoPath })
          }
        }
      }
    } catch {
      // Ignore errors
    }

    return clones
  }

  /**
   * Obtiene el path base donde se guardan los clones
   */
  getBasePath(): string {
    return this.basePath
  }

  /**
   * Limpia clones huérfanos que no están en la lista de repos activos
   * @param activeRepos Lista de repos que deben mantenerse
   * @returns Lista de clones eliminados
   */
  cleanupOrphanedClones(
    activeRepos: Array<{ owner: string; repo: string }>
  ): Array<{ owner: string; repo: string; path: string }> {
    const allClones = this.listClones()
    const removedClones: Array<{ owner: string; repo: string; path: string }> = []

    // Crear un Set para búsqueda rápida
    const activeSet = new Set(activeRepos.map((r) => `${r.owner}/${r.repo}`))

    for (const clone of allClones) {
      const key = `${clone.owner}/${clone.repo}`
      if (!activeSet.has(key)) {
        // Este clone no está en la lista de repos activos
        const removed = this.removeClone(clone.owner, clone.repo)
        if (removed) {
          removedClones.push(clone)
        }
      }
    }

    return removedClones
  }

  /**
   * Calcula el tamaño en bytes de un directorio
   */
  private getDirSize(dirPath: string): number {
    if (!existsSync(dirPath)) {
      return 0
    }

    try {
      // Usar du -sk para obtener tamaño en KB
      const output = execSync(`du -sk "${dirPath}"`, {
        encoding: 'utf-8',
        timeout: 30000,
      }).trim()

      const sizeKB = parseInt(output.split('\t')[0], 10)
      return sizeKB * 1024 // Convertir a bytes
    } catch {
      return 0
    }
  }

  /**
   * Obtiene el tamaño de un clone específico
   */
  getCloneSize(owner: string, repo: string): number {
    const localPath = this.getLocalPath(owner, repo)
    return this.getDirSize(localPath)
  }

  /**
   * Obtiene el tamaño total de todos los clones
   */
  getTotalClonesSize(): {
    totalBytes: number
    clones: Array<{ owner: string; repo: string; bytes: number }>
  } {
    const clones = this.listClones()
    const cloneSizes: Array<{ owner: string; repo: string; bytes: number }> = []
    let totalBytes = 0

    for (const clone of clones) {
      const bytes = this.getDirSize(clone.path)
      cloneSizes.push({ owner: clone.owner, repo: clone.repo, bytes })
      totalBytes += bytes
    }

    return { totalBytes, clones: cloneSizes }
  }
}

// Singleton instance
let instance: RepoSyncService | null = null

export function getRepoSyncService(): RepoSyncService {
  if (!instance) {
    instance = new RepoSyncService()
  }
  return instance
}
