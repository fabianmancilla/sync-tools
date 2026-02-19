import { useState } from 'react'
import { Sparkles, Loader2, CheckCircle2 } from 'lucide-react'
import { Button } from '../ui'
import {
  DOC_TYPES,
  DOC_TYPE_CONFIG,
  type DocType,
} from '../../../../shared/constants/project-folder.constants'
import type { DocGenerationResult } from '../../../../shared/types/doc-generator.types'

interface DocGeneratorDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  isAIConfigured: boolean
  isGenerating: boolean
  onGenerate: (docType: DocType, includeAI: boolean) => Promise<DocGenerationResult | null>
}

export function DocGeneratorDialog({
  open,
  onOpenChange,
  isAIConfigured,
  isGenerating,
  onGenerate,
}: DocGeneratorDialogProps) {
  const [selectedType, setSelectedType] = useState<DocType>('prd')
  const [includeAI, setIncludeAI] = useState(true)
  const [result, setResult] = useState<DocGenerationResult | null>(null)

  if (!open) return null

  const handleGenerate = async () => {
    setResult(null)
    const res = await onGenerate(selectedType, includeAI && isAIConfigured)
    setResult(res)
  }

  const handleClose = () => {
    setResult(null)
    onOpenChange(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={handleClose} role="presentation" />
      <div className="relative bg-card border border-border rounded-lg shadow-lg w-full max-w-md p-6 z-10">
        <h3 className="text-lg font-semibold text-foreground mb-4">Generar Documento</h3>

        {result?.success ? (
          <div className="text-center py-4">
            <CheckCircle2 className="w-10 h-10 text-status-success mx-auto mb-3" />
            <p className="text-sm font-medium text-foreground mb-1">Documento generado</p>
            <p className="text-xs text-muted-foreground">{result.relativePath}</p>
            <Button className="mt-4" onClick={handleClose}>
              Cerrar
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-2 mb-4">
              {DOC_TYPES.map((dt) => {
                const config = DOC_TYPE_CONFIG[dt]
                return (
                  <label
                    key={dt}
                    className={`flex items-start gap-3 p-3 rounded-md border cursor-pointer transition-colors ${
                      selectedType === dt
                        ? 'border-primary bg-primary/5'
                        : 'border-border/50 hover:border-border'
                    }`}
                  >
                    <input
                      type="radio"
                      name="docType"
                      value={dt}
                      checked={selectedType === dt}
                      onChange={() => setSelectedType(dt)}
                      className="mt-0.5"
                    />
                    <div>
                      <p className="text-sm font-medium text-foreground">{config.name}</p>
                      <p className="text-xs text-muted-foreground">{config.description}</p>
                    </div>
                  </label>
                )
              })}
            </div>

            {isAIConfigured && (
              <label className="flex items-center gap-2 mb-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeAI}
                  onChange={(e) => setIncludeAI(e.target.checked)}
                />
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                <span className="text-sm text-foreground">Enriquecer con IA</span>
              </label>
            )}

            {result && !result.success && (
              <p className="text-xs text-destructive mb-3">{result.error}</p>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={handleClose} disabled={isGenerating}>
                Cancelar
              </Button>
              <Button onClick={handleGenerate} disabled={isGenerating}>
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    Generando...
                  </>
                ) : (
                  'Generar'
                )}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
