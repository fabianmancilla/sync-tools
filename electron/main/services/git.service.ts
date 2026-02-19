import { execSync } from 'child_process'
import { existsSync, readdirSync, statSync } from 'fs'
import { join, basename } from 'path'
import type { GitFileNode, GitStatusResult } from '../../../shared/types/ipc.types'

interface GitLogEntry {
  commit: string
  date: string
  message: string
  author: string
}

interface GitBranch {
  name: string
  current: boolean
  lastCommit: string
  lastCommitDate: string
}

export class GitService {
  private repoPath: string

  constructor(repoPath: string) {
    this.repoPath = repoPath

    if (!existsSync(repoPath)) {
      throw new Error(`Repository path does not exist: ${repoPath}`)
    }

    // Verify it's a git repo
    const gitDir = join(repoPath, '.git')
    if (!existsSync(gitDir)) {
      throw new Error(`Not a git repository: ${repoPath}`)
    }
  }

  /**
   * Execute a git command and return output
   */
  private exec(command: string): string {
    try {
      return execSync(command, {
        cwd: this.repoPath,
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
      }).trim()
    } catch (error: unknown) {
      const execError = error as { stdout?: string; message?: string }
      if (execError.stdout) return execError.stdout.trim()
      throw new Error(`Git command failed: ${execError.message || 'Unknown error'}`)
    }
  }

  /**
   * Get repository status
   */
  getStatus(): GitStatusResult {
    const branch = this.exec('git branch --show-current') || 'HEAD'

    // Get ahead/behind counts
    let ahead = 0
    let behind = 0
    try {
      const status = this.exec('git rev-list --left-right --count @{u}...HEAD')
      const [behindStr, aheadStr] = status.split('\t')
      behind = parseInt(behindStr) || 0
      ahead = parseInt(aheadStr) || 0
    } catch {
      // No upstream branch, ignore
    }

    // Get modified files
    const statusOutput = this.exec('git status --porcelain')
    const modified: string[] = []
    const staged: string[] = []
    const untracked: string[] = []

    for (const line of statusOutput.split('\n').filter((l) => l)) {
      const indexStatus = line[0]
      const workingStatus = line[1]
      const file = line.substring(3)

      if (indexStatus === '?' && workingStatus === '?') {
        untracked.push(file)
      } else {
        if (indexStatus !== ' ' && indexStatus !== '?') {
          staged.push(file)
        }
        if (workingStatus !== ' ' && workingStatus !== '?') {
          modified.push(file)
        }
      }
    }

    return {
      branch,
      ahead,
      behind,
      modified,
      staged,
      untracked,
    }
  }

  /**
   * Get recent commit log
   */
  getLog(limit = 50): GitLogEntry[] {
    const format = '%H|%aI|%s|%an'
    const output = this.exec(`git log -${limit} --pretty=format:"${format}"`)

    if (!output) return []

    return output.split('\n').map((line) => {
      const [commit, date, message, author] = line.split('|')
      return { commit, date, message, author }
    })
  }

  /**
   * Get all branches
   */
  getBranches(): GitBranch[] {
    const output = this.exec(
      'git branch -a --format="%(refname:short)|%(objectname:short)|%(committerdate:iso)"'
    )

    if (!output) return []

    const currentBranch = this.exec('git branch --show-current')

    return output
      .split('\n')
      .filter((l) => l)
      .map((line) => {
        const [name, lastCommit, lastCommitDate] = line.split('|')
        return {
          name,
          current: name === currentBranch,
          lastCommit,
          lastCommitDate,
        }
      })
  }

  /**
   * Get file tree for the repository
   */
  getFileTree(maxDepth = 3): GitFileNode {
    const root: GitFileNode = {
      name: basename(this.repoPath),
      path: '',
      type: 'directory',
      children: [],
    }

    this.buildFileTree(this.repoPath, root, 0, maxDepth)

    return root
  }

  /**
   * Recursively build file tree
   */
  private buildFileTree(
    currentPath: string,
    node: GitFileNode,
    depth: number,
    maxDepth: number
  ): void {
    if (depth >= maxDepth) return

    try {
      const entries = readdirSync(currentPath)

      for (const entry of entries) {
        // Skip hidden files and common non-relevant directories
        if (entry.startsWith('.') || entry === 'node_modules' || entry === '__pycache__') {
          continue
        }

        const fullPath = join(currentPath, entry)
        const relativePath = fullPath.replace(this.repoPath + '/', '')
        const stat = statSync(fullPath)

        const child: GitFileNode = {
          name: entry,
          path: relativePath,
          type: stat.isDirectory() ? 'directory' : 'file',
        }

        if (stat.isDirectory()) {
          child.children = []
          this.buildFileTree(fullPath, child, depth + 1, maxDepth)
        }

        node.children!.push(child)
      }

      // Sort: directories first, then files, alphabetically
      node.children!.sort((a, b) => {
        if (a.type === b.type) return a.name.localeCompare(b.name)
        return a.type === 'directory' ? -1 : 1
      })
    } catch {
      // Permission denied or other error, skip
    }
  }

  /**
   * Get diff for a specific commit (stat only)
   */
  getCommitDiff(commitHash: string): string {
    return this.exec(`git show ${commitHash} --stat`)
  }

  /**
   * Get detailed commit information for AI analysis
   */
  getCommitDetails(commitHash: string): {
    hash: string
    shortHash: string
    message: string
    author: string
    date: string
    filesChanged: string[]
    stats: { additions: number; deletions: number }
  } {
    const format = '%H|%h|%s|%an|%aI'
    const info = this.exec(`git show ${commitHash} --pretty=format:"${format}" --stat`)
    const lines = info.split('\n')
    const [hash, shortHash, message, author, date] = lines[0].split('|')

    // Parse stats from last line (e.g., "3 files changed, 45 insertions(+), 12 deletions(-)")
    const statsLine = lines[lines.length - 1]
    const addMatch = statsLine.match(/(\d+) insertion/)
    const delMatch = statsLine.match(/(\d+) deletion/)

    // Files are between first line and stats line
    const filesChanged = lines
      .slice(1, -1)
      .map((l) => l.trim())
      .filter((l) => l && l.includes('|'))
      .map((l) => l.split('|')[0].trim())

    return {
      hash,
      shortHash,
      message,
      author,
      date,
      filesChanged,
      stats: {
        additions: addMatch ? parseInt(addMatch[1]) : 0,
        deletions: delMatch ? parseInt(delMatch[1]) : 0,
      },
    }
  }

  /**
   * Get full diff content for a commit (code changes)
   */
  getFullCommitDiff(commitHash: string, maxLines = 500): string {
    try {
      const diff = this.exec(`git show ${commitHash} --pretty=format:"%s" --unified=3`)
      const lines = diff.split('\n')
      if (lines.length > maxLines) {
        return (
          lines.slice(0, maxLines).join('\n') +
          `\n\n... (truncated, ${lines.length - maxLines} more lines)`
        )
      }
      return diff
    } catch {
      return ''
    }
  }

  /**
   * Get commits between two references
   */
  getCommitRange(
    fromCommit: string,
    toCommit = 'HEAD',
    limit = 100
  ): {
    hash: string
    shortHash: string
    message: string
    author: string
    date: string
  }[] {
    const format = '%H|%h|%s|%an|%aI'
    const output = this.exec(
      `git log ${fromCommit}..${toCommit} -${limit} --pretty=format:"${format}"`
    )

    if (!output) return []

    return output
      .split('\n')
      .filter((l) => l)
      .map((line) => {
        const [hash, shortHash, message, author, date] = line.split('|')
        return { hash, shortHash, message, author, date }
      })
  }

  /**
   * Get commits related to specific files/patterns
   */
  getCommitsForFiles(
    patterns: string[],
    limit = 50
  ): {
    hash: string
    shortHash: string
    message: string
    author: string
    date: string
  }[] {
    if (patterns.length === 0) return []

    const format = '%H|%h|%s|%an|%aI'
    const pathArgs = patterns.map((p) => `-- "${p}"`).join(' ')
    const output = this.exec(`git log -${limit} --pretty=format:"${format}" ${pathArgs}`)

    if (!output) return []

    return output
      .split('\n')
      .filter((l) => l)
      .map((line) => {
        const [hash, shortHash, message, author, date] = line.split('|')
        return { hash, shortHash, message, author, date }
      })
  }

  /**
   * Get files changed in a range of commits
   */
  getChangedFiles(fromCommit: string, toCommit = 'HEAD'): string[] {
    const output = this.exec(`git diff --name-only ${fromCommit}..${toCommit}`)
    return output.split('\n').filter((f) => f)
  }

  /**
   * Check if working directory is clean
   */
  isClean(): boolean {
    const status = this.getStatus()
    return (
      status.modified.length === 0 && status.staged.length === 0 && status.untracked.length === 0
    )
  }

  /**
   * Get the current HEAD commit hash
   */
  getCurrentCommit(): string {
    return this.exec('git rev-parse HEAD')
  }

  /**
   * Check if a commit exists in the repository
   */
  commitExists(commitHash: string): boolean {
    try {
      this.exec(`git cat-file -t ${commitHash}`)
      return true
    } catch {
      return false
    }
  }

  /**
   * Get remote origin info (owner/repo from GitHub URL)
   */
  getRemoteInfo(): { owner: string | null; repo: string | null; url: string | null } {
    try {
      const url = this.exec('git remote get-url origin')
      if (!url) return { owner: null, repo: null, url: null }

      // Parse GitHub URLs
      // HTTPS: https://github.com/owner/repo.git
      // SSH: git@github.com:owner/repo.git
      let match = url.match(/github\.com[/:]([^/]+)\/([^/.]+)(?:\.git)?$/)

      if (match) {
        return {
          owner: match[1],
          repo: match[2],
          url,
        }
      }

      // Other git hosts - try generic pattern
      match = url.match(/[/:]([^/]+)\/([^/.]+)(?:\.git)?$/)
      if (match) {
        return {
          owner: match[1],
          repo: match[2],
          url,
        }
      }

      return { owner: null, repo: null, url }
    } catch {
      return { owner: null, repo: null, url: null }
    }
  }
}

// Factory function for creating GitService from project ID
import { ProjectService } from './project.service'

export function createGitServiceForProject(projectId: string): GitService | null {
  const project = ProjectService.get(projectId)
  if (!project) {
    throw new Error(`Project not found: ${projectId}`)
  }

  // Projects without repo return null
  if (!project.repoPath) {
    return null
  }

  return new GitService(project.repoPath)
}
