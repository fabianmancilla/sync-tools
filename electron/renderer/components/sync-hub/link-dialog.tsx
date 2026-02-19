import { useState, useEffect, useMemo } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Search, Link2, ExternalLink, AlertCircle } from 'lucide-react'
import { cn } from '../../lib/utils'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'
import type { SyncPlatform } from '../../../../shared/types/sync-hub.types'
import type { GitHubIssue } from '../../../../shared/types/github.types'

interface MondayItem {
  id: string
  name: string
  group?: { title: string }
}

interface LinkDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  platform: SyncPlatform
  featureId: string
  featureName: string
  // Config for fetching items
  boardId?: string | null
  githubOwner?: string | null
  githubRepo?: string | null
  // Tokens per project
  mondayToken?: string | null
  githubToken?: string | null
  // Callback
  onLink: (targetId: string | number) => Promise<void>
  loading?: boolean
}

export function LinkDialog({
  open,
  onOpenChange,
  platform,
  featureId: _featureId,
  featureName,
  boardId,
  githubOwner,
  githubRepo,
  mondayToken,
  githubToken,
  onLink,
  loading,
}: LinkDialogProps) {
  const [search, setSearch] = useState('')
  const [loadingItems, setLoadingItems] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Monday state
  const [mondayItems, setMondayItems] = useState<MondayItem[]>([])
  const [selectedMondayItem, setSelectedMondayItem] = useState<MondayItem | null>(null)

  // GitHub state
  const [githubIssues, setGithubIssues] = useState<GitHubIssue[]>([])
  const [selectedGithubIssue, setSelectedGithubIssue] = useState<GitHubIssue | null>(null)

  // Check if platform is configured
  const isConfigured = useMemo(() => {
    if (platform === 'monday') return !!boardId
    if (platform === 'github') return !!githubOwner && !!githubRepo
    return false
  }, [platform, boardId, githubOwner, githubRepo])

  // Load items when dialog opens
  useEffect(() => {
    if (open && isConfigured) {
      loadItems()
    }
  }, [open, isConfigured, platform])

  // Reset state when dialog closes
  useEffect(() => {
    if (!open) {
      setSearch('')
      setSelectedMondayItem(null)
      setSelectedGithubIssue(null)
      setError(null)
    }
  }, [open])

  const loadItems = async () => {
    setLoadingItems(true)
    setError(null)

    try {
      if (platform === 'monday' && boardId) {
        const result = await window.api.invoke<MondayItem[]>(
          IPC_CHANNELS.MONDAY_ITEMS,
          mondayToken || undefined,
          boardId
        )
        setMondayItems(result ?? [])
      } else if (platform === 'github' && githubOwner && githubRepo) {
        const result = await window.api.invoke<GitHubIssue[]>(
          IPC_CHANNELS.GITHUB_ISSUES,
          githubToken || undefined,
          githubOwner,
          githubRepo,
          { state: 'open', per_page: 100 }
        )
        setGithubIssues(result ?? [])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar items')
    } finally {
      setLoadingItems(false)
    }
  }

  // Filter items by search
  const filteredMondayItems = useMemo(() => {
    if (!search) return mondayItems
    const lower = search.toLowerCase()
    return mondayItems.filter((i) => i.name.toLowerCase().includes(lower))
  }, [mondayItems, search])

  const filteredGithubIssues = useMemo(() => {
    if (!search) return githubIssues
    const lower = search.toLowerCase()
    return githubIssues.filter(
      (i) => i.title.toLowerCase().includes(lower) || `#${i.number}`.includes(lower)
    )
  }, [githubIssues, search])

  const handleLink = async () => {
    if (platform === 'monday' && selectedMondayItem) {
      await onLink(selectedMondayItem.id)
    } else if (platform === 'github' && selectedGithubIssue) {
      await onLink(selectedGithubIssue.number)
    }
    onOpenChange(false)
  }

  const handleClose = () => {
    onOpenChange(false)
  }

  const hasSelection =
    (platform === 'monday' && selectedMondayItem) || (platform === 'github' && selectedGithubIssue)

  const platformLabel = platform === 'monday' ? 'Monday' : 'GitHub'

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Vincular a {platformLabel}</DialogTitle>
          <DialogDescription>
            Selecciona un{platform === 'github' ? ' issue' : ' item'} para vincular con "
            {featureName}"
          </DialogDescription>
        </DialogHeader>

        {!isConfigured ? (
          <div className="text-center py-8 text-muted-foreground">
            <AlertCircle className="w-8 h-8 mx-auto mb-3 opacity-50" />
            <p>
              No hay {platform === 'monday' ? 'un board de Monday' : 'un repositorio de GitHub'}{' '}
              configurado.
            </p>
            <p className="text-sm mt-2">Configura {platformLabel} en la pestaña Settings.</p>
          </div>
        ) : error ? (
          <div className="text-center py-8 text-destructive">
            <AlertCircle className="w-8 h-8 mx-auto mb-3" />
            <p>Error al cargar</p>
            <p className="text-sm mt-1">{error}</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={loadItems}>
              Reintentar
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={platform === 'monday' ? 'Buscar items...' : 'Buscar issues...'}
                className="pl-9"
              />
            </div>

            {/* Items list */}
            <div className="max-h-[300px] overflow-y-auto border rounded-lg">
              {loadingItems ? (
                <div className="p-4 text-center text-muted-foreground">Cargando...</div>
              ) : platform === 'monday' ? (
                <MondayItemsList
                  items={filteredMondayItems}
                  selectedId={selectedMondayItem?.id}
                  onSelect={setSelectedMondayItem}
                />
              ) : (
                <GitHubIssuesList
                  issues={filteredGithubIssues}
                  selectedNumber={selectedGithubIssue?.number}
                  onSelect={setSelectedGithubIssue}
                />
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Cancelar
          </Button>
          <Button onClick={handleLink} disabled={!hasSelection || loading}>
            <Link2 className="h-4 w-4 mr-2" />
            {loading ? 'Vinculando...' : 'Vincular'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Monday items list component
function MondayItemsList({
  items,
  selectedId,
  onSelect,
}: {
  items: MondayItem[]
  selectedId?: string
  onSelect: (item: MondayItem) => void
}) {
  if (items.length === 0) {
    return <div className="p-4 text-center text-muted-foreground">No se encontraron items</div>
  }

  return (
    <div className="divide-y divide-border">
      {items.map((item) => (
        <div
          key={item.id}
          className={cn(
            'p-3 cursor-pointer hover:bg-accent transition-colors',
            selectedId === item.id && 'bg-primary/10'
          )}
          onClick={() => onSelect(item)}
        >
          <div className="font-medium text-sm">{item.name}</div>
          {item.group && <div className="text-xs text-muted-foreground">{item.group.title}</div>}
        </div>
      ))}
    </div>
  )
}

// GitHub issues list component
function GitHubIssuesList({
  issues,
  selectedNumber,
  onSelect,
}: {
  issues: GitHubIssue[]
  selectedNumber?: number
  onSelect: (issue: GitHubIssue) => void
}) {
  if (issues.length === 0) {
    return <div className="p-4 text-center text-muted-foreground">No se encontraron issues</div>
  }

  return (
    <div className="divide-y divide-border">
      {issues.map((issue) => (
        <div
          key={issue.id}
          className={cn(
            'p-3 cursor-pointer hover:bg-accent transition-colors',
            selectedNumber === issue.number && 'bg-primary/10'
          )}
          onClick={() => onSelect(issue)}
        >
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground text-xs">#{issue.number}</span>
            <span className="font-medium text-sm truncate flex-1">{issue.title}</span>
            <a
              href={issue.html_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-muted-foreground hover:text-foreground"
            >
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          {issue.labels.length > 0 && (
            <div className="flex gap-1 mt-1.5 flex-wrap">
              {issue.labels.slice(0, 3).map((label) => (
                <span
                  key={label.id}
                  className="text-xs px-1.5 py-0.5 rounded"
                  style={{
                    backgroundColor: `#${label.color}20`,
                    color: `#${label.color}`,
                  }}
                >
                  {label.name}
                </span>
              ))}
              {issue.labels.length > 3 && (
                <span className="text-xs text-muted-foreground">+{issue.labels.length - 3}</span>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
