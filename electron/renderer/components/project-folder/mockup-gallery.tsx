import { useState, useCallback, lazy, Suspense, type SyntheticEvent } from 'react'
import { Plus, Sparkles, Loader2, ExternalLink, ImageOff as ImgOffIcon } from 'lucide-react'
import { Button } from '../ui'
const MockupAnalysisDialog = lazy(() =>
  import('./mockup-analysis-dialog').then((m) => ({ default: m.MockupAnalysisDialog }))
)
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'
import type { ProjectFile } from '../../../../shared/types/project-folder.types'
import type {
  MockupAnalysisResult,
  InferredUIElement,
} from '../../../../shared/types/mockup-analysis.types'

interface MockupGalleryProps {
  files: ProjectFile[]
  projectId: string
  isAIConfigured: boolean
  onOpen: (absolutePath: string) => void
  onImport: () => Promise<void>
  onAnalysisComplete: () => Promise<void>
}

function MockupThumbnail({
  absolutePath,
  extension,
}: {
  absolutePath: string
  extension?: string
}) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading')

  const handleLoad = useCallback(() => setStatus('loaded'), [])
  const handleError = useCallback((e: SyntheticEvent<HTMLImageElement>) => {
    e.currentTarget.style.display = 'none'
    setStatus('error')
  }, [])

  return (
    <>
      {status === 'loading' && <div className="absolute inset-0 bg-muted/50 animate-pulse" />}
      {status === 'error' ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-muted-foreground">
          <ImgOffIcon className="w-5 h-5 opacity-40" aria-hidden="true" />
          <span className="text-xs uppercase tracking-wider">{extension}</span>
        </div>
      ) : (
        <img
          alt={`Mockup: ${absolutePath.split('/').pop() || 'image'}`}
          src={`file://${absolutePath}`}
          className="absolute inset-0 w-full h-full object-cover"
          onLoad={handleLoad}
          onError={handleError}
          loading="lazy"
          draggable={false}
        />
      )}
    </>
  )
}

export function MockupGallery({
  files,
  projectId,
  isAIConfigured,
  onOpen,
  onImport,
  onAnalysisComplete,
}: MockupGalleryProps) {
  const [analyzingPath, setAnalyzingPath] = useState<string | null>(null)
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const [dialogState, setDialogState] = useState<{
    open: boolean
    imagePath: string
    elements: InferredUIElement[]
  }>({ open: false, imagePath: '', elements: [] })

  const handleAnalyze = useCallback(
    async (file: ProjectFile) => {
      setAnalyzingPath(file.absolutePath)
      setAnalysisError(null)
      try {
        const result = await window.api.invoke<MockupAnalysisResult>(IPC_CHANNELS.MOCKUP_ANALYZE, {
          projectId,
          imagePath: file.absolutePath,
          autoCreate: false,
        })
        if (result?.success && result.elements) {
          setDialogState({ open: true, imagePath: file.absolutePath, elements: result.elements })
        } else {
          setAnalysisError(result?.error || 'Error al analizar')
        }
      } catch {
        setAnalysisError('Error inesperado al analizar')
      } finally {
        setAnalyzingPath(null)
      }
    },
    [projectId]
  )

  if (files.length === 0) {
    return (
      <div className="text-center py-6 text-muted-foreground">
        <div className="w-8 h-8 mx-auto mb-2 opacity-40 border-2 border-dashed border-muted-foreground/30 rounded flex items-center justify-center">
          <Plus className="w-4 h-4" />
        </div>
        <p className="text-sm">No hay mockups importados</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={onImport}>
          <Plus className="w-3.5 h-3.5 mr-1.5" />
          Importar mockups
        </Button>
      </div>
    )
  }

  return (
    <div>
      {/* Analysis error banner */}
      {analysisError && (
        <div className="mb-3 p-3 rounded-md text-sm bg-destructive/10 text-destructive">
          {analysisError}
        </div>
      )}

      {/* Analysis preview dialog */}
      <Suspense fallback={null}>
        <MockupAnalysisDialog
          open={dialogState.open}
          onOpenChange={(open) => setDialogState((prev) => ({ ...prev, open }))}
          projectId={projectId}
          imagePath={dialogState.imagePath}
          elements={dialogState.elements}
          onCreated={onAnalysisComplete}
        />
      </Suspense>

      {/* Grid */}
      <div className="grid grid-cols-3 gap-3">
        {files.map((file) => (
          <div
            key={file.path}
            className="group relative border border-border/50 rounded-md overflow-hidden hover:border-border transition-colors"
          >
            {/* Thumbnail */}
            <div
              className="aspect-[4/3] bg-muted/30 relative cursor-pointer overflow-hidden"
              onClick={() => onOpen(file.absolutePath)}
              title={file.name}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onOpen(file.absolutePath)}
            >
              <MockupThumbnail absolutePath={file.absolutePath} extension={file.extension} />
            </div>

            {/* Name + actions */}
            <div className="px-2 py-1.5 flex items-center justify-between gap-1">
              <p className="text-xs text-foreground truncate flex-1" title={file.name}>
                {file.name}
              </p>
              <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onOpen(file.absolutePath)}
                  title="Abrir"
                  className="h-6 w-6 p-0"
                >
                  <ExternalLink className="w-3 h-3" />
                </Button>
                {isAIConfigured && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleAnalyze(file)}
                    disabled={analyzingPath === file.absolutePath}
                    title="Analizar con IA"
                    className="h-6 w-6 p-0"
                  >
                    {analyzingPath === file.absolutePath ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3" />
                    )}
                  </Button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Import button */}
      <div className="mt-3">
        <Button variant="outline" size="sm" onClick={onImport}>
          <Plus className="w-3.5 h-3.5 mr-1.5" />
          Importar mockups
        </Button>
      </div>
    </div>
  )
}
