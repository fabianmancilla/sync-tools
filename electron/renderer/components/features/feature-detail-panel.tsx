import { useState, useEffect, useCallback } from 'react'
import {
  Pencil,
  Check,
  X,
  Link2,
  Trash2,
  Split,
  ChevronRight,
  MousePointerClick,
  GitBranch,
  Wand2,
  Loader2,
  Box,
  Layout,
  Type,
  Maximize2,
  MoreHorizontal,
  Calendar,
  Layers,
  FileText,
  MessageSquare
} from 'lucide-react'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'
import { Button } from '../ui/button'
import { EmptyState } from '../ui/empty-state'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { UnderlineTabs } from '../ui/underline-tabs'
import { cn } from '../../lib/utils'
import { AIProgressIndicator } from './ai-progress-indicator'
import { CommitPreview } from './commit-preview'
import { HelpIcon } from '../ui/help-icon'
import { NatureSelect } from './nature-select'
import { HierarchyBreadcrumb } from './hierarchy-breadcrumb'
import { StatusStepper } from './status-stepper'
import { CommentThread } from '../comments'
import { NotesTab } from './notes-tab'
import { DependencyList } from '../dependencies'
import { getAncestorChain } from '../../lib/feature-tree'
import { getHierarchyLevel } from '../../../../shared/constants/hierarchy.constants'
import type { NodeNature, NodeNatureConfig } from '../../../../shared/constants/nature.constants'
import type {
  LocalFeature,
  LocalFeatureUpdateParams,
  FeatureMatchResult,
  FeatureStatus,
} from '../../../../shared/types/feature.types'
import type { FeatureDependency } from '../../../../shared/types/dependency-analysis.types'

interface FeatureDetailPanelProps {
  feature: LocalFeature | null
  features: LocalFeature[]
  projectId: string
  preview: FeatureMatchResult | undefined
  onEdit: (featureId: string, updates: LocalFeatureUpdateParams) => void
  onDelete: (featureId: string) => void
  onLinkMonday: (featureId: string) => void
  onUnlinkMonday: (featureId: string) => void
  onDecompose: (featureId: string) => void
  onAnalyzeAI: (featureId: string) => void
  isAnalyzing: boolean
  onNavigate: (featureId: string) => void
  onCopilotAction?: (prompt: string) => void
  isAIConfigured?: boolean
  availableNatures?: NodeNatureConfig[]
  onUnlockAllNatures?: () => void
  dependencies?: FeatureDependency[]
}

export function FeatureDetailPanel({
  feature,
  features,
  projectId,
  preview,
  onEdit,
  onDelete,
  onLinkMonday,
  onUnlinkMonday,
  onDecompose,
  onAnalyzeAI,
  isAnalyzing,
  onNavigate,
  onCopilotAction,
  isAIConfigured,
  availableNatures,
  onUnlockAllNatures,
  dependencies,
}: FeatureDetailPanelProps) {
  // Empty state
  if (!feature) {
    return (
      <div className="flex items-center justify-center h-full bg-primary/[0.02]">
        <EmptyState
          icon={MousePointerClick}
          title="Selecciona un elemento"
          description="Haz clic en cualquier elemento del árbol para ver sus detalles y propiedades."
          size="sm"
          className="max-w-xs mx-auto"
        />
      </div>
    )
  }

  return (
    <FeatureDetailContent
      key={feature.id}
      feature={feature}
      features={features}
      projectId={projectId}
      preview={preview}
      onEdit={onEdit}
      onDelete={onDelete}
      onLinkMonday={onLinkMonday}
      onUnlinkMonday={onUnlinkMonday}
      onDecompose={onDecompose}
      onAnalyzeAI={onAnalyzeAI}
      isAnalyzing={isAnalyzing}
      onNavigate={onNavigate}
      onCopilotAction={onCopilotAction}
      isAIConfigured={isAIConfigured}
      availableNatures={availableNatures}
      onUnlockAllNatures={onUnlockAllNatures}
      dependencies={dependencies}
    />
  )
}

type DetailTab = 'content' | 'comments' | 'notes'

// Separate component so `key={feature.id}` resets editing state on selection change
function FeatureDetailContent({
  feature,
  features,
  projectId,
  preview,
  onEdit,
  onDelete,
  onLinkMonday,
  onUnlinkMonday,
  onDecompose,
  onAnalyzeAI,
  isAnalyzing,
  onNavigate,
  onCopilotAction: _onCopilotAction,
  isAIConfigured,
  availableNatures,
  onUnlockAllNatures,
  dependencies,
}: Omit<FeatureDetailPanelProps, 'feature'> & { feature: LocalFeature }) {
  type EditableField = 'name' | 'description' | 'keywords'
  const [editingFields, setEditingFields] = useState<Partial<Record<EditableField, string>>>({})
  const [newKeyword, setNewKeyword] = useState('')
  const [editingProgress, setEditingProgress] = useState(false)
  const [progressValue, setProgressValue] = useState(feature.progress)
  const [activeTab, setActiveTab] = useState<DetailTab>('content')
  const [commentCount, setCommentCount] = useState(0)
  const [notesCount, setNotesCount] = useState(0)
  const [generatingDescription, setGeneratingDescription] = useState(false)

  const handleCommentCountChange = useCallback((count: number) => setCommentCount(count), [])
  const handleNotesCountChange = useCallback((count: number) => setNotesCount(count), [])

  const handleGenerateDescription = useCallback(async () => {
    setGeneratingDescription(true)
    try {
      const result = await window.api.invoke<{
        success: boolean
        description?: string
        error?: string
      }>(IPC_CHANNELS.FEATURE_GENERATE_DESCRIPTION, projectId, feature.id)
      if (result.success && result.description) {
        onEdit(feature.id, { description: result.description })
      }
    } finally {
      setGeneratingDescription(false)
    }
  }, [projectId, feature.id, onEdit])

  useEffect(() => {
    setProgressValue(feature.progress)
  }, [feature.progress])

  const ancestors = getAncestorChain(features, feature.id)
  const children = features.filter((f) => f.parentFeatureId === feature.id)
  const isLinked = !!feature.mondayItemId

  const startEdit = (field: EditableField) => {
    const value = field === 'keywords' ? feature.keywords.join(', ') : feature[field]
    setEditingFields((prev) => ({ ...prev, [field]: value }))
  }

  const setFieldValue = (field: EditableField, value: string) => {
    setEditingFields((prev) => ({ ...prev, [field]: value }))
  }

  const saveEdit = (field: EditableField) => {
    const value = editingFields[field]
    if (value === undefined) return
    const updates: LocalFeatureUpdateParams = {}
    if (field === 'keywords') {
      const tags = value
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
      if (newKeyword.trim() && !tags.includes(newKeyword.trim())) {
        tags.push(newKeyword.trim())
      }
      updates.keywords = tags
      setNewKeyword('')
    } else {
      updates[field] = value
    }
    onEdit(feature.id, updates)
    setEditingFields((prev) => {
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const cancelEdit = (field: EditableField) => {
    if (field === 'keywords') setNewKeyword('')
    setEditingFields((prev) => {
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const handleKeyDown = (field: EditableField) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') saveEdit(field)
    else if (e.key === 'Escape') cancelEdit(field)
  }

  const saveProgress = () => {
    onEdit(feature.id, { progress: progressValue })
    setEditingProgress(false)
  }

  const handleStatusChange = (status: FeatureStatus) => {
    onEdit(feature.id, { status })
  }

  return (
    <div className="flex flex-col h-full bg-primary/[0.07]">
      {/* Header Section */}
      <div className="px-6 pt-5 pb-4 space-y-4 border-b border-primary/10 bg-background/50 backdrop-blur-md sticky top-0 z-20 shadow-sm shadow-primary/5">
        {/* Breadcrumb */}
        <HierarchyBreadcrumb
          ancestors={ancestors}
          currentName={feature.name}
          onNavigate={onNavigate}
        />

        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1 flex-1 min-w-0">
            {/* Name */}
            {'name' in editingFields ? (
              <div className="flex items-center gap-2">
                <Input
                  value={editingFields.name ?? ''}
                  onChange={(e) => setFieldValue('name', e.target.value)}
                  onKeyDown={handleKeyDown('name')}
                  className="text-xl font-bold h-9 bg-background focus:ring-1 focus:ring-primary/20"
                  autoFocus
                />
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-9 w-9 shrink-0 hover:bg-primary/5 text-primary"
                  onClick={() => saveEdit('name')}
                >
                  <Check className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-9 w-9 shrink-0 hover:bg-destructive/5 text-destructive"
                  onClick={() => cancelEdit('name')}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <h1
                className="group/edit text-2xl font-black tracking-tight text-foreground hover:text-primary transition-colors cursor-pointer inline-flex items-center gap-3 max-w-full"
                onClick={() => startEdit('name')}
              >
                <span className="truncate">{feature.name}</span>
                <Pencil className="h-4 w-4 opacity-0 group-hover/edit:opacity-50 transition-opacity shrink-0" />
              </h1>
            )}

            {/* Nature Selector */}
            {ancestors.length > 0 && (
              <div className="flex items-center gap-2">
                <NatureSelect
                  value={feature.nature}
                  onChange={(nature: NodeNature | null) => onEdit(feature.id, { nature })}
                  compact
                  availableNatures={availableNatures}
                  onUnlockAll={onUnlockAllNatures}
                  className="border-transparent bg-primary/5 hover:bg-primary/10 px-2.5 h-6 text-[11px] font-bold text-primary/80 transition-all rounded-full"
                />
                {isLinked && (
                  <span className="inline-flex items-center gap-1.5 text-[10px] px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 font-bold border border-blue-500/10">
                    <Link2 className="h-3 w-3" />
                    Monday
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Status Stepper */}
          <div className="shrink-0 pt-1">
            <StatusStepper
              status={feature.status}
              onStatusChange={handleStatusChange}
              hierarchyDepth={ancestors.length}
              showHierarchyBadge={false}
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="pt-2">
          <UnderlineTabs<DetailTab>
            tabs={[
              { value: 'content', label: 'Contenido', icon: Layout },
              { value: 'comments', label: 'Comentarios', icon: MessageSquare, badge: commentCount },
              { value: 'notes', label: 'Notas', icon: FileText, badge: notesCount },
            ]}
            activeTab={activeTab}
            onChange={setActiveTab}
            className="w-full"
          />
        </div>
      </div>

      <div className="flex-1 overflow-auto custom-scrollbar pb-20">
        <div className="p-6 max-w-4xl mx-auto space-y-8">
          {/* Tab: Comments */}
          {activeTab === 'comments' && (
            <CommentThread
              projectId={projectId}
              featureId={feature.id}
              onCountChange={handleCommentCountChange}
            />
          )}

          {/* Tab: Notes */}
          {activeTab === 'notes' && (
            <NotesTab
              projectId={projectId}
              featureId={feature.id}
              onCountChange={handleNotesCountChange}
            />
          )}

          {/* Tab: Content */}
          {activeTab === 'content' && (
            <div className="space-y-8 animate-in fade-in-50 duration-500 slide-in-from-bottom-2">
              {/* Description Section */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-black uppercase text-primary/60 tracking-[0.15em] flex items-center gap-2 pl-1">
                    <FileText className="h-4 w-4" />
                    Descripción
                  </h3>
                  {isAIConfigured && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary/5 px-3 rounded-full border border-primary/10 transition-all"
                      onClick={handleGenerateDescription}
                      disabled={generatingDescription}
                    >
                      {generatingDescription ? (
                        <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                      ) : (
                        <Wand2 className="h-3.5 w-3.5 mr-2" />
                      )}
                      {feature.description ? 'Regenerar con IA' : 'Generar con IA'}
                    </Button>
                  )}
                </div>

                <div className={cn(
                  "group/desc relative rounded-2xl border border-primary/10 bg-background shadow-sm p-6 transition-all hover:shadow-md hover:border-primary/20",
                  'description' in editingFields && "ring-2 ring-primary/20"
                )}>
                  {'description' in editingFields ? (
                    <div className="space-y-4">
                      <Textarea
                        value={editingFields.description ?? ''}
                        onChange={(e) => setFieldValue('description', e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') cancelEdit('description')
                          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) saveEdit('description')
                        }}
                        onBlur={(e) => {
                          const related = e.relatedTarget as HTMLElement;
                          if (!related?.closest('.description-actions')) {
                            saveEdit('description');
                          }
                        }}
                        autoFocus
                        placeholder="Agrega una descripción detallada..."
                        className="min-h-[140px] bg-transparent border-none focus-visible:ring-0 px-0 py-0 resize-none leading-relaxed text-[15px] font-medium"
                      />
                      <div className="flex items-center justify-end gap-3 pt-4 border-t border-border/40 description-actions">
                        <span className="text-[10px] text-muted-foreground mr-auto font-bold uppercase tracking-tighter">
                          Markdown soportado · Cmd+Enter para guardar
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => cancelEdit('description')}
                          className="h-8 text-xs font-bold px-4"
                        >
                          Cancelar
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => saveEdit('description')}
                          className="h-8 text-xs font-bold px-4 shadow-sm"
                        >
                          Guardar cambios
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => startEdit('description')}
                      className="min-h-[100px] cursor-pointer"
                    >
                      {feature.description ? (
                        <div className="prose prose-slate dark:prose-invert max-w-none text-foreground/80 leading-relaxed whitespace-pre-wrap text-[15px] font-medium">
                          {feature.description}
                        </div>
                      ) : (
                        <div className="h-full flex flex-col items-center justify-center py-10 text-muted-foreground/30 gap-3">
                          <div className="w-14 h-14 rounded-full bg-primary/5 flex items-center justify-center">
                            <FileText className="h-8 w-8 opacity-40 text-primary" />
                          </div>
                          <span className="text-sm font-bold opacity-60">Sin descripción. Haz clic para agregar detalles.</span>
                        </div>
                      )}
                      <div className="absolute top-4 right-4 opacity-0 group-hover/desc:opacity-100 transition-opacity">
                        <div className="h-8 w-8 rounded-full bg-primary/5 flex items-center justify-center text-primary">
                          <Pencil className="h-4 w-4" />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Properties Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Keywords Box */}
                <section className="space-y-4">
                  <h3 className="text-[11px] font-black uppercase text-primary/60 tracking-[0.15em] flex items-center gap-2 pl-1">
                    <Maximize2 className="h-3.5 w-3.5" />
                    Keywords
                  </h3>
                  <div className="min-h-[100px] p-5 rounded-2xl border border-primary/10 bg-background shadow-sm hover:shadow-md transition-all cursor-pointer hover:border-primary/20"
                    onClick={() => !('keywords' in editingFields) && startEdit('keywords')}
                  >
                    {'keywords' in editingFields ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-2">
                          {(editingFields.keywords ?? '')
                            .split(',')
                            .map((k) => k.trim())
                            .filter(Boolean)
                            .map((kw, i) => (
                              <span key={i} className="inline-flex items-center gap-1.5 px-3 py-1 bg-primary text-primary-foreground text-[10px] font-black rounded-lg uppercase tracking-wider">
                                {kw}
                              </span>
                            ))}
                        </div>
                        <Input
                          value={newKeyword}
                          onChange={(e) => setNewKeyword(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ',') {
                              e.preventDefault();
                              if (newKeyword.trim()) {
                                const current = (editingFields.keywords ?? '').split(',').map(k => k.trim()).filter(Boolean);
                                setFieldValue('keywords', [...current, newKeyword.trim()].join(', '));
                                setNewKeyword('');
                              } else {
                                saveEdit('keywords');
                              }
                            } else if (e.key === 'Escape') {
                              cancelEdit('keywords');
                            }
                          }}
                          onBlur={() => saveEdit('keywords')}
                          placeholder="Escribe y presiona Enter..."
                          className="h-9 text-xs font-medium bg-muted/40 border-none focus-visible:ring-1 focus-visible:ring-primary/20"
                          autoFocus
                        />
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {feature.keywords.length > 0 ? (
                          feature.keywords.map(kw => (
                            <span key={kw} className="px-3 py-1 bg-primary/[0.04] text-primary text-[10px] font-black rounded-lg border border-primary/10 uppercase tracking-widest transition-all hover:scale-105 hover:bg-primary/10">
                              {kw}
                            </span>
                          ))
                        ) : (
                          <div className="flex flex-col items-center justify-center w-full py-6 opacity-30 gap-2">
                            <Maximize2 className="h-6 w-6 opacity-20" />
                            <span className="text-[10px] font-black uppercase tracking-widest">Sin keywords</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </section>

                {/* Progress Box */}
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-black uppercase text-primary/60 tracking-[0.15em] flex items-center gap-2 pl-1">
                      <Calendar className="h-3.5 w-3.5" />
                      Progreso
                    </h3>
                  </div>

                  <div className="min-h-[100px] p-6 rounded-2xl border border-primary/10 bg-background shadow-sm hover:shadow-md transition-all flex flex-col justify-center gap-5 hover:border-primary/20">
                    <div className="flex items-center gap-5">
                      <div className="flex-1 h-3 bg-primary/5 rounded-full overflow-hidden border border-primary/5">
                        <div
                          className={cn("h-full transition-all duration-1000 ease-out",
                            feature.status === 'completed' ? 'bg-status-success shadow-[0_0_12px_rgba(34,197,94,0.4)]' : 'bg-primary'
                          )}
                          style={{ width: `${editingProgress ? progressValue : feature.progress}%` }}
                        />
                      </div>
                      {editingProgress ? (
                        <div className="flex items-center gap-1.5">
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            value={progressValue}
                            onChange={(e) => setProgressValue(Math.max(0, Math.min(100, Number(e.target.value))))}
                            className="w-16 h-8 text-sm font-black text-center border-primary/20 focus-visible:ring-primary/20 bg-primary/5 rounded-lg"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveProgress();
                              if (e.key === 'Escape') setEditingProgress(false);
                            }}
                            onBlur={saveProgress}
                          />
                        </div>
                      ) : (
                        <span
                          className="text-lg font-black text-primary cursor-pointer hover:underline tabular-nums"
                          onClick={() => {
                            setProgressValue(feature.progress);
                            setEditingProgress(true);
                          }}
                        >
                          {feature.progress}%
                        </span>
                      )}
                    </div>
                    <AIProgressIndicator
                      manualProgress={feature.progress}
                      aiProgress={feature.aiProgressEstimate}
                      aiConfidence={feature.aiConfidence}
                      aiLastAnalyzed={feature.aiLastAnalyzed}
                      isAnalyzing={isAnalyzing}
                      onAnalyze={() => onAnalyzeAI(feature.id)}
                    />
                  </div>
                </section>
              </div>

              {/* Children / Views Section */}
              {children.length > 0 && (
                <section className="space-y-6 pt-10 border-t border-primary/10">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-black text-foreground tracking-tight flex items-center gap-3">
                      <Layers className="h-5.5 w-5.5 text-primary/80" />
                      {children.length} {getHierarchyLevel(ancestors.length).childLabel}
                    </h3>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 text-[10px] font-black uppercase tracking-wider rounded-full border-primary/20 hover:bg-primary/5 text-primary transition-all px-4 shadow-sm"
                      onClick={() => onDecompose(feature.id)}
                    >
                      <Split className="h-3 w-3 mr-2" />
                      Gestionar lista
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5">
                    {children.map((child) => (
                      <div
                        key={child.id}
                        className="group flex items-center gap-5 p-5 rounded-2xl border border-primary/5 bg-background shadow-sm hover:shadow-lg hover:border-primary/20 transition-all cursor-pointer hover:-translate-y-0.5"
                        onClick={() => onNavigate(child.id)}
                      >
                        <div className="bg-primary/5 p-3 rounded-xl group-hover:bg-primary/10 transition-all text-primary/70 shadow-sm">
                          <GitBranch className="h-5 w-5" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3 mb-2.5">
                            <span className="font-bold text-[16px] truncate text-foreground/80 tracking-tight">{child.name}</span>
                            <span
                              className={cn("w-2.5 h-2.5 rounded-full ring-2 ring-background",
                                child.status === 'completed' ? "bg-status-success shadow-[0_0_10px_rgba(34,197,94,0.6)]" :
                                  child.status === 'active' ? "bg-primary shadow-[0_0_10px_rgba(var(--primary),0.6)]" :
                                    "bg-muted-foreground/20"
                              )}
                            />
                          </div>
                          <div className="w-full max-w-[240px] h-2 bg-primary/5 rounded-full overflow-hidden border border-primary/5">
                            <div
                              className={cn("h-full rounded-full transition-all duration-700",
                                child.status === 'completed' ? "bg-status-success" : "bg-primary"
                              )}
                              style={{ width: `${child.progress}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-5 text-muted-foreground">
                          <div className="flex flex-wrap gap-2 justify-end max-w-[260px] overflow-hidden">
                            {child.keywords.slice(0, 3).map(k => (
                              <span key={k} className="text-[9px] font-black uppercase tracking-widest bg-primary/5 px-2 py-1 rounded-md text-primary/70 border border-primary/5 transition-all group-hover:bg-primary/10">
                                {k}
                              </span>
                            ))}
                            {child.keywords.length > 3 && <span className="text-[10px] font-black px-1 text-primary/40">+{child.keywords.length - 3}</span>}
                          </div>
                          <div className="h-9 w-9 rounded-full bg-muted/20 group-hover:bg-primary/10 flex items-center justify-center transition-all group-hover:scale-110">
                            <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Footer Actions */}
              <div className="pt-10 flex flex-wrap items-center gap-5 border-t border-primary/10">
                <Button
                  variant="outline"
                  size="sm"
                  className={cn("h-11 px-6 rounded-xl font-black uppercase tracking-widest text-[10px] transition-all", isLinked ? "border-blue-500/20 bg-blue-500/5 text-blue-600 hover:bg-blue-500/10 shadow-sm" : "hover:bg-primary/5 border-primary/20 shadow-sm")}
                  onClick={() => isLinked ? onUnlinkMonday(feature.id) : onLinkMonday(feature.id)}
                >
                  <Link2 className="h-4 w-4 mr-2" />
                  {isLinked ? "Desvincular de Monday" : "Vincular con Monday"}
                </Button>

                <div className="flex-1" />

                <Button
                  variant="ghost"
                  size="sm"
                  className="h-11 px-6 rounded-xl text-destructive font-black uppercase tracking-widest text-[10px] hover:bg-destructive/10 transition-all"
                  onClick={() => onDelete(feature.id)}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Eliminar elemento
                </Button>
              </div>

              {/* Context Info (Commits, Deps) */}
              {((preview && preview.commits.length > 0) || (dependencies && dependencies.length > 0)) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pt-12 border-t border-primary/10">
                  {preview && preview.commits.length > 0 && (
                    <div className="space-y-5">
                      <h4 className="text-[11px] font-black uppercase text-primary/60 tracking-[0.2em] pl-1">Actividad Reciente</h4>
                      <CommitPreview commits={preview.commits} maxShow={5} />
                    </div>
                  )}

                  {dependencies && dependencies.length > 0 && (
                    <div className="space-y-5">
                      <h4 className="text-[11px] font-black uppercase text-primary/60 tracking-[0.2em] pl-1">Dependencias</h4>
                      <DependencyList
                        dependencies={dependencies}
                        currentFeatureId={feature.id}
                        onNavigate={onNavigate}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
