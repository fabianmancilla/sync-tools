import { useState, useRef, useCallback, useEffect } from 'react'

interface CommentInputProps {
  onSubmit: (text: string) => void | Promise<void>
  onCancel?: () => void
  placeholder?: string
  autoFocus?: boolean
  initialValue?: string
  submitLabel?: string
}

export function CommentInput({
  onSubmit,
  onCancel,
  placeholder = 'Escribe un comentario...',
  autoFocus = false,
  initialValue = '',
  submitLabel = 'Enviar',
}: CommentInputProps) {
  const [text, setText] = useState(initialValue)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (autoFocus && textareaRef.current) {
      textareaRef.current.focus()
    }
  }, [autoFocus])

  const handleSubmit = useCallback(async () => {
    const trimmed = text.trim()
    if (!trimmed || isSubmitting) return
    setIsSubmitting(true)
    try {
      await onSubmit(trimmed)
      setText('')
    } finally {
      setIsSubmitting(false)
    }
  }, [text, isSubmitting, onSubmit])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        handleSubmit()
      }
      if (e.key === 'Escape' && onCancel) {
        e.preventDefault()
        onCancel()
      }
    },
    [handleSubmit, onCancel]
  )

  return (
    <div className="space-y-1.5">
      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        rows={2}
        className="flex w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring resize-y min-h-[60px]"
        disabled={isSubmitting}
      />
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-muted-foreground">
          {navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'}+Enter para enviar
        </span>
        <div className="flex gap-1">
          {onCancel && (
            <button
              onClick={onCancel}
              className="px-2 py-1 text-xs text-muted-foreground hover:text-foreground transition-colors rounded"
              disabled={isSubmitting}
            >
              Cancelar
            </button>
          )}
          <button
            onClick={handleSubmit}
            disabled={!text.trim() || isSubmitting}
            className="px-2.5 py-1 text-xs font-medium bg-primary text-primary-foreground rounded hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {submitLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
