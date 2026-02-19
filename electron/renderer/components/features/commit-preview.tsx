import { GitCommit } from 'lucide-react'
import type { CommitRef } from '../../../../shared/types/feature.types'

interface CommitPreviewProps {
  commits: CommitRef[]
  maxShow?: number
  showKeywords?: boolean
}

export function CommitPreview({ commits, maxShow = 5, showKeywords = true }: CommitPreviewProps) {
  const displayCommits = commits.slice(0, maxShow)
  const remaining = commits.length - maxShow

  if (commits.length === 0) {
    return (
      <div className="text-sm text-muted-foreground text-center py-4">No hay commits asociados</div>
    )
  }

  return (
    <div className="space-y-2">
      {displayCommits.map((commit) => (
        <div key={commit.hash} className="flex items-start gap-3 p-2 rounded hover:bg-accent">
          <GitCommit className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <code className="text-xs text-primary">{commit.shortHash}</code>
              <span className="text-xs text-muted-foreground">
                {new Date(commit.date).toLocaleDateString()}
              </span>
            </div>
            <p className="text-sm text-foreground truncate">{commit.message}</p>
            {showKeywords && commit.matchedKeywords.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1">
                {commit.matchedKeywords.map((kw) => (
                  <span
                    key={kw}
                    className="px-1.5 py-0.5 bg-primary/10 text-primary text-xs rounded"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      ))}

      {remaining > 0 && (
        <div className="text-xs text-muted-foreground text-center py-2">
          +{remaining} commits mas
        </div>
      )}
    </div>
  )
}
