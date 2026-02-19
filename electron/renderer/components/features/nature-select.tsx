import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { createPortal } from 'react-dom'
import {
  Monitor,
  Box,
  Zap,
  GitBranch,
  CircleDot,
  Scale,
  ChevronDown,
  X,
  Check,
  Eye,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import {
  getNatureConfig,
  getAllNatures,
  type NodeNature,
  type NodeNatureConfig,
} from '../../../../shared/constants/nature.constants'

const NATURE_ICONS: Record<string, LucideIcon> = {
  Monitor,
  Box,
  Zap,
  GitBranch,
  CircleDot,
  Scale,
}

interface NatureSelectProps {
  value: NodeNature | null | undefined
  onChange: (nature: NodeNature | null) => void
  /** Compact mode for inline use (detail panel) */
  compact?: boolean
  className?: string
  /** Naturalezas disponibles (divulgación progresiva). Si no se pasa, muestra todas. */
  availableNatures?: NodeNatureConfig[]
  /** Callback para desbloquear todas las naturalezas */
  onUnlockAll?: () => void
}

export function NatureSelect({
  value,
  onChange,
  compact,
  className,
  availableNatures,
  onUnlockAll,
}: NatureSelectProps) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    const dropdownHeight = 320
    const spaceBelow = window.innerHeight - rect.bottom
    const openAbove = spaceBelow < dropdownHeight && rect.top > dropdownHeight

    setPos({
      top: openAbove ? rect.top - dropdownHeight - 4 : rect.bottom + 4,
      left: rect.left,
    })
  }, [])

  useEffect(() => {
    if (!open) return
    updatePosition()

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(target)
      ) {
        setOpen(false)
      }
    }
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const handleScroll = () => updatePosition()

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    window.addEventListener('scroll', handleScroll, true)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
      window.removeEventListener('scroll', handleScroll, true)
    }
  }, [open, updatePosition])

  const current = value ? getNatureConfig(value) : null
  const CurrentIcon = current ? NATURE_ICONS[current.icon] : null
  const allNatures = getAllNatures()

  // Determinar qué naturalezas mostrar
  const availableKeys = useMemo(() => {
    if (!availableNatures) return null
    return new Set(availableNatures.map((n) => n.key))
  }, [availableNatures])

  // Filtrar naturalezas visibles: las disponibles + el valor actual (si tiene una no desbloqueada)
  const visibleNatures = useMemo(() => {
    if (!availableKeys) return allNatures
    return allNatures.filter((n) => availableKeys.has(n.key) || n.key === value)
  }, [allNatures, availableKeys, value])

  const showUnlockOption = availableKeys !== null && visibleNatures.length < allNatures.length

  const handleSelect = (nature: NodeNature | null) => {
    onChange(nature)
    setOpen(false)
  }

  const handleUnlockAll = () => {
    onUnlockAll?.()
    setOpen(false)
  }

  return (
    <>
      {/* Trigger */}
      <button
        ref={triggerRef}
        type="button"
        className={cn(
          'flex items-center gap-1.5 rounded-md border border-input bg-background text-sm',
          'transition-all duration-150 hover:bg-accent hover:border-border',
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
          compact ? 'h-7 px-2 py-1' : 'h-9 px-3 py-2',
          open && 'ring-1 ring-ring',
          !current && 'text-muted-foreground',
          className
        )}
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {CurrentIcon && (
          <CurrentIcon className={cn('h-3.5 w-3.5', current!.colorClass.split(' ')[0])} />
        )}
        <span className={cn(compact && 'text-xs')}>
          {current ? current.displayName : 'Sin naturaleza'}
        </span>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 ml-1 text-muted-foreground transition-transform duration-200',
            open && 'rotate-180'
          )}
        />
      </button>

      {/* Dropdown via portal */}
      {open &&
        pos &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[99]"
              aria-hidden="true"
              onClick={() => setOpen(false)}
            />
            <div
              ref={dropdownRef}
              className="fixed z-[100] w-56 rounded-lg border border-border bg-background shadow-2xl animate-in fade-in-0 slide-in-from-top-1 duration-150"
              style={{ top: pos.top, left: pos.left }}
              role="listbox"
              aria-label="Seleccionar naturaleza"
            >
              <div className="p-1.5 max-h-[300px] overflow-auto">
                {/* Clear option */}
                <button
                  type="button"
                  className={cn(
                    'flex items-center gap-2.5 w-full px-2.5 py-2 text-sm rounded-md transition-colors',
                    !value ? 'bg-accent' : 'hover:bg-accent/60'
                  )}
                  onClick={() => handleSelect(null)}
                  role="option"
                  aria-selected={!value}
                >
                  <X className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Sin naturaleza</span>
                  {!value && <Check className="h-3.5 w-3.5 ml-auto text-primary" />}
                </button>

                <div className="h-px bg-border mx-1 my-1.5" />

                {/* Nature options */}
                {visibleNatures.map((nature) => {
                  const Icon = NATURE_ICONS[nature.icon]
                  const isSelected = value === nature.key
                  return (
                    <button
                      key={nature.key}
                      type="button"
                      className={cn(
                        'flex items-center gap-2.5 w-full px-2.5 py-2 rounded-md transition-colors',
                        isSelected ? 'bg-accent' : 'hover:bg-accent/60'
                      )}
                      onClick={() => handleSelect(nature.key)}
                      role="option"
                      aria-selected={isSelected}
                    >
                      {Icon && (
                        <Icon className={cn('h-4 w-4 shrink-0', nature.colorClass.split(' ')[0])} />
                      )}
                      <span className="text-sm">{nature.displayName}</span>
                      {isSelected && <Check className="h-3.5 w-3.5 ml-auto text-primary" />}
                    </button>
                  )
                })}

                {/* Unlock all option */}
                {showUnlockOption && (
                  <>
                    <div className="h-px bg-border mx-1 my-1.5" />
                    <button
                      type="button"
                      className="flex items-center gap-2.5 w-full px-2.5 py-2 text-sm rounded-md transition-colors hover:bg-accent/60 text-muted-foreground"
                      onClick={handleUnlockAll}
                    >
                      <Eye className="h-4 w-4" />
                      <span>Ver todas las naturalezas</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </>,
          document.body
        )}
    </>
  )
}
