import { useRef, useState, useCallback, KeyboardEvent } from 'react'
import { Send, Square } from 'lucide-react'
import { cn } from '../../lib/utils'
import { Button } from '../ui'
import { CopilotModelSelector } from './copilot-model-selector'

interface CopilotInputProps {
  onSend: (message: string) => void
  onStop: () => void
  isStreaming: boolean
  disabled?: boolean
  selectedModel: string | null
  defaultModel: string
  availableModels: string[]
  isLoadingModels: boolean
  onModelSelect: (model: string | null) => void
}

export function CopilotInput({
  onSend,
  onStop,
  isStreaming,
  disabled,
  selectedModel,
  defaultModel,
  availableModels,
  isLoadingModels,
  onModelSelect,
}: CopilotInputProps) {
  const [value, setValue] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const handleSend = useCallback(() => {
    const trimmed = value.trim()
    if (!trimmed || isStreaming) return
    onSend(trimmed)
    setValue('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }, [value, isStreaming, onSend])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSend()
      }
    },
    [handleSend]
  )

  const handleInput = useCallback(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`
  }, [])

  return (
    <div className="flex flex-col gap-3 py-2">
      {(availableModels.length > 0 || isLoadingModels) && (
        <div className="flex items-center justify-between px-1">
          <CopilotModelSelector
            selectedModel={selectedModel}
            defaultModel={defaultModel}
            availableModels={availableModels}
            isLoading={isLoadingModels}
            onSelect={onModelSelect}
            disabled={isStreaming}
          />
        </div>
      )}
      <div className="flex items-end gap-2.5 relative group">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            handleInput()
          }}
          onKeyDown={handleKeyDown}
          placeholder="Escribe un mensaje..."
          aria-label="Mensaje para el copilot"
          disabled={disabled}
          rows={1}
          className={cn(
            "flex-1 resize-none bg-background/40 border border-border/60 rounded-xl px-4 py-3 text-sm transition-all duration-300",
            "placeholder:text-muted-foreground/50",
            "focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 focus:bg-background/80 shadow-sm",
            "disabled:opacity-50 disabled:cursor-not-allowed cursor-text"
          )}
          style={{ maxHeight: '160px', minHeight: '44px' }}
        />
        <div className="flex flex-col gap-2 shrink-0 pb-1">
          {isStreaming ? (
            <Button
              variant="destructive"
              size="icon"
              className="h-9 w-9 rounded-xl shadow-lg hover:shadow-destructive/20 transition-all duration-300"
              onClick={onStop}
              aria-label="Detener generación"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </Button>
          ) : (
            <Button
              variant="default"
              size="icon"
              className={cn(
                "h-9 w-9 rounded-xl transition-all duration-300 shadow-lg hover:scale-105 active:scale-95",
                value.trim() ? "bg-primary text-primary-foreground shadow-glow-sm" : "bg-muted text-muted-foreground shadow-none opacity-40"
              )}
              onClick={handleSend}
              disabled={!value.trim() || disabled}
              aria-label="Enviar mensaje"
            >
              <Send className={cn("w-4 h-4 transition-transform", value.trim() && "translate-x-0.5 -translate-y-0.5")} />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
