import { FileText, ExternalLink, Code2, RefreshCw } from 'lucide-react'
import { Button } from '../ui'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import type { ProjectFile } from '../../../../shared/types/project-folder.types'
import type { StaleDocInfo } from '../../../../shared/types/project-folder.types'

interface FileListProps {
  files: ProjectFile[]
  staleDocs?: StaleDocInfo[]
  onOpen: (absolutePath: string) => void
  onOpenInEditor: (absolutePath: string) => void
  onRegenerate?: (relativePath: string) => void
}

export function FileList({
  files,
  staleDocs,
  onOpen,
  onOpenInEditor,
  onRegenerate,
}: FileListProps) {
  if (files.length === 0) return null

  const staleMap = new Map(staleDocs?.map((s) => [s.relativePath, s]) || [])

  return (
    <div className="space-y-1">
      {files.map((file) => {
        const staleInfo = staleMap.get(file.path)
        return (
          <div
            key={file.path}
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-md hover:bg-muted/50 group transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
                  {staleInfo && (
                    <span
                      className="w-2 h-2 rounded-full bg-status-warning shrink-0"
                      title={`Desactualizado: ${staleInfo.reason}`}
                    />
                  )}
                </div>
                {file.modifiedAt && (
                  <p className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(file.modifiedAt), {
                      addSuffix: true,
                      locale: es,
                    })}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
              {staleInfo && onRegenerate && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onRegenerate(staleInfo.relativePath)}
                  title="Regenerar documento"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-status-warning" aria-hidden="true" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onOpen(file.absolutePath)}
                title="Abrir"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onOpenInEditor(file.absolutePath)}
                title="Abrir en editor"
              >
                <Code2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
