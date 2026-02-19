import { ProjectService } from './project.service'
import { FeatureService } from './feature.service'
import { GitHubService } from './github.service'
import { GitHubMappingService } from './github-mapping.service'
import { MondayService } from './monday.service'
import { MondayBidirectionalSyncService } from './sync/monday-bidirectional.service'
import type { LocalFeature } from '../../../shared/types/feature.types'
import type {
  GitHubIssue,
  GitHubPullRequest,
  PRProgressMetrics,
} from '../../../shared/types/github.types'
import type { MondayItem } from '../../../shared/types/monday.types'
import type {
  SyncHubState,
  SyncHubStats,
  UnifiedSyncItem,
  SyncLocalData,
  SyncMondayData,
  SyncGitHubData,
  SyncStatusDetails,
  SyncPlatform,
  SyncDirection,
  SyncActionResult,
  LinkActionRequest,
  CreateActionRequest,
  SyncEvent,
} from '../../../shared/types/sync-hub.types'

export class SyncHubService {
  /**
   * Get the complete unified state for a project
   */
  static async getState(projectId: string): Promise<SyncHubState> {
    const project = ProjectService.get(projectId)
    if (!project) {
      throw new Error(`Proyecto no encontrado: ${projectId}`)
    }

    // Load data from all sources
    const features = FeatureService.list(projectId)
    const githubMappings = GitHubMappingService.list(projectId)

    // Load GitHub data if configured
    let githubIssues: GitHubIssue[] = []
    let githubPRs: GitHubPullRequest[] = []

    if (project.githubOwner && project.githubRepo) {
      try {
        const githubService = new GitHubService(project.githubToken || undefined)
        ;[githubIssues, githubPRs] = await Promise.all([
          githubService.getIssues(project.githubOwner, project.githubRepo, {
            state: 'all',
            per_page: 100,
          }),
          githubService.getPullRequests(project.githubOwner, project.githubRepo, {
            state: 'all',
            per_page: 100,
          }),
        ])

        // Cache the items
        this.cacheGitHubItems(projectId, githubIssues, githubPRs)
      } catch (error) {
        console.error('Error loading GitHub data:', error)
        // Fall back to cached data
        const cachedIssues = GitHubMappingService.getCachedItems(projectId, 'issue')
        const cachedPRs = GitHubMappingService.getCachedItems(projectId, 'pr')

        githubIssues = cachedIssues.map((c) => ({
          id: parseInt(c.id.split('-')[2] || '0'),
          number: c.number,
          title: c.title,
          body: c.body,
          state: c.state as 'open' | 'closed',
          labels: c.labels.map((l) => ({ id: 0, name: l, color: '000000' })),
          assignees: [],
          milestone: null,
          user: { login: '', avatar_url: '', html_url: '' },
          html_url: c.htmlUrl,
          created_at: c.cachedAt,
          updated_at: c.cachedAt,
          closed_at: null,
        }))

        githubPRs = cachedPRs.map((c) => ({
          id: parseInt(c.id.split('-')[2] || '0'),
          number: c.number,
          title: c.title,
          body: c.body,
          state: c.state as 'open' | 'closed',
          labels: c.labels.map((l) => ({ id: 0, name: l, color: '000000' })),
          assignees: [],
          user: { login: '', avatar_url: '', html_url: '' },
          html_url: c.htmlUrl,
          head: { ref: '', sha: '' },
          base: { ref: '' },
          merged: c.state === 'closed',
          merged_at: null,
          draft: false,
          created_at: c.cachedAt,
          updated_at: c.cachedAt,
          closed_at: null,
        }))
      }
    }

    // Load Monday data if configured
    let mondayItems: MondayItem[] = []
    const mondayService = new MondayService(project.mondayToken || undefined)
    if (project.mondayBoardId && mondayService.hasToken()) {
      try {
        mondayItems = await mondayService.getBoardItems(project.mondayBoardId)
      } catch (error) {
        console.error('Error loading Monday data:', error)
      }
    }

    // Build unified items
    const items = this.buildUnifiedItems(
      features,
      githubMappings.reduce(
        (acc, m) => {
          acc[m.featureId] = m.githubIssueNumber
          return acc
        },
        {} as Record<string, number | null>
      ),
      githubIssues,
      githubPRs,
      mondayItems
    )

    // Calculate stats
    const stats = this.calculateStats(items)

    return {
      projectId,
      items,
      suggestions: [],
      stats,
      loading: {
        local: false,
        monday: false,
        github: false,
        suggestions: false,
      },
      pipelineStatus: 'idle',
      lastRefreshed: new Date().toISOString(),
    }
  }

  /**
   * Build unified items from all sources
   */
  private static buildUnifiedItems(
    features: LocalFeature[],
    githubMappings: Record<string, number | null>,
    githubIssues: GitHubIssue[],
    githubPRs: GitHubPullRequest[],
    mondayItems: MondayItem[]
  ): UnifiedSyncItem[] {
    const issuesByNumber = new Map(githubIssues.map((i) => [i.number, i]))
    const mondayItemsById = new Map(mondayItems.map((i) => [i.id, i]))

    return features.map((feature) => {
      // Local data
      const local: SyncLocalData = {
        exists: true,
        status: feature.status,
        progress: feature.progress,
        description: feature.description,
        keywords: feature.keywords,
        classifiers: feature.classifiers,
        commitsCount: feature.commits.length,
        updatedAt: feature.updatedAt,
      }

      // Monday data
      const monday: SyncMondayData = {
        linked: !!feature.mondayItemId,
        itemId: feature.mondayItemId,
        itemName: feature.mondayItemName,
      }

      if (feature.mondayItemId) {
        const mondayItem = mondayItemsById.get(feature.mondayItemId)
        if (mondayItem) {
          monday.status = mondayItem.column_values.find((c) => c.id === 'status')?.text || undefined
        }
      }

      // GitHub data
      const github: SyncGitHubData = {
        linked: false,
      }

      const issueNumber = githubMappings[feature.id]
      if (issueNumber) {
        const issue = issuesByNumber.get(issueNumber)
        github.linked = true
        github.issueNumber = issueNumber
        if (issue) {
          github.issueTitle = issue.title
          github.issueState = issue.state
          github.issueUrl = issue.html_url
          github.labels = issue.labels.map((l) => l.name)
        }
      }

      // PR progress
      const prProgress = this.calculatePRProgress(feature, githubPRs)

      // Sync status
      const syncStatus = this.determineSyncStatus(local, monday, github)

      return {
        featureId: feature.id,
        featureName: feature.name,
        local,
        monday,
        github,
        prProgress,
        syncStatus,
        hasConflicts: syncStatus.status === 'conflict',
      }
    })
  }

  /**
   * Calculate PR progress for a feature
   */
  private static calculatePRProgress(
    feature: LocalFeature,
    prs: GitHubPullRequest[]
  ): PRProgressMetrics {
    // Find related PRs by:
    // 1. Branch name contains feature name or keywords
    // 2. PR title contains feature name or keywords
    const featureTerms = [
      feature.name.toLowerCase(),
      ...feature.keywords.map((k) => k.toLowerCase()),
    ]

    const relatedPRs = prs.filter((pr) => {
      const branchName = pr.head.ref.toLowerCase()
      const title = pr.title.toLowerCase()

      return featureTerms.some((term) => branchName.includes(term) || title.includes(term))
    })

    const openPRs = relatedPRs.filter((pr) => pr.state === 'open' && !pr.draft).length
    const mergedPRs = relatedPRs.filter((pr) => pr.merged).length

    return {
      openPRs,
      mergedPRs,
      totalPRs: relatedPRs.length,
      relatedPRs: relatedPRs.slice(0, 5).map((pr) => ({
        number: pr.number,
        title: pr.title,
        state: pr.state,
        merged: pr.merged,
        htmlUrl: pr.html_url,
      })),
    }
  }

  /**
   * Determine sync status for a feature
   */
  private static determineSyncStatus(
    local: SyncLocalData,
    monday: SyncMondayData,
    github: SyncGitHubData
  ): SyncStatusDetails {
    // If not linked to any platform
    if (!monday.linked && !github.linked) {
      return { status: 'unlinked' }
    }

    // Check for conflicts between platforms
    const conflicts: Array<{
      field: string
      localValue: string | number | null
      mondayValue?: string | number | null
      githubValue?: string | number | null
      detectedAt: string
    }> = []

    // Status conflict: local vs GitHub issue state
    if (github.linked && github.issueState) {
      const localCompleted = local.status === 'completed'
      const githubClosed = github.issueState === 'closed'

      if (localCompleted !== githubClosed) {
        conflicts.push({
          field: 'status',
          localValue: local.status || null,
          githubValue: github.issueState,
          detectedAt: new Date().toISOString(),
        })
      }
    }

    if (conflicts.length > 0) {
      return {
        status: 'conflict',
        conflictDetails: conflicts,
      }
    }

    // If linked and no conflicts, consider it synced
    // In a real implementation, we'd compare timestamps and field values
    return {
      status: 'synced',
      lastSyncedAt: monday.lastSynced || github.lastSynced,
    }
  }

  /**
   * Calculate stats from unified items
   */
  private static calculateStats(items: UnifiedSyncItem[]): SyncHubStats {
    return {
      totalFeatures: items.length,
      linkedToMonday: items.filter((i) => i.monday.linked).length,
      linkedToGitHub: items.filter((i) => i.github.linked).length,
      fullyLinked: items.filter((i) => i.monday.linked && i.github.linked).length,
      synced: items.filter((i) => i.syncStatus.status === 'synced').length,
      pending: items.filter((i) => i.syncStatus.status === 'pending').length,
      conflicts: items.filter((i) => i.hasConflicts).length,
      errors: items.filter((i) => i.syncStatus.status === 'error').length,
    }
  }

  /**
   * Cache GitHub items for offline use
   */
  private static cacheGitHubItems(
    projectId: string,
    issues: GitHubIssue[],
    prs: GitHubPullRequest[]
  ): void {
    const items = [
      ...issues.map((i) => ({
        type: 'issue' as const,
        number: i.number,
        title: i.title,
        state: i.state,
        labels: i.labels.map((l) => l.name),
        body: i.body,
        htmlUrl: i.html_url,
      })),
      ...prs.map((pr) => ({
        type: 'pr' as const,
        number: pr.number,
        title: pr.title,
        state: pr.merged ? 'merged' : pr.state,
        labels: pr.labels.map((l) => l.name),
        body: pr.body,
        htmlUrl: pr.html_url,
      })),
    ]

    GitHubMappingService.cacheItems(projectId, items)
  }

  // ============================================
  // Link/Unlink Operations
  // ============================================

  /**
   * Link a feature to a GitHub issue
   */
  static async link(request: LinkActionRequest): Promise<SyncActionResult> {
    const { projectId, featureId, platform, targetId } = request

    try {
      if (platform === 'github') {
        const issueNumber = typeof targetId === 'number' ? targetId : parseInt(targetId as string)
        GitHubMappingService.save(projectId, featureId, issueNumber, true)

        // Log the event
        const feature = FeatureService.get(projectId, featureId)
        GitHubMappingService.logEvent(projectId, 'github', 'link', {
          featureId,
          featureName: feature?.name,
          details: { issueNumber },
        })

        return {
          success: true,
          featureId,
          platform: 'github',
          action: 'link',
        }
      }

      if (platform === 'monday') {
        // Link to Monday item
        FeatureService.linkToMonday(projectId, featureId, targetId as string)

        const feature = FeatureService.get(projectId, featureId)
        GitHubMappingService.logEvent(projectId, 'monday', 'link', {
          featureId,
          featureName: feature?.name,
          details: { itemId: targetId },
        })

        return {
          success: true,
          featureId,
          platform: 'monday',
          action: 'link',
        }
      }

      throw new Error(`Plataforma no soportada: ${platform}`)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido'

      GitHubMappingService.logEvent(projectId, platform, 'link', {
        featureId,
        status: 'failed',
        errorMessage,
      })

      return {
        success: false,
        featureId,
        platform,
        action: 'link',
        error: errorMessage,
      }
    }
  }

  /**
   * Unlink a feature from a platform
   */
  static async unlink(
    projectId: string,
    featureId: string,
    platform: SyncPlatform
  ): Promise<SyncActionResult> {
    try {
      if (platform === 'github') {
        GitHubMappingService.delete(projectId, featureId)

        GitHubMappingService.logEvent(projectId, 'github', 'unlink', {
          featureId,
        })

        return {
          success: true,
          featureId,
          platform: 'github',
          action: 'unlink',
        }
      }

      if (platform === 'monday') {
        FeatureService.unlinkFromMonday(projectId, featureId)

        GitHubMappingService.logEvent(projectId, 'monday', 'unlink', {
          featureId,
        })

        return {
          success: true,
          featureId,
          platform: 'monday',
          action: 'unlink',
        }
      }

      throw new Error(`Plataforma no soportada: ${platform}`)
    } catch (error) {
      return {
        success: false,
        featureId,
        platform,
        action: 'unlink',
        error: error instanceof Error ? error.message : 'Error desconocido',
      }
    }
  }

  // ============================================
  // Create Operations
  // ============================================

  /**
   * Create a GitHub issue from a feature
   */
  static async createItem(request: CreateActionRequest): Promise<SyncActionResult> {
    const { projectId, featureId, platform, title, description } = request

    const project = ProjectService.get(projectId)
    if (!project) {
      return {
        success: false,
        featureId,
        platform,
        action: 'create',
        error: 'Proyecto no encontrado',
      }
    }

    const feature = FeatureService.get(projectId, featureId)
    if (!feature) {
      return {
        success: false,
        featureId,
        platform,
        action: 'create',
        error: 'Feature no encontrada',
      }
    }

    try {
      if (platform === 'github') {
        if (!project.githubOwner || !project.githubRepo) {
          throw new Error('GitHub no está configurado para este proyecto')
        }

        const githubService = new GitHubService(project.githubToken || undefined)
        const issue = await githubService.createIssue(project.githubOwner, project.githubRepo, {
          title: title || feature.name,
          body:
            description ||
            feature.description ||
            `Feature: ${feature.name}\n\nKeywords: ${feature.keywords.join(', ')}`,
          labels: request.labels,
        })

        // Link the feature to the new issue
        GitHubMappingService.save(projectId, featureId, issue.number, true)

        GitHubMappingService.logEvent(projectId, 'github', 'create', {
          featureId,
          featureName: feature.name,
          details: { issueNumber: issue.number, issueUrl: issue.html_url },
        })

        return {
          success: true,
          featureId,
          platform: 'github',
          action: 'create',
          details: { issueNumber: issue.number, issueUrl: issue.html_url },
        }
      }

      if (platform === 'monday') {
        if (!project.mondayBoardId) {
          throw new Error('Monday no está configurado para este proyecto')
        }

        const mondayServiceForCreate = new MondayService(project.mondayToken || undefined)
        const itemName = title || feature.name
        const item = await mondayServiceForCreate.createItem(project.mondayBoardId, itemName)

        // Link the feature to the new item
        FeatureService.linkToMonday(projectId, featureId, item.id, itemName)

        GitHubMappingService.logEvent(projectId, 'monday', 'create', {
          featureId,
          featureName: feature.name,
          details: { itemId: item.id },
        })

        return {
          success: true,
          featureId,
          platform: 'monday',
          action: 'create',
          details: { itemId: item.id },
        }
      }

      throw new Error(`Plataforma no soportada: ${platform}`)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido'

      GitHubMappingService.logEvent(projectId, platform, 'create', {
        featureId,
        featureName: feature.name,
        status: 'failed',
        errorMessage,
      })

      return {
        success: false,
        featureId,
        platform,
        action: 'create',
        error: errorMessage,
      }
    }
  }

  // ============================================
  // Sync Operations
  // ============================================

  /**
   * Sync a single item
   */
  static async syncItem(
    projectId: string,
    featureId: string,
    direction: SyncDirection,
    platforms: SyncPlatform[]
  ): Promise<SyncActionResult[]> {
    const results: SyncActionResult[] = []

    const project = ProjectService.get(projectId)
    const feature = FeatureService.get(projectId, featureId)

    if (!project || !feature) {
      return [
        {
          success: false,
          featureId,
          platform: platforms[0] || 'github',
          action: 'sync',
          error: 'Proyecto o feature no encontrado',
        },
      ]
    }

    for (const platform of platforms) {
      try {
        if (platform === 'github' && direction === 'push') {
          // Push local state to GitHub
          const mapping = GitHubMappingService.get(projectId, featureId)
          if (mapping?.githubIssueNumber && project.githubOwner && project.githubRepo) {
            const githubServiceForSync = new GitHubService(project.githubToken || undefined)
            await githubServiceForSync.updateIssue(
              project.githubOwner,
              project.githubRepo,
              mapping.githubIssueNumber,
              {
                state: feature.status === 'completed' ? 'closed' : 'open',
                state_reason: feature.status === 'completed' ? 'completed' : undefined,
              }
            )

            GitHubMappingService.updateLastSynced(projectId, featureId)

            GitHubMappingService.logEvent(projectId, 'github', 'sync', {
              featureId,
              featureName: feature.name,
              details: { direction: 'push', issueNumber: mapping.githubIssueNumber },
            })

            results.push({
              success: true,
              featureId,
              platform: 'github',
              action: 'sync',
            })
          }
        }

        // Monday sync logic
        if (platform === 'monday' && feature.mondayItemId) {
          if (direction === 'push') {
            const syncResult = await MondayBidirectionalSyncService.pushToMonday(
              projectId,
              featureId
            )

            GitHubMappingService.logEvent(projectId, 'monday', 'sync', {
              featureId,
              featureName: feature.name,
              details: {
                direction: 'push',
                itemId: feature.mondayItemId,
                fieldsUpdated: syncResult.fieldsUpdated,
                conflicts: syncResult.conflicts.length,
              },
            })

            results.push({
              success: syncResult.success,
              featureId,
              platform: 'monday',
              action: 'sync',
              error: syncResult.error,
              details: {
                fieldsUpdated: syncResult.fieldsUpdated,
                conflictsDetected: syncResult.conflicts.length,
              },
            })
          } else if (direction === 'pull') {
            const syncResult = await MondayBidirectionalSyncService.pullFromMonday(
              projectId,
              featureId
            )

            GitHubMappingService.logEvent(projectId, 'monday', 'sync', {
              featureId,
              featureName: feature.name,
              details: {
                direction: 'pull',
                itemId: feature.mondayItemId,
                fieldsUpdated: syncResult.fieldsUpdated,
                conflicts: syncResult.conflicts.length,
              },
            })

            results.push({
              success: syncResult.success,
              featureId,
              platform: 'monday',
              action: 'sync',
              error: syncResult.error,
              details: {
                fieldsUpdated: syncResult.fieldsUpdated,
                conflictsDetected: syncResult.conflicts.length,
              },
            })
          }
        }
      } catch (error) {
        results.push({
          success: false,
          featureId,
          platform,
          action: 'sync',
          error: error instanceof Error ? error.message : 'Error desconocido',
        })
      }
    }

    return results
  }

  // ============================================
  // Events
  // ============================================

  /**
   * Get sync events for a project
   */
  static getEvents(projectId: string, limit?: number): SyncEvent[] {
    return GitHubMappingService.getEvents(projectId, { limit })
  }
}
