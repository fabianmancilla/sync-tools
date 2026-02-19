import { useMemo, useState, useCallback } from 'react'
import {
  Pencil,
  Check,
  X,
  Trash2,
  Split,
  Link2,
  Plus,
  Wand2,
  FileText,
  Loader2,
  GitBranch,
  Layers,
  Layout,
  MessageSquare
} from 'lucide-react'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { UnderlineTabs } from '../ui/underline-tabs'
import { NatureSection } from './nature-section'
import { NatureSelect } from './nature-select'
import { HierarchyBreadcrumb } from './hierarchy-breadcrumb'
import { StatusStepper } from './status-stepper'
import { CommentThread } from '../comments'
import { NotesTab } from './notes-tab'
import { DependencyList } from '../dependencies'
import { getAncestorChain } from '../../lib/feature-tree'
import { getHierarchyLevel } from '../../../../shared/constants/hierarchy.constants'
import { OnboardingTooltip } from '../onboarding'
import { cn } from '../../lib/utils'
import {
  getNatureConfig,
  getAllNatures,
  type NodeNature,
  type NodeNatureConfig,
} from '../../../../shared/constants/nature.constants'
import type { FeatureTreeNode } from '../../lib/feature-tree'
import type {
  LocalFeature,
  LocalFeatureUpdateParams,
  FeatureStatus,
} from '../../../../shared/types/feature.types'
import type { FeatureDependency } from '../../../../shared/types/dependency-analysis.types'

type LupaTab = 'content' | 'comments' | 'notes'

interface NatureLupaProps {
  node: FeatureTreeNode
  features: LocalFeature[]
  projectId: string
  onNavigate: (featureId: string) => void
  onEdit: (featureId: string, updates: LocalFeatureUpdateParams) => void
  onDelete: (featureId: string) => void
  onDecompose: (featureId: string) => void
  onLinkMonday: (featureId: string) => void
  onUnlinkMonday: (featureId: string) => void
  onCreateChild?: (parentId: string, parentName: string, depth: number) => void
  onCopilotAction?: (prompt: string) => void
  isAIConfigured?: boolean
  availableNatures?: NodeNatureConfig[]
  onUnlockAllNatures?: () => void
  onGenerateBrief?: (featureId: string) => void
  dependencies?: FeatureDependency[]
}

export function NatureLupa({
  node,
  features,
  projectId,
  onNavigate,
  onEdit,
  onDelete,
  onDecompose,
  onLinkMonday,
  onUnlinkMonday,
  onCreateChild,
  onCopilotAction,
  isAIConfigured,
  availableNatures,
  onUnlockAllNatures,
  onGenerateBrief,
  dependencies,
}: NatureLupaProps) {
  return (
    <NatureLupaContent
      key={node.feature.id}
      node={node}
      features={features}
      projectId={projectId}
      onNavigate={onNavigate}
      onEdit={onEdit}
      onDelete={onDelete}
      onDecompose={onDecompose}
      onLinkMonday={onLinkMonday}
      onUnlinkMonday={onUnlinkMonday}
      onCreateChild={onCreateChild}
      onCopilotAction={onCopilotAction}
      isAIConfigured={isAIConfigured}
      availableNatures={availableNatures}
      onUnlockAllNatures={onUnlockAllNatures}
      onGenerateBrief={onGenerateBrief}
      dependencies={dependencies}
    />
  )
}

function NatureLupaContent({
  node,
  features,
  projectId,
  onNavigate,
  onEdit,
  onDelete,
  onDecompose,
  onLinkMonday,
  onUnlinkMonday,
  onCreateChild,
  onCopilotAction,
  isAIConfigured,
  availableNatures,
  onUnlockAllNatures,
  onGenerateBrief,
  dependencies,
}: NatureLupaProps & { node: FeatureTreeNode }) {
  const { feature, children, depth } = node
  const [editingName, setEditingName] = useState(false)
  const [nameValue, setNameValue] = useState(feature.name)
  const [editingDescription, setEditingDescription] = useState(false)
  const [descriptionValue, setDescriptionValue] = useState(feature.description || '')
  const [generatingDescription, setGeneratingDescription] = useState(false)
  const [activeTab, setActiveTab] = useState<LupaTab>('content')
  const [commentCount, setCommentCount] = useState(0)
  const [notesCount, setNotesCount] = useState(0)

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

  const ancestors = getAncestorChain(features, feature.id)
  const isLinked = !!feature.mondayItemId

  // Group direct children by nature
  const groupedChildren = useMemo(() => {
    const allNatures = getAllNatures()
    const groups: { config: ReturnType<typeof getNatureConfig>; items: LocalFeature[] }[] = []

    for (const natureConfig of allNatures) {
      const items = children
        .map((c) => c.feature)
        .filter((f) => (f.nature || 'componente') === natureConfig.key)
      if (items.length > 0) {
        groups.push({ config: natureConfig, items })
      }
    }

    const accounted = new Set(groups.flatMap((g) => g.items.map((i) => i.id)))
    const unaccounted = children.map((c) => c.feature).filter((f) => !accounted.has(f.id))
    if (unaccounted.length > 0) {
      const compConfig = getNatureConfig('componente')
      const existing = groups.find((g) => g.config.key === compConfig.key)
      if (existing) {
        existing.items.push(...unaccounted)
      } else {
        groups.push({ config: compConfig, items: unaccounted })
      }
    }

    return groups
  }, [children])

  const totalChildren = children.length

  const saveName = () => {
    if (nameValue.trim() && nameValue !== feature.name) {
      onEdit(feature.id, { name: nameValue.trim() })
    }
    setEditingName(false)
  }

  const cancelNameEdit = () => {
    setNameValue(feature.name)
    setEditingName(false)
  }

  const handleStatusChange = (status: FeatureStatus) => {
    onEdit(feature.id, { status })
  }

  const childLevelConfig = getHierarchyLevel(depth + 1)
  const childCountLabel =
    totalChildren === 1
      ? `1 ${childLevelConfig.displayName}`
      : `${totalChildren} ${childLevelConfig.displayNamePlural}`

  return (
    <div
      className="relative flex flex-col h-full bg-primary/[0.07]"
      role="region"
      aria-label={`Detalle de ${feature.name}`}
    >
      {/* Header card: Name + Status + Nature (compact) */}
      <div className="px-6 pt-5 pb-4 space-y-4 border-b border-primary/10 bg-background/50 backdrop-blur-md sticky top-0 z-20 shadow-sm shadow-primary/5">
        <HierarchyBreadcrumb
          ancestors={ancestors}
          currentName={feature.name}
          onNavigate={onNavigate}
        />

        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1 flex-1 min-w-0">
            {editingName ? (
              <div className="flex items-center gap-2">
                <Input
                  value={nameValue}
                  onChange={(e) => setNameValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveName()
                    else if (e.key === 'Escape') cancelNameEdit()
                  }}
                  className="text-xl font-bold h-9 bg-background focus:ring-1 focus:ring-primary/20"
                  autoFocus
                />
                <Button size="icon" variant="ghost" className="h-9 w-9 text-primary hover:bg-primary/5" onClick={saveName}>
                  <Check className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" className="h-9 w-9 text-destructive hover:bg-destructive/5" onClick={cancelNameEdit}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <h2
                className="group/edit text-2xl font-black tracking-tight text-foreground hover:text-primary transition-colors cursor-pointer inline-flex items-center gap-3 max-w-full"
                onClick={() => {
                  setNameValue(feature.name)
                  setEditingName(true)
                }}
              >
                <span className="truncate">{feature.name}</span>
                <Pencil className="h-4 w-4 opacity-0 group-hover/edit:opacity-50 transition-opacity shrink-0" />
              </h2>
            )}

            <div className="flex items-center gap-2">
              {depth > 0 && (
                <NatureSelect
                  value={feature.nature}
                  onChange={(nature: NodeNature | null) => onEdit(feature.id, { nature })}
                  compact
                  availableNatures={availableNatures}
                  onUnlockAll={onUnlockAllNatures}
                  className="border-transparent bg-primary/5 hover:bg-primary/10 px-2.5 h-6 text-[11px] font-bold text-primary/80 transition-all rounded-full"
                />
              )}
              {isLinked && (
                <span className="inline-flex items-center gap-1.5 text-[10px] px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 font-bold border border-blue-500/10">
                  <Link2 className="h-3 w-3" />
                  Monday
                </span>
              )}
            </div>
          </div>

          <div className="shrink-0 pt-1">
            <StatusStepper
              status={feature.status}
              onStatusChange={handleStatusChange}
              hierarchyDepth={ancestors.length}
              showHierarchyBadge={false}
            />
          </div>
        </div>

        <div className="pt-2">
          <UnderlineTabs<LupaTab>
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

      <div className="flex-1 overflow-auto custom-scrollbar pb-24">
        <div className="p-6 max-w-4xl mx-auto space-y-8">
          {/* Tab contents */}
          {activeTab === 'comments' && (
            <CommentThread projectId={projectId} featureId={feature.id} onCountChange={handleCommentCountChange} />
          )}
          {activeTab === 'notes' && (
            <NotesTab projectId={projectId} featureId={feature.id} onCountChange={handleNotesCountChange} />
          )}
          {activeTab === 'content' && (
            <div className="space-y-8 animate-in fade-in-50 duration-500 slide-in-from-bottom-2">
              {/* Description Section */}
              {!(feature.description && /^Grupo:\s+\S+/i.test(feature.description.trim())) && (
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-black uppercase text-primary/60 tracking-[0.15em] flex items-center gap-2 pl-1">
                      <FileText className="h-3.5 w-3.5" />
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
                        {generatingDescription ? <Loader2 className="h-3 w-3 mr-2 animate-spin" /> : <Wand2 className="h-3 w-3 mr-2" />}
                        {feature.description ? 'Regenerar con IA' : 'Generar con IA'}
                      </Button>
                    )}
                  </div>

                  <div className={cn(
                    "group/desc relative rounded-2xl border border-primary/10 bg-background shadow-sm p-6 transition-all hover:shadow-md hover:border-primary/20",
                    editingDescription && "ring-2 ring-primary/20"
                  )}>
                    {editingDescription ? (
                      <div className="space-y-4">
                        <Textarea
                          value={descriptionValue}
                          onChange={(e) => setDescriptionValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') setEditingDescription(false)
                            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                              onEdit(feature.id, { description: descriptionValue })
                              setEditingDescription(false)
                            }
                          }}
                          autoFocus
                          className="min-h-[140px] bg-transparent border-none focus-visible:ring-0 px-0 py-0 resize-none text-[15px] font-medium leading-relaxed"
                        />
                        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border/40">
                          <span className="text-[10px] text-muted-foreground mr-auto font-bold uppercase tracking-tighter">Markdown soportado · Cmd+Enter</span>
                          <Button size="sm" variant="ghost" className="h-8 text-xs font-bold" onClick={() => setEditingDescription(false)}>Cancelar</Button>
                          <Button size="sm" className="h-8 text-xs font-bold shadow-sm" onClick={() => { onEdit(feature.id, { description: descriptionValue }); setEditingDescription(false); }}>Guardar cambios</Button>
                        </div>
                      </div>
                    ) : (
                      <div onClick={() => setEditingDescription(true)} className="min-h-[80px] cursor-pointer">
                        <div className="prose prose-slate dark:prose-invert max-w-none text-foreground/80 leading-relaxed whitespace-pre-wrap text-[15px] font-medium">
                          {feature.description || 'Sin descripción - click para agregar'}
                        </div>
                        <div className="absolute top-4 right-4 opacity-0 group-hover/desc:opacity-100 transition-opacity">
                          <div className="h-8 w-8 rounded-full bg-primary/5 flex items-center justify-center text-primary">
                            <Pencil className="h-4 w-4" />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* Children Groups */}
              <section className="space-y-6 pt-10 border-t border-primary/10">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-black text-foreground tracking-tight flex items-center gap-3">
                    <Layers className="h-5.5 w-5.5 text-primary/80" />
                    {childCountLabel}
                  </h3>
                  {onCreateChild && depth < 3 && (
                    <Button
                      variant="outline" size="sm"
                      className="h-8 text-[10px] font-black uppercase tracking-wider rounded-full border-primary/20 hover:bg-primary/5 text-primary transition-all px-4 shadow-sm"
                      onClick={() => onCreateChild(feature.id, feature.name, depth)}
                    >
                      <Plus className="h-3 w-3 mr-2" />
                      Nuevo {childLevelConfig.displayName}
                    </Button>
                  )}
                </div>

                {groupedChildren.length > 0 ? (
                  <div className="space-y-4">
                    {groupedChildren.map((group) => (
                      <NatureSection
                        key={group.config.key}
                        config={group.config}
                        items={group.items}
                        defaultExpanded={groupedChildren.length <= 3}
                        onNavigate={onNavigate}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-muted-foreground/30 gap-3 border border-dashed border-primary/10 rounded-2xl">
                    <GitBranch className="h-8 w-8 opacity-20" />
                    <span className="text-sm font-bold opacity-60">Sin sub-elementos aún</span>
                  </div>
                )}
              </section>

              {/* Relados (Dependencias) */}
              {dependencies && dependencies.length > 0 && (
                <section className="space-y-4 pt-10 border-t border-primary/10">
                  <h4 className="text-[11px] font-black uppercase text-primary/60 tracking-[0.2em] pl-1">Relacionados</h4>
                  <DependencyList dependencies={dependencies} currentFeatureId={feature.id} onNavigate={onNavigate} />
                </section>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sticky footer action bar */}
      <div className="absolute bottom-0 left-0 right-0 bg-background/95 backdrop-blur-md border-t border-primary/10 px-6 py-3 flex flex-wrap items-center gap-3 shadow-[0_-4px_12px_rgba(var(--primary),0.05)]">
        {onCopilotAction && (
          <Button
            variant="outline"
            size="sm"
            className="h-9 px-4 rounded-xl font-bold text-[11px] border-primary/10 hover:bg-primary/5 text-primary"
            onClick={() => onCopilotAction(`Sugiere hijos para "${feature.name}" (ID: ${feature.id})`)}
            disabled={!isAIConfigured}
          >
            <Wand2 className="h-3.5 w-3.5 mr-2" />
            Sugerir IA
          </Button>
        )}
        {onGenerateBrief && (
          <Button variant="outline" size="sm" className="h-9 px-4 rounded-xl font-bold text-[11px] border-primary/10 hover:bg-primary/5" onClick={() => onGenerateBrief(feature.id)}>
            <FileText className="h-3.5 w-3.5 mr-2" />
            Brief
          </Button>
        )}
        <Button variant="outline" size="sm" className="h-9 px-4 rounded-xl font-bold text-[11px] border-primary/10 hover:bg-primary/5" onClick={() => onDecompose(feature.id)}>
          <Split className="h-3.5 w-3.5 mr-2" />
          Descomponer
        </Button>
        <div className="flex-1" />
        <Button
          variant="ghost"
          size="sm"
          className="h-9 px-4 rounded-xl font-bold text-[11px] text-destructive hover:bg-destructive/5"
          onClick={() => onDelete(feature.id)}
        >
          <Trash2 className="h-3.5 w-3.5 mr-2" />
          Eliminar
        </Button>
      </div>
    </div>
  )
}
