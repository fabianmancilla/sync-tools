import { ActivityService } from './activity.service'
import { CHANGELOG_SECTIONS } from '../../../shared/constants/changelog.constants'
import type { ActivityEvent } from '../../../shared/types/activity.types'
import type {
  ChangelogParams,
  ChangelogResult,
  ChangelogSummary,
} from '../../../shared/types/changelog.types'

interface ChangelogItem {
  featureName: string
  detail?: string
  createdAt: string
}

const dateFormatter = new Intl.DateTimeFormat('es', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat('es', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso))
}

function formatDateTime(iso: string): string {
  return dateTimeFormatter.format(new Date(iso))
}

function getStatusChangeDetail(event: ActivityEvent): string | undefined {
  const changes = event.changesJson as Record<string, { from?: string; to?: string }> | null
  if (!changes?.status) return undefined
  const from = changes.status.from
  const to = changes.status.to
  if (from && to) return `${from} → ${to}`
  if (to) return `→ ${to}`
  return undefined
}

function getNatureChangeDetail(event: ActivityEvent): string | undefined {
  const changes = event.changesJson as Record<string, { from?: string; to?: string }> | null
  if (!changes?.nature) return undefined
  return `→ ${changes.nature.to ?? '?'}`
}

function getMoveDetail(event: ActivityEvent): string | undefined {
  const changes = event.changesJson as Record<string, unknown> | null
  if (!changes?.newParent) return undefined
  return `a ${changes.newParent as string}`
}

function getBulkDeleteCount(event: ActivityEvent): number {
  const raw = event.changesJson as Record<string, unknown> | null
  return (raw?.count as number) ?? 1
}

export class ChangelogService {
  /**
   * Genera un changelog en formato Markdown para un rango de fechas.
   */
  static generate(params: ChangelogParams): ChangelogResult {
    const { projectId, projectName, startDate, endDate } = params

    try {
      const events = ActivityService.getByDateRange(projectId, startDate, endDate)

      if (events.length === 0) {
        return {
          success: true,
          markdown: `# Changelog: ${projectName}\n\n**Período:** ${formatDate(startDate)} – ${formatDate(endDate)}\n\n_Sin actividad en el período seleccionado._\n`,
          summary: { created: 0, completed: 0, updated: 0, deleted: 0, moved: 0 },
          totalEvents: 0,
          startDate,
          endDate,
        }
      }

      // Classify events into buckets
      const buckets: Record<string, ChangelogItem[]> = {}
      for (const section of CHANGELOG_SECTIONS) {
        buckets[section.key] = []
      }

      let totalDeletedCount = 0

      for (const event of events) {
        // Skip import_completed — noise for changelog
        if (event.actionType === 'import_completed') continue

        const name = event.featureName ?? 'Elemento'

        if (event.actionType === 'feature_created') {
          buckets['created'].push({
            featureName: name,
            createdAt: event.createdAt,
          })
        } else if (event.actionType === 'status_changed') {
          const changes = event.changesJson as Record<string, { from?: string; to?: string }> | null
          if (changes?.status?.to === 'completed') {
            buckets['completed'].push({
              featureName: name,
              detail: getStatusChangeDetail(event),
              createdAt: event.createdAt,
            })
          } else {
            // Status changes to non-completed go to "updated"
            buckets['updated'].push({
              featureName: name,
              detail: getStatusChangeDetail(event),
              createdAt: event.createdAt,
            })
          }
        } else if (event.actionType === 'feature_updated') {
          const changes = event.changesJson as Record<string, unknown> | null
          const fields = changes
            ? Object.keys(changes).filter((k) => k !== 'status' && k !== 'nature')
            : []
          buckets['updated'].push({
            featureName: name,
            detail: fields.length > 0 ? fields.join(', ') : undefined,
            createdAt: event.createdAt,
          })
        } else if (event.actionType === 'nature_changed') {
          buckets['updated'].push({
            featureName: name,
            detail: getNatureChangeDetail(event),
            createdAt: event.createdAt,
          })
        } else if (event.actionType === 'feature_deleted') {
          buckets['deleted'].push({
            featureName: name,
            createdAt: event.createdAt,
          })
          totalDeletedCount++
        } else if (event.actionType === 'bulk_delete') {
          const count = getBulkDeleteCount(event)
          totalDeletedCount += count
          buckets['deleted'].push({
            featureName: `${count} elementos (eliminación masiva)`,
            createdAt: event.createdAt,
          })
        } else if (event.actionType === 'feature_moved') {
          buckets['moved'].push({
            featureName: name,
            detail: getMoveDetail(event),
            createdAt: event.createdAt,
          })
        }
      }

      const summary: ChangelogSummary = {
        created: buckets['created'].length,
        completed: buckets['completed'].length,
        updated: buckets['updated'].length,
        deleted: totalDeletedCount,
        moved: buckets['moved'].length,
      }

      // Build markdown
      const lines: string[] = []

      lines.push(`# Changelog: ${projectName}`)
      lines.push('')
      lines.push(`**Período:** ${formatDate(startDate)} – ${formatDate(endDate)}`)

      // Summary line
      const summaryParts: string[] = []
      if (summary.created > 0)
        summaryParts.push(`${summary.created} nueva${summary.created !== 1 ? 's' : ''}`)
      if (summary.completed > 0)
        summaryParts.push(`${summary.completed} completada${summary.completed !== 1 ? 's' : ''}`)
      if (summary.updated > 0)
        summaryParts.push(`${summary.updated} modificada${summary.updated !== 1 ? 's' : ''}`)
      if (summary.deleted > 0)
        summaryParts.push(`${summary.deleted} eliminada${summary.deleted !== 1 ? 's' : ''}`)
      if (summary.moved > 0)
        summaryParts.push(`${summary.moved} reorganizada${summary.moved !== 1 ? 's' : ''}`)

      if (summaryParts.length > 0) {
        lines.push(`**Resumen:** ${summaryParts.join(', ')}`)
      }
      lines.push('')

      // Sections
      for (const section of CHANGELOG_SECTIONS) {
        const items = buckets[section.key]
        if (items.length === 0) continue

        lines.push(`## ${section.title} (${items.length})`)
        lines.push('')

        for (const item of items) {
          const ts = formatDateTime(item.createdAt)
          if (item.detail) {
            lines.push(`- **${item.featureName}** — ${item.detail} — ${ts}`)
          } else {
            lines.push(`- **${item.featureName}** — ${ts}`)
          }
        }

        lines.push('')
      }

      lines.push('---')
      lines.push(`_Generado automáticamente · ${events.length} eventos procesados_`)
      lines.push('')

      return {
        success: true,
        markdown: lines.join('\n'),
        summary,
        totalEvents: events.length,
        startDate,
        endDate,
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al generar changelog',
        totalEvents: 0,
        startDate,
        endDate,
      }
    }
  }
}
