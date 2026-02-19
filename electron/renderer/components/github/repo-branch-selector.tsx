import { useEffect, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, GitBranch, ChevronDown, Check, Star } from 'lucide-react'
import { cn } from '../../lib/utils'
import { useGitHubBranches } from '../../hooks/use-github'

interface RepoBranchSelectorProps {
  owner: string
  repo: string
  value: string | null
  onChange: (branch: string | null) => void
  token?: string
  disabled?: boolean
  className?: string
}

export function RepoBranchSelector({
  owner,
  repo,
  value,
  onChange,
  token,
  disabled = false,
  className,
}: RepoBranchSelectorProps) {
  const { branches, loading } = useGitHubBranches(null, owner, repo, token)
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({})

  useEffect(() => {
    if (isOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      const spaceBelow = window.innerHeight - rect.bottom
      const dropdownHeight = 250

      const showAbove = spaceBelow < dropdownHeight && rect.top > spaceBelow

      setDropdownStyle({
        position: 'fixed',
        ...(showAbove ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
        left: rect.left,
        width: Math.max(rect.width, 200),
        zIndex: 9999,
      })
    }
  }, [isOpen])

  // Auto-seleccionar rama por defecto si no hay valor
  useEffect(() => {
    if (!value && branches.length > 0 && !disabled) {
      const defaultBranch = branches.find((b) => b.isDefault) || branches[0]
      if (defaultBranch) {
        onChange(defaultBranch.name)
      }
    }
  }, [branches, value, disabled, onChange])

  const selectedBranch = branches.find((b) => b.name === value)
  const filteredBranches = branches.filter((branch) =>
    branch.name.toLowerCase().includes(search.toLowerCase())
  )

  const handleSelect = (branchName: string) => {
    onChange(branchName)
    setIsOpen(false)
    setSearch('')
  }

  if (loading && branches.length === 0) {
    return (
      <div className={cn('flex items-center gap-1.5 text-xs text-muted-foreground', className)}>
        <Loader2 className="h-3 w-3 animate-spin" />
      </div>
    )
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation()
          setIsOpen(!isOpen)
        }}
        className={cn(
          'flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 text-xs',
          'hover:bg-accent/50 focus:outline-none focus:ring-1 focus:ring-ring',
          'disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
      >
        <GitBranch className="h-3 w-3 text-muted-foreground" />
        <span className="max-w-[100px] truncate">{selectedBranch?.name || value || 'rama...'}</span>
        <ChevronDown
          className={cn(
            'h-3 w-3 text-muted-foreground transition-transform',
            isOpen && 'rotate-180'
          )}
        />
      </button>

      {isOpen &&
        createPortal(
          <>
            <div
              className="fixed inset-0"
              style={{ zIndex: 9998 }}
              onClick={() => {
                setIsOpen(false)
                setSearch('')
              }}
            />
            <div
              className="rounded-lg border border-border bg-background shadow-lg"
              style={dropdownStyle}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="border-b border-border p-2">
                <input
                  type="text"
                  placeholder="Buscar rama..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                  autoFocus
                />
              </div>

              <div className="max-h-48 overflow-y-auto p-1">
                {filteredBranches.length === 0 ? (
                  <div className="px-2 py-3 text-center text-xs text-muted-foreground">
                    No se encontraron ramas
                  </div>
                ) : (
                  filteredBranches.map((branch) => (
                    <button
                      key={branch.name}
                      type="button"
                      onClick={() => handleSelect(branch.name)}
                      className={cn(
                        'flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent',
                        branch.name === value && 'bg-accent'
                      )}
                    >
                      <GitBranch className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                      <span className="flex-1 truncate">{branch.name}</span>

                      {branch.isDefault && (
                        <span title="Rama por defecto">
                          <Star className="h-3 w-3 text-amber-500 flex-shrink-0" />
                        </span>
                      )}
                      {branch.isCurrent && (
                        <span className="rounded bg-green-500/10 px-1 py-0.5 text-[10px] text-green-600 flex-shrink-0">
                          actual
                        </span>
                      )}
                      {branch.name === value && (
                        <Check className="h-3 w-3 text-primary flex-shrink-0" />
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
          </>,
          document.body
        )}
    </>
  )
}
