import { useState, useCallback, lazy, Suspense } from 'react'
import {
  FolderOpen,
  FolderPlus,
  ExternalLink,
  Code2,
  RefreshCw,
  FileText,
  GalleryHorizontalEnd,
  Plus,
  Loader2,
  Sparkles,
} from 'lucide-react'
import { Button } from '../ui'
import { FileList } from './file-list'
const DocGeneratorDialog = lazy(() =>
  import('./doc-generator-dialog').then((m) => ({ default: m.DocGeneratorDialog }))
)
import { MockupGallery } from './mockup-gallery'
import { useProjectFolder } from '../../hooks/use-project-folder'
import type { DocType } from '../../../../shared/constants/project-folder.constants'

interface FolderSectionProps {
  projectId: string
  projectName: string
  folderPath?: string | null
  isAIConfigured: boolean
  onFolderChanged?: (newPath: string) => void
}

export function FolderSection({
  projectId,
  projectName,
  folderPath,
  isAIConfigured,
  onFolderChanged,
}: FolderSectionProps) {
  const {
    files,
    loading,
    refresh,
    setFolder,
    createFolder,
    openFile,
    openInEditor,
    generateDoc,
    importMockup,
    staleDocs,
  } = useProjectFolder(projectId, folderPath)

  const [activeTab, setActiveTab] = useState<'docs' | 'mockups'>('docs')
  const [showDocGenerator, setShowDocGenerator] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)

  const handleSetFolder = useCallback(async () => {
    const result = await setFolder()
    if (result?.success && result.folderPath) {
      onFolderChanged?.(result.folderPath)
    }
  }, [setFolder, onFolderChanged])

  const handleCreateFolder = useCallback(async () => {
    const result = await createFolder()
    if (result?.success && result.folderPath) {
      onFolderChanged?.(result.folderPath)
    }
  }, [createFolder, onFolderChanged])

  const handleGenerateDoc = useCallback(
    async (docType: DocType, includeAI: boolean) => {
      setIsGenerating(true)
      try {
        const result = await generateDoc(docType, projectName, undefined, includeAI)
        if (result?.success) {
          await refresh()
        }
        return result
      } finally {
        setIsGenerating(false)
      }
    },
    [generateDoc, projectName, refresh]
  )

  const handleRegenerate = useCallback(
    async (relativePath: string) => {
      const staleDoc = staleDocs.find((s) => s.relativePath === relativePath)
      if (!staleDoc?.docType) return
      setIsGenerating(true)
      try {
        const result = await generateDoc(
          staleDoc.docType as DocType,
          projectName,
          undefined,
          isAIConfigured
        )
        if (result?.success) {
          await refresh()
        }
      } finally {
        setIsGenerating(false)
      }
    },
    [staleDocs, generateDoc, projectName, isAIConfigured, refresh]
  )

  const handleImportMockup = useCallback(async () => {
    await importMockup()
  }, [importMockup])

  // Unlinked state
  if (!folderPath) {
    return (
      <div className="bg-card/50 border border-border/40 border-dashed rounded-lg p-6 text-center">
        <div className="w-12 h-12 bg-muted/50 rounded-full flex items-center justify-center mx-auto mb-3">
          <FolderOpen className="w-6 h-6 text-muted-foreground/50" />
        </div>
        <h3 className="font-medium text-foreground mb-1">Sin carpeta vinculada</h3>
        <p className="text-xs text-muted-foreground mb-4 max-w-[200px] mx-auto">
          Vincula una carpeta para gestionar documentación y mockups.
        </p>
        <div className="flex flex-col gap-2">
          <Button variant="outline" size="sm" onClick={handleSetFolder}>
            <FolderOpen className="w-3.5 h-3.5 mr-2" />
            Vincular existente
          </Button>
          <Button variant="ghost" size="sm" onClick={handleCreateFolder}>
            Configurar nueva
          </Button>
        </div>
      </div>
    )
  }

  const docFiles = files?.files.filter((f) => f.category === 'doc') || []
  const mockupFiles = files?.files.filter((f) => f.category === 'mockup') || []

  return (
    <div className="bg-card border border-border/40 rounded-lg shadow-sm overflow-hidden flex flex-col h-[400px]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border/40 flex items-center justify-between shrink-0 bg-muted/20">
        <div className="flex items-center gap-2 min-w-0">
          <FolderOpen className="w-4 h-4 text-primary shrink-0" />
          <span className="text-xs text-muted-foreground truncate max-w-[150px]" title={folderPath}>
            {folderPath.split('/').pop()}
          </span>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => openFile(folderPath)}
            title="Abrir en Finder"
          >
            <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => openInEditor(folderPath)}
            title="Abrir en VSCode"
          >
            <Code2 className="w-3.5 h-3.5 text-muted-foreground" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={refresh}
            disabled={loading}
            title="Actualizar"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-muted-foreground ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-2 pt-2 flex gap-1 border-b border-border/40 shrink-0">
        <button
          onClick={() => setActiveTab('docs')}
          className={`flex-1 pb-2 text-xs font-medium border-b-2 transition-colors flex items-center justify-center gap-1.5 ${activeTab === 'docs'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30 rounded-t-md'
            }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Docs <span className="text-[10px] opacity-70 bg-primary/10 px-1 rounded-full">{docFiles.length}</span>
        </button>
        <button
          onClick={() => setActiveTab('mockups')}
          className={`flex-1 pb-2 text-xs font-medium border-b-2 transition-colors flex items-center justify-center gap-1.5 ${activeTab === 'mockups'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30 rounded-t-md'
            }`}
        >
          <GalleryHorizontalEnd className="w-3.5 h-3.5" />
          Mockups <span className="text-[10px] opacity-70 bg-primary/10 px-1 rounded-full">{mockupFiles.length}</span>
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-0 min-h-0 bg-background/50">
        {activeTab === 'docs' && (
          <div className="h-full flex flex-col">
            {docFiles.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-4">
                <FileText className="w-8 h-8 mb-2 opacity-20" />
                <p className="text-xs text-center">No hay documentos generados</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 text-xs h-7"
                  onClick={() => setShowDocGenerator(true)}
                >
                  <Sparkles className="w-3 h-3 mr-1.5" />
                  Generar
                </Button>
              </div>
            ) : (
              <div className="p-2 space-y-2">
                <div className="flex justify-end px-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[10px] text-primary hover:text-primary/80 hover:bg-primary/5"
                    onClick={() => setShowDocGenerator(true)}
                    disabled={isGenerating}
                  >
                    {isGenerating ? (
                      <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                    ) : (
                      <Plus className="w-3 h-3 mr-1" />
                    )}
                    Nuevo Documento
                  </Button>
                </div>
                <FileList
                  files={docFiles}
                  staleDocs={staleDocs}
                  onOpen={openFile}
                  onOpenInEditor={openInEditor}
                  onRegenerate={handleRegenerate}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'mockups' && (
          <div className="h-full p-2">
            <MockupGallery
              files={mockupFiles}
              projectId={projectId}
              isAIConfigured={isAIConfigured}
              onOpen={openFile}
              onImport={handleImportMockup}
              onAnalysisComplete={refresh}
            />
          </div>
        )}
      </div>

      <Suspense fallback={null}>
        <DocGeneratorDialog
          open={showDocGenerator}
          onOpenChange={setShowDocGenerator}
          isAIConfigured={isAIConfigured}
          isGenerating={isGenerating}
          onGenerate={handleGenerateDoc}
        />
      </Suspense>
    </div>
  )
}
