import { useState, useMemo, useCallback } from 'react'
import { MessageSquare } from 'lucide-react'
import { useComments } from '../../hooks/use-comments'
import { CommentItem } from './comment-item'
import { CommentInput } from './comment-input'
import type { FeatureComment } from '../../../../shared/types/comment.types'

interface CommentThreadProps {
  projectId: string
  featureId: string
  onCountChange?: (count: number) => void
}

export function CommentThread({ projectId, featureId, onCountChange }: CommentThreadProps) {
  const { comments, isLoading, addComment, updateComment, deleteComment } = useComments(
    projectId,
    featureId
  )
  const [replyingTo, setReplyingTo] = useState<string | null>(null)

  // Group comments: root comments and their replies
  const { rootComments, repliesMap } = useMemo(() => {
    const roots: FeatureComment[] = []
    const replies: Record<string, FeatureComment[]> = {}

    for (const c of comments) {
      if (c.parentCommentId === null) {
        roots.push(c)
      } else {
        if (!replies[c.parentCommentId]) replies[c.parentCommentId] = []
        replies[c.parentCommentId].push(c)
      }
    }

    return { rootComments: roots, repliesMap: replies }
  }, [comments])

  // Notify parent of count changes
  useMemo(() => {
    onCountChange?.(comments.length)
  }, [comments.length, onCountChange])

  const handleAddRoot = useCallback(
    async (text: string) => {
      await addComment(text)
    },
    [addComment]
  )

  const handleReply = useCallback(
    async (text: string) => {
      if (!replyingTo) return
      await addComment(text, replyingTo)
      setReplyingTo(null)
    },
    [addComment, replyingTo]
  )

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="h-5 w-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* Comments list */}
      {rootComments.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <MessageSquare className="h-8 w-8 text-muted-foreground/30 mb-2" />
          <p className="text-sm text-muted-foreground">Sin comentarios</p>
          <p className="text-xs text-muted-foreground/60">
            Agrega un comentario para iniciar la discusión
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rootComments.map((comment) => (
            <div key={comment.id} className="space-y-2">
              <CommentItem
                comment={comment}
                onReply={(id) => setReplyingTo(id === replyingTo ? null : id)}
                onEdit={updateComment}
                onDelete={deleteComment}
              />

              {/* Replies */}
              {repliesMap[comment.id]?.map((reply) => (
                <CommentItem
                  key={reply.id}
                  comment={reply}
                  onEdit={updateComment}
                  onDelete={deleteComment}
                  isReply
                />
              ))}

              {/* Reply input */}
              {replyingTo === comment.id && (
                <div className="ml-6 pl-3 border-l-2 border-border">
                  <CommentInput
                    onSubmit={handleReply}
                    onCancel={() => setReplyingTo(null)}
                    placeholder="Escribe una respuesta..."
                    autoFocus
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* New root comment */}
      <div className="pt-2 border-t border-border">
        <CommentInput onSubmit={handleAddRoot} placeholder="Escribe un comentario..." />
      </div>
    </div>
  )
}
