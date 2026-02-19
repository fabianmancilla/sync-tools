import { useState, useCallback } from 'react'
import { Loader2, Copy, Download, Check, BrainCircuit } from 'lucide-react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog'
import { Button } from '../ui'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'
import type { ExecutiveSummaryResult } from '../../../../shared/types/executive-summary.types'

interface ExecutiveSummaryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
  projectName: string
  isAIConfigured?: boolean
}

export function ExecutiveSummaryDialog({
  open,
  onOpenChange,
  projectId,
  projectName,
  isAIConfigured,
}: ExecutiveSummaryDialogProps) {
  const [result, setResult] = useState<ExecutiveSummaryResult | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [copied, setCopied] = useState(false)
  const [includeAI, setIncludeAI] = useState(false)

  const handleGenerate = useCallback(async () => {
    setIsGenerating(true)
    setResult(null)

    try {
      const res: ExecutiveSummaryResult = await window.api.invoke(
        IPC_CHANNELS.EXECUTIVE_SUMMARY_GENERATE,
        { projectId, projectName, includeAI }
      )
      setResult(res)
      if (!res.success) {
        toast.error(res.error || 'Error al generar resumen')
      }
    } catch {
      toast.error('Error inesperado al generar resumen ejecutivo')
    } finally {
      setIsGenerating(false)
    }
  }, [projectId, projectName, includeAI])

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
      const res = await window.api.invoke<{ success: boolean; error?: string }>(
        IPC_CHANNELS.EXECUTIVE_SUMMARY_DOWNLOAD,
        result.markdown,
        projectName
      )
      if (res.success) {
        toast.success('Resumen descargado')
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
          <DialogTitle>Resumen Ejecutivo</DialogTitle>
          <DialogDescription>
            Genera un documento ejecutivo con estado, arquitectura, riesgos y actividad del
            proyecto.
          </DialogDescription>
        </DialogHeader>

        {/* Pre-generation options */}
        {!result && (
          <div className="space-y-3 mt-2">
            <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={includeAI}
                onChange={(e) => setIncludeAI(e.target.checked)}
                disabled={!isAIConfigured}
                className="rounded border-border"
              />
              <BrainCircuit className="h-3.5 w-3.5" />
              Enriquecer con IA
              {!isAIConfigured && (
                <span className="text-xs text-muted-foreground/60">(configura IA en Settings)</span>
              )}
            </label>

            <div className="flex justify-end">
              <Button onClick={handleGenerate} disabled={isGenerating} size="sm">
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Generando...
                  </>
                ) : (
                  'Generar resumen'
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Result preview */}
        {result?.success && result.markdown && (
          <div className="mt-4 space-y-3">
            {/* Stats badges */}
            {result.stats && (
              <div className="flex flex-wrap gap-2">
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400">
                  {result.stats.totalFeatures} elementos
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  {result.stats.overallProgress}% completado
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  {result.stats.totalModules} módulos
                </span>
                {result.aiEnhanced && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400">
                    Enriquecido con IA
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
