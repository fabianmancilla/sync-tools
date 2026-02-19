import { useState } from 'react'
import {
  Link,
  Unlink,
  Plus,
  RefreshCw,
  AlertTriangle,
  Check,
  ExternalLink,
  GitPullRequest,
  LayoutList,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { Button, EmptyState } from '../ui'
import type { UnifiedSyncItem, SyncPlatform } from '../../../../shared/types/sync-hub.types'

interface SyncTableProps {
  items: UnifiedSyncItem[]
  onLink: (featureId: string, platform: SyncPlatform) => void
  onUnlink: (featureId: string, platform: SyncPlatform) => void
  onCreate: (featureId: string, platform: SyncPlatform) => void
  onSync: (featureId: string, platform: SyncPlatform) => void
  className?: string
}

export function SyncTable({
  items,
  onLink,
  onUnlink,
  onCreate,
  onSync,
  className,
}: SyncTableProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)

  if (items.length === 0) {
    return (
      <div className={cn('py-4', className)}>
        <EmptyState
          icon={LayoutList}
          title="No hay elementos configurados"
          description="Crea elementos en el Mapa del Proyecto para comenzar"
          size="lg"
        />
      </div>
    )
  }

  return (
    <div className={cn('border border-border rounded-lg overflow-hidden', className)}>
      {/* Header */}
      <div className="grid grid-cols-[1fr_1fr_1fr_1.5fr] bg-muted/50 border-b border-border">
        <div className="px-4 py-2 text-sm font-medium text-muted-foreground">Local</div>
        <div className="px-4 py-2 text-sm font-medium text-muted-foreground border-l border-border">
          Monday
        </div>
        <div className="px-4 py-2 text-sm font-medium text-muted-foreground border-l border-border">
          GitHub
        </div>
        <div className="px-4 py-2 text-sm font-medium text-muted-foreground border-l border-border">
          Acciones
        </div>
      </div>

      {/* Rows */}
      <div className="divide-y divide-border max-h-[calc(100vh-320px)] overflow-y-auto">
        {items.map((item) => (
          <SyncTableRow
            key={item.featureId}
            item={item}
            isSelected={selectedId === item.featureId}
            onSelect={() => setSelectedId(selectedId === item.featureId ? null : item.featureId)}
            onLink={onLink}
            onUnlink={onUnlink}
            onCreate={onCreate}
            onSync={onSync}
          />
        ))}
      </div>
    </div>
  )
}

interface SyncTableRowProps {
  item: UnifiedSyncItem
  isSelected: boolean
  onSelect: () => void
  onLink: (featureId: string, platform: SyncPlatform) => void
  onUnlink: (featureId: string, platform: SyncPlatform) => void
  onCreate: (featureId: string, platform: SyncPlatform) => void
  onSync: (featureId: string, platform: SyncPlatform) => void
}

function SyncTableRow({
  item,
  isSelected,
  onSelect,
  onLink,
  onUnlink,
  onCreate,
  onSync,
}: SyncTableRowProps) {
  return (
    <div
      className={cn(
        'grid grid-cols-[1fr_1fr_1fr_1.5fr] hover:bg-accent/30 transition-colors',
        isSelected && 'bg-accent/50'
      )}
      onClick={onSelect}
    >
      {/* Local Column */}
      <div className="px-4 py-3">
        <div className="flex items-center gap-2">
          <StatusIndicator status={item.syncStatus.status} />
          <div className="min-w-0">
            <div className="font-medium text-sm truncate">{item.featureName}</div>
            <div className="text-xs text-muted-foreground">
              {item.local.status} • {item.local.progress}%
            </div>
          </div>
        </div>
      </div>

      {/* Monday Column */}
      <div className="px-4 py-3 border-l border-border">
        {item.monday.linked ? (
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-green-400 flex-shrink-0" />
            <div className="min-w-0">
              <div className="text-sm truncate">{item.monday.itemName}</div>
              {item.monday.status && (
                <div className="text-xs text-muted-foreground">{item.monday.status}</div>
              )}
            </div>
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">No vinculado</div>
        )}
      </div>

      {/* GitHub Column */}
      <div className="px-4 py-3 border-l border-border">
        {item.github.linked ? (
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-green-400 flex-shrink-0" />
            <div className="min-w-0">
              <div className="text-sm truncate flex items-center gap-1">
                #{item.github.issueNumber}
                {item.github.issueUrl && (
                  <a
                    href={item.github.issueUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className="text-xs text-muted-foreground truncate">{item.github.issueTitle}</div>
            </div>
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">No vinculado</div>
        )}
      </div>

      {/* Actions Column */}
      <div className="px-4 py-3 border-l border-border">
        <div className="flex flex-col gap-2">
          {/* Action buttons row */}
          <div className="flex items-center gap-1 flex-wrap">
            {/* Monday actions */}
            {item.monday.linked ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2"
                  onClick={(e) => {
                    e.stopPropagation()
                    onSync(item.featureId, 'monday')
                  }}
                >
                  <RefreshCw className="w-3 h-3" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-muted-foreground"
                  onClick={(e) => {
                    e.stopPropagation()
                    onUnlink(item.featureId, 'monday')
                  }}
                >
                  <Unlink className="w-3 h-3" />
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2"
                  onClick={(e) => {
                    e.stopPropagation()
                    onLink(item.featureId, 'monday')
                  }}
                >
                  <Link className="w-3 h-3" />
                  <span className="text-xs ml-1">Monday</span>
                </Button>
              </>
            )}

            <div className="w-px h-4 bg-border mx-1" />

            {/* GitHub actions */}
            {item.github.linked ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2"
                  onClick={(e) => {
                    e.stopPropagation()
                    onSync(item.featureId, 'github')
                  }}
                >
                  <RefreshCw className="w-3 h-3" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-muted-foreground"
                  onClick={(e) => {
                    e.stopPropagation()
                    onUnlink(item.featureId, 'github')
                  }}
                >
                  <Unlink className="w-3 h-3" />
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2"
                  onClick={(e) => {
                    e.stopPropagation()
                    onLink(item.featureId, 'github')
                  }}
                >
                  <Link className="w-3 h-3" />
                  <span className="text-xs ml-1">GitHub</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2"
                  onClick={(e) => {
                    e.stopPropagation()
                    onCreate(item.featureId, 'github')
                  }}
                >
                  <Plus className="w-3 h-3" />
                  <span className="text-xs ml-1">Issue</span>
                </Button>
              </>
            )}
          </div>

          {/* PR Progress indicator */}
          {item.prProgress.totalPRs > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <GitPullRequest className="w-3 h-3" />
              <span>
                {item.prProgress.openPRs} open, {item.prProgress.mergedPRs} merged
              </span>
            </div>
          )}

          {/* Conflict indicator */}
          {item.hasConflicts && (
            <div className="flex items-center gap-1.5 text-xs text-red-400">
              <AlertTriangle className="w-3 h-3" />
              <span>Conflicto detectado</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function StatusIndicator({ status }: { status: string }) {
  const styles = {
    synced: 'bg-green-500',
    pending: 'bg-yellow-500',
    stale: 'bg-orange-500',
    conflict: 'bg-red-500',
    unlinked: 'bg-muted',
    error: 'bg-red-700',
  }

  return (
    <div
      className={cn(
        'w-2 h-2 rounded-full flex-shrink-0',
        styles[status as keyof typeof styles] || styles.unlinked
      )}
    />
  )
}
