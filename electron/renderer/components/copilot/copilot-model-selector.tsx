import { useState, useRef, useEffect, useCallback } from 'react'
import { ChevronDown, Cpu, Check, Loader2 } from 'lucide-react'
import { cn } from '../../lib/utils'

interface CopilotModelSelectorProps {
  selectedModel: string | null
  defaultModel: string
  availableModels: string[]
  isLoading: boolean
  onSelect: (model: string | null) => void
  disabled?: boolean
}

function truncateModel(name: string, max = 28): string {
  return name.length > max ? name.slice(0, max) + '...' : name
}

export function CopilotModelSelector({
  selectedModel,
  defaultModel,
  availableModels,
  isLoading,
  onSelect,
  disabled,
}: CopilotModelSelectorProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const displayModel = selectedModel || defaultModel

  // Close dropdown on click outside
  useEffect(() => {
    if (!isDropdownOpen) return

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isDropdownOpen])

  const handleSelect = useCallback(
    (model: string | null) => {
      onSelect(model)
      setIsDropdownOpen(false)
    },
    [onSelect]
  )

  if (isLoading) {
    return (
      <div className="flex items-center gap-1.5 px-2 py-0.5 text-xs text-muted-foreground">
        <Loader2 className="w-3 h-3 animate-spin" />
        <span>Cargando modelos...</span>
      </div>
    )
  }

  if (!defaultModel || availableModels.length === 0) return null

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => !disabled && setIsDropdownOpen(!isDropdownOpen)}
        disabled={disabled}
        className={cn(
          'flex items-center gap-1.5 px-2 py-0.5 text-xs rounded-md border transition-colors',
          'bg-muted/50 border-border text-muted-foreground',
          'hover:bg-muted hover:text-foreground',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          isDropdownOpen && 'bg-muted text-foreground'
        )}
      >
        <Cpu className="w-3 h-3 shrink-0" />
        <span className="truncate max-w-[200px]">{truncateModel(displayModel)}</span>
        <ChevronDown
          className={cn(
            'w-3 h-3 shrink-0 transition-transform duration-150',
            isDropdownOpen && 'rotate-180'
          )}
        />
      </button>

      {isDropdownOpen && (
        <div className="absolute bottom-full left-0 mb-1 w-64 max-h-48 overflow-y-auto bg-card border border-border rounded-lg shadow-lg z-50">
          {/* Default option */}
          <button
            type="button"
            onClick={() => handleSelect(null)}
            className={cn(
              'w-full flex items-center justify-between px-3 py-1.5 text-xs text-left',
              'hover:bg-accent transition-colors',
              !selectedModel && 'text-foreground font-medium'
            )}
          >
            <span className="truncate">
              {truncateModel(defaultModel)}
              <span className="text-muted-foreground ml-1">(default)</span>
            </span>
            {!selectedModel && <Check className="w-3 h-3 shrink-0 text-primary" />}
          </button>

          {/* Available models (excluding default to avoid duplication) */}
          {availableModels
            .filter((m) => m !== defaultModel)
            .map((model) => (
              <button
                key={model}
                type="button"
                onClick={() => handleSelect(model)}
                className={cn(
                  'w-full flex items-center justify-between px-3 py-1.5 text-xs text-left',
                  'hover:bg-accent transition-colors',
                  selectedModel === model && 'text-foreground font-medium'
                )}
              >
                <span className="truncate">{truncateModel(model)}</span>
                {selectedModel === model && <Check className="w-3 h-3 shrink-0 text-primary" />}
              </button>
            ))}
        </div>
      )}
    </div>
  )
}
