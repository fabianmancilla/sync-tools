import { useState, useCallback } from 'react'
import { subDays, startOfDay, endOfDay, format as formatDateFns } from 'date-fns'
import { Loader2, Copy, Download, Check } from 'lucide-react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog'
import { Button } from '../ui'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'
import { CHANGELOG_DATE_PRESETS } from '../../../../shared/constants/changelog.constants'
import type { ChangelogDatePreset, ChangelogResult } from '../../../../shared/types/changelog.types'

interface ChangelogDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
  projectName: string
}

function getPresetDates(preset: ChangelogDatePreset): { start: Date; end: Date } {
  const now = new Date()
  const end = endOfDay(now)
  if (preset === 'last-week') {
    return { start: startOfDay(subDays(now, 7)), end }
  }
  // last-month
  return { start: startOfDay(subDays(now, 30)), end }
}

function toDateInputValue(date: Date): string {
  return formatDateFns(date, 'yyyy-MM-dd')
}

export function ChangelogDialog({
  open,
  onOpenChange,
  projectId,
  projectName,
}: ChangelogDialogProps) {
  const [preset, setPreset] = useState<ChangelogDatePreset>('last-week')
  const [customStart, setCustomStart] = useState(() => toDateInputValue(subDays(new Date(), 30)))
  const [customEnd, setCustomEnd] = useState(() => toDateInputValue(new Date()))
  const [result, setResult] = useState<ChangelogResult | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleGenerate = useCallback(async () => {
    setIsGenerating(true)
    setResult(null)

    let startDate: string
    let endDate: string

    if (preset === 'custom') {
      startDate = new Date(customStart + 'T00:00:00').toISOString()
      endDate = new Date(customEnd + 'T23:59:59.999').toISOString()
    } else {
      const dates = getPresetDates(preset)
      startDate = dates.start.toISOString()
      endDate = dates.end.toISOString()
    }

    try {
      const res: ChangelogResult = await window.api.invoke(IPC_CHANNELS.CHANGELOG_GENERATE, {
        projectId,
        projectName,
        startDate,
        endDate,
      })
      setResult(res)
      if (!res.success) {
        toast.error(res.error || 'Error al generar changelog')
      }
    } catch {
      toast.error('Error inesperado al generar changelog')
    } finally {
      setIsGenerating(false)
    }
  }, [preset, customStart, customEnd, projectId, projectName])

  const handleCopy = useCallback(async () => {
    if (!result?.markdown) return
    try {
      await navigator.clipboard.writeText(result.markdown)
      setCopied(true)
      toast.success('Copiado al portapapeles')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('No se pudo copiar')
    }
  }, [result])

  const handleDownload = useCallback(async () => {
    if (!result?.markdown) return
    try {
      const res = await window.api.invoke(
        IPC_CHANNELS.CHANGELOG_DOWNLOAD,
        result.markdown,
        projectName
      )
      if (res.success) {
        toast.success('Changelog descargado')
      } else if (res.error !== 'cancelled') {
        toast.error(res.error || 'Error al descargar')
      }
    } catch {
      toast.error('Error inesperado al descargar')
    }
  }, [result, projectName])

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        setResult(null)
        setCopied(false)
      }
      onOpenChange(open)
    },
    [onOpenChange]
  )

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Generar Changelog</DialogTitle>
          <DialogDescription>
            Genera un resumen de cambios del proyecto en formato Markdown.
          </DialogDescription>
        </DialogHeader>

        {/* Date range selection */}
        <div className="space-y-3 mt-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-foreground">Período:</span>
            <div className="flex gap-1.5">
              {CHANGELOG_DATE_PRESETS.map((p) => (
                <button
                  key={p.key}
                  onClick={() => setPreset(p.key)}
                  className={`px-3 py-1.5 text-sm rounded-md border transition-colors ${
                    preset === p.key
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-muted/50 text-muted-foreground border-border hover:bg-muted'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {preset === 'custom' && (
            <div className="flex items-center gap-3 pl-[72px]">
              <label className="text-sm text-muted-foreground">
                Desde
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  max={customEnd}
                  className="ml-2 px-2 py-1 text-sm bg-background border border-border rounded-md text-foreground"
                />
              </label>
              <label className="text-sm text-muted-foreground">
                Hasta
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  min={customStart}
                  className="ml-2 px-2 py-1 text-sm bg-background border border-border rounded-md text-foreground"
                />
              </label>
            </div>
          )}

          {!result && (
            <div className="flex justify-end">
              <Button onClick={handleGenerate} disabled={isGenerating} size="sm">
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Generando...
                  </>
                ) : (
                  'Generar'
                )}
              </Button>
            </div>
          )}
        </div>

        {/* Result preview */}
        {result?.success && result.markdown && (
          <div className="mt-4 space-y-3">
            {/* Summary badges */}
            {result.summary && result.totalEvents > 0 && (
              <div className="flex flex-wrap gap-2">
                {result.summary.created > 0 && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    {result.summary.created} nueva{result.summary.created !== 1 ? 's' : ''}
                  </span>
                )}
                {result.summary.completed > 0 && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400">
                    {result.summary.completed} completada{result.summary.completed !== 1 ? 's' : ''}
                  </span>
                )}
                {result.summary.updated > 0 && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    {result.summary.updated} modificada{result.summary.updated !== 1 ? 's' : ''}
                  </span>
                )}
                {result.summary.deleted > 0 && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/15 text-red-600 dark:text-red-400">
                    {result.summary.deleted} eliminada{result.summary.deleted !== 1 ? 's' : ''}
                  </span>
                )}
                {result.summary.moved > 0 && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400">
                    {result.summary.moved} reorganizada{result.summary.moved !== 1 ? 's' : ''}
                  </span>
                )}
              </div>
            )}

            {/* Markdown preview */}
            <pre className="max-h-[360px] overflow-y-auto p-4 text-sm bg-muted/50 border border-border rounded-lg whitespace-pre-wrap break-words font-mono leading-relaxed text-foreground">
              {result.markdown}
            </pre>

            {/* Actions */}
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={handleCopy}>
                {copied ? (
                  <>
                    <Check className="h-4 w-4 mr-2" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 mr-2" />
                    Copiar
                  </>
                )}
              </Button>
              <Button variant="outline" size="sm" onClick={handleDownload}>
                <Download className="h-4 w-4 mr-2" />
                Descargar .md
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setResult(null)
                  setCopied(false)
                }}
              >
                Regenerar
              </Button>
            </div>
          </div>
        )}

        {/* Error state */}
        {result && !result.success && (
          <div className="mt-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-sm text-destructive">
            {result.error || 'Error desconocido'}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
