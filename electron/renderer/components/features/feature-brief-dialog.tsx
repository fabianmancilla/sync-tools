import { useState, useCallback } from 'react'
import { Loader2, Copy, Download, Check, BrainCircuit } from 'lucide-react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog'
import { Button } from '../ui'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'
import type { FeatureBriefResult } from '../../../../shared/types/feature-brief.types'

interface FeatureBriefDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
  featureId: string
  featureName: string
  isAIConfigured?: boolean
}

export function FeatureBriefDialog({
  open,
  onOpenChange,
  projectId,
  featureId,
  featureName,
  isAIConfigured,
}: FeatureBriefDialogProps) {
  const [result, setResult] = useState<FeatureBriefResult | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [copied, setCopied] = useState(false)
  const [includeAI, setIncludeAI] = useState(false)

  const handleGenerate = useCallback(async () => {
    setIsGenerating(true)
    setResult(null)

    try {
      const res: FeatureBriefResult = await window.api.invoke(IPC_CHANNELS.FEATURE_BRIEF_GENERATE, {
        projectId,
        featureId,
        includeAI,
      })
      setResult(res)
      if (!res.success) {
        toast.error(res.error || 'Error al generar brief')
      }
    } catch {
      toast.error('Error inesperado al generar brief')
    } finally {
      setIsGenerating(false)
    }
  }, [projectId, featureId, includeAI])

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
        IPC_CHANNELS.FEATURE_BRIEF_DOWNLOAD,
        result.markdown,
        featureName
      )
      if (res.success) {
        toast.success('Brief descargado')
      } else if (res.error !== 'cancelled') {
        toast.error(res.error || 'Error al descargar')
      }
    } catch {
      toast.error('Error inesperado al descargar')
    }
  }, [result, featureName])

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
          <DialogTitle>Feature Brief: {featureName}</DialogTitle>
          <DialogDescription>
            Genera documentación en Markdown con estructura, cobertura y actividad.
          </DialogDescription>
        </DialogHeader>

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
                  'Generar brief'
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Result preview */}
        {result?.success && result.markdown && (
          <div className="mt-4 space-y-3">
            {/* Metadata badges */}
            {result.metadata && (
              <div className="flex flex-wrap gap-2">
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400">
                  {result.metadata.totalDescendants} descendientes
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  {result.metadata.coverage.total > 0
                    ? `${Math.round((result.metadata.coverage.withDescription / result.metadata.coverage.total) * 100)}% documentado`
                    : '0% documentado'}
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
