import { useState, useCallback } from 'react'
import { User, Bot, Reply, Pencil, Trash2 } from 'lucide-react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { markdownComponents } from '../ui/markdown-components'
import { formatDistanceToNow } from 'date-fns'
import type { FeatureComment } from '../../../../shared/types/comment.types'
import { CommentInput } from './comment-input'

interface CommentItemProps {
  comment: FeatureComment
  onReply?: (parentId: string) => void
  onEdit: (commentId: string, text: string) => Promise<boolean>
  onDelete: (commentId: string) => Promise<boolean>
  isReply?: boolean
}

export function CommentItem({
  comment,
  onReply,
  onEdit,
  onDelete,
  isReply = false,
}: CommentItemProps) {
  const [isEditing, setIsEditing] = useState(false)
  const isUser = comment.source === 'user'

  const handleEdit = useCallback(
    async (text: string) => {
      const ok = await onEdit(comment.id, text)
      if (ok) setIsEditing(false)
    },
    [comment.id, onEdit]
  )

  const handleDelete = useCallback(async () => {
    await onDelete(comment.id)
  }, [comment.id, onDelete])

  const timeAgo = formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })
  const wasEdited = comment.updatedAt !== comment.createdAt

  return (
    <div
      className={`group/comment flex gap-2 ${isReply ? 'ml-6 pl-3 border-l-2 border-border' : ''}`}
    >
      {/* Avatar */}
      <div className="shrink-0 mt-0.5">
        {isUser ? (
          <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center">
            <User className="h-3.5 w-3.5 text-primary" />
          </div>
        ) : (
          <div className="h-6 w-6 rounded-full bg-violet-500/10 flex items-center justify-center">
            <Bot className="h-3.5 w-3.5 text-violet-500" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {/* Header */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className="font-medium text-foreground">{isUser ? 'Usuario' : 'Copilot'}</span>
          <span className="text-muted-foreground">{timeAgo}</span>
          {wasEdited && <span className="text-muted-foreground/60 text-[10px]">(editado)</span>}
        </div>

        {/* Body */}
        {isEditing ? (
          <div className="mt-1">
            <CommentInput
              initialValue={comment.text}
              onSubmit={handleEdit}
              onCancel={() => setIsEditing(false)}
              submitLabel="Guardar"
              autoFocus
            />
          </div>
        ) : (
          <div className="comment-prose mt-0.5">
            <Markdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
              {comment.text}
            </Markdown>
          </div>
        )}

        {/* Actions */}
        {!isEditing && (
          <div className="flex gap-2 mt-0.5 opacity-0 group-hover/comment:opacity-100 transition-opacity">
            {onReply && !isReply && (
              <button
                onClick={() => onReply(comment.id)}
                className="flex items-center gap-0.5 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
              >
                <Reply className="h-3 w-3" />
                Responder
              </button>
            )}
            {isUser && (
              <>
                <button
                  onClick={() => setIsEditing(true)}
                  className="flex items-center gap-0.5 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Pencil className="h-3 w-3" />
                  Editar
                </button>
                <button
                  onClick={handleDelete}
                  className="flex items-center gap-0.5 text-[10px] text-muted-foreground hover:text-destructive transition-colors"
                >
                  <Trash2 className="h-3 w-3" />
                  Eliminar
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
