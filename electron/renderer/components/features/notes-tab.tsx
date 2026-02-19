import { useState, useCallback, useEffect } from 'react'
import { User, Bot, Pencil, Trash2, StickyNote } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'
import { CommentInput } from '../comments/comment-input'

interface FeatureNote {
  id: string
  featureId: string
  projectId: string
  content: string
  source: 'user' | 'copilot'
  createdAt: string
  updatedAt: string
}

interface NotesTabProps {
  projectId: string
  featureId: string
  onCountChange?: (count: number) => void
}

export function NotesTab({ projectId, featureId, onCountChange }: NotesTabProps) {
  const [notes, setNotes] = useState<FeatureNote[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const fetchNotes = useCallback(async () => {
    if (!projectId || !featureId) return
    setIsLoading(true)
    try {
      const result = await window.api.invoke<FeatureNote[]>(
        IPC_CHANNELS.FEATURE_NOTES_LIST,
        projectId,
        featureId
      )
      if (result) setNotes(result)
    } catch {
      // Silent
    } finally {
      setIsLoading(false)
    }
  }, [projectId, featureId])

  useEffect(() => {
    setNotes([])
    fetchNotes()
  }, [fetchNotes])

  useEffect(() => {
    onCountChange?.(notes.length)
  }, [notes.length, onCountChange])

  const handleCreate = useCallback(
    async (content: string) => {
      try {
        await window.api.invoke(
          IPC_CHANNELS.FEATURE_NOTES_CREATE,
          projectId,
          featureId,
          content,
          'user'
        )
        await fetchNotes()
      } catch {
        // Silent
      }
    },
    [projectId, featureId, fetchNotes]
  )

  const handleUpdate = useCallback(
    async (noteId: string, content: string) => {
      try {
        await window.api.invoke(IPC_CHANNELS.FEATURE_NOTES_UPDATE, noteId, content)
        setEditingId(null)
        await fetchNotes()
      } catch {
        // Silent
      }
    },
    [fetchNotes]
  )

  const handleDelete = useCallback(
    async (noteId: string) => {
      try {
        await window.api.invoke(IPC_CHANNELS.FEATURE_NOTES_DELETE, noteId)
        await fetchNotes()
      } catch {
        // Silent
      }
    },
    [fetchNotes]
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
      {notes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <StickyNote className="h-8 w-8 text-muted-foreground/30 mb-2" />
          <p className="text-sm text-muted-foreground">Sin notas</p>
          <p className="text-xs text-muted-foreground/60">
            Las notas son metadata breve sobre este elemento
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {notes.map((note) => (
            <div key={note.id} className="group/note flex gap-2">
              {/* Source icon */}
              <div className="shrink-0 mt-0.5">
                {note.source === 'user' ? (
                  <div className="h-5 w-5 rounded-full bg-primary/10 flex items-center justify-center">
                    <User className="h-3 w-3 text-primary" />
                  </div>
                ) : (
                  <div className="h-5 w-5 rounded-full bg-violet-500/10 flex items-center justify-center">
                    <Bot className="h-3 w-3 text-violet-500" />
                  </div>
                )}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                {editingId === note.id ? (
                  <CommentInput
                    initialValue={note.content}
                    onSubmit={(text) => handleUpdate(note.id, text)}
                    onCancel={() => setEditingId(null)}
                    submitLabel="Guardar"
                    autoFocus
                  />
                ) : (
                  <>
                    <p className="text-sm text-foreground whitespace-pre-wrap break-words">
                      {note.content}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] text-muted-foreground">
                        {formatDistanceToNow(new Date(note.createdAt), { addSuffix: true })}
                      </span>
                      {note.source === 'user' && (
                        <div className="opacity-0 group-hover/note:opacity-100 transition-opacity flex gap-1.5">
                          <button
                            onClick={() => setEditingId(note.id)}
                            className="text-[10px] text-muted-foreground hover:text-foreground transition-colors flex items-center gap-0.5"
                          >
                            <Pencil className="h-2.5 w-2.5" />
                            Editar
                          </button>
                          <button
                            onClick={() => handleDelete(note.id)}
                            className="text-[10px] text-muted-foreground hover:text-destructive transition-colors flex items-center gap-0.5"
                          >
                            <Trash2 className="h-2.5 w-2.5" />
                            Eliminar
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New note input */}
      <div className="pt-2 border-t border-border">
        <CommentInput
          onSubmit={handleCreate}
          placeholder="Agregar una nota..."
          submitLabel="Agregar"
        />
      </div>
    </div>
  )
}
