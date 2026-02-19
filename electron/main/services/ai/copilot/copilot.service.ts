import Store from 'electron-store'
import { AIService } from '../ai.service'
import { FeatureService } from '../../feature.service'
import { ProjectService } from '../../project.service'
import { buildSystemPrompt, buildEnrichedSummary } from './copilot-prompts'
import { executeTool } from './copilot-tools'
import { CopilotMemoryService } from './copilot-memory.service'
import { CopilotPipelineRunner } from './copilot-pipelines'
import { FeatureNotesService } from '../../feature-notes.service'
import { buildToolCallSchema } from './copilot-schema'
import { extractJSON } from '../../../../../shared/lib/json-utils'
import { getHierarchyLevel } from '../../../../../shared/constants/hierarchy.constants'
import type { AIChatMessage, AIMessageContent } from '../../../../../shared/types/ai.types'

/** Safely extract string from AIMessageContent (multimodal → text only) */
function textOf(content: AIMessageContent): string {
  if (typeof content === 'string') return content
  return content
    .filter((p) => p.type === 'text')
    .map((p) => (p as { text: string }).text)
    .join('\n')
}
import type {
  CopilotMessage,
  CopilotToolCall,
  CopilotStreamChunk,
  CompletedToolInfo,
  MultiToolAction,
} from '../../../../../shared/types/copilot.types'

const MAX_TOOL_ITERATIONS = 7
const MAX_HISTORY_MESSAGES = 30
const MAX_TOOL_RESULT_CHARS = 4000
const DESTRUCTIVE_TOOLS = new Set(['delete_feature', 'bulk_delete'])
const WRITE_TOOLS = new Set([
  'create_feature',
  'update_feature',
  'delete_feature',
  'save_memory',
  'add_note',
  'move_feature',
  'bulk_create',
  'bulk_update_status',
  'update_keywords',
  'generate_keywords',
  'decompose_feature',
  'bulk_delete',
  'duplicate_branch',
  'generate_document',
  'analyze_mockup',
])

function generateId(): string {
  return `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`
}

function now(): string {
  return new Date().toISOString()
}

const historyStore = new Store<Record<string, CopilotMessage[]>>({
  name: 'sync-tools-copilot-history',
  defaults: {},
})

const usageStore = new Store<{ toolUsage: Record<string, number> }>({
  name: 'sync-tools-copilot-usage',
  defaults: { toolUsage: {} },
})

const ERROR_MEMORY_TTL = 5 * 60_000 // 5 minutes
const MAX_RECENT_ERRORS = 5

interface RecentError {
  toolName: string
  error: string
  timestamp: number
}

export class CopilotService {
  private static instance: CopilotService | null = null
  private aiService: AIService
  private histories: Map<string, CopilotMessage[]> = new Map()
  private activeControllers: Map<string, AbortController> = new Map()
  private pendingConfirmations: Map<string, (confirmed: boolean) => void> = new Map()
  private pendingMultiToolActions: Map<string, (action: MultiToolAction) => void> = new Map()
  private recentErrors: RecentError[] = []

  private constructor() {
    this.aiService = AIService.getInstance()
  }

  static getInstance(): CopilotService {
    if (!CopilotService.instance) {
      CopilotService.instance = new CopilotService()
    }
    return CopilotService.instance
  }

  async sendMessage(
    projectId: string | undefined,
    userMessage: string,
    selectedFeatureId: string | undefined,
    onChunk: (chunk: CopilotStreamChunk) => void,
    signal?: AbortSignal,
    modelOverride?: string
  ): Promise<CopilotMessage> {
    const historyKey = projectId || '__global__'

    // Cancel previous generation if any
    this.stopGeneration(historyKey)

    const controller = new AbortController()
    this.activeControllers.set(historyKey, controller)

    // Link external signal
    if (signal?.aborted) {
      throw new Error('Cancelado')
    }
    const onExternalAbort = () => controller.abort()
    signal?.addEventListener('abort', onExternalAbort, { once: true })

    try {
      // Add user message to history
      const history = this.getHistory(historyKey)
      history.push({
        id: generateId(),
        role: 'user',
        content: userMessage,
        timestamp: now(),
      })

      // Detect structured output capabilities
      const capabilities = this.aiService.getProviderCapabilities()
      const useJsonMode = capabilities.supportsJsonMode
      const responseFormat: 'json_object' | 'json_schema' | undefined =
        capabilities.supportsJsonSchema
          ? 'json_schema'
          : capabilities.supportsJsonMode
            ? 'json_object'
            : undefined

      // Build system prompt with project context (conditional format)
      const systemPrompt = this.buildContextualPrompt(projectId, selectedFeatureId, useJsonMode)

      // Check for pipeline trigger before entering ReAct loop
      let pipelineFinalContent: string | null = null
      if (projectId) {
        const detectedPipeline = CopilotPipelineRunner.detectPipeline(userMessage)
        if (detectedPipeline) {
          const project = ProjectService.get(projectId)
          const pipelineContext = {
            projectId,
            featureId: selectedFeatureId,
            projectName: project?.name || 'Desconocido',
            userMessage,
          }
          pipelineFinalContent = await CopilotPipelineRunner.run(
            detectedPipeline,
            pipelineContext,
            onChunk,
            controller.signal
          )
        }
      }

      // Tool calling loop (skipped if pipeline handled the request)
      let finalContent = pipelineFinalContent || ''
      let toolIterations = 0
      const recentCallHashes: string[] = []
      const executedToolNames: string[] = []
      const completedTools: CompletedToolInfo[] = []

      while (!pipelineFinalContent && toolIterations < MAX_TOOL_ITERATIONS) {
        if (controller.signal.aborted) break

        const messages = this.buildChatMessages(systemPrompt, history)

        let chunkBuffer = ''
        const result = await this.aiService.chatStream(
          messages,
          {
            temperature: 0.2,
            maxTokens: 2048,
            signal: controller.signal,
            model: modelOverride,
            responseFormat,
            ...(responseFormat === 'json_schema' ? { jsonSchema: buildToolCallSchema() } : {}),
          },
          (chunk) => {
            chunkBuffer += chunk
            if (!useJsonMode) {
              // XML mode: stream text to UI in real-time
              onChunk({ type: 'text', content: chunk })
            }
            // JSON mode: buffer silently, show message after parse
          }
        )

        if (!result.success) {
          if (result.error === 'Generación cancelada') {
            finalContent = chunkBuffer
            break
          }
          onChunk({ type: 'error', error: result.error })
          finalContent = chunkBuffer
          break
        }

        finalContent = chunkBuffer

        // Parse tool calls — JSON mode or XML fallback
        let toolCalls: CopilotToolCall[]
        if (useJsonMode) {
          const jsonResult = this.parseJsonToolResponse(finalContent)
          if (jsonResult) {
            // Emit plan if present (JSON mode)
            if (jsonResult.plan) {
              onChunk({ type: 'plan', plan: jsonResult.plan })
            }
            // Send the buffered message to the UI
            if (jsonResult.message) {
              onChunk({ type: 'text', content: jsonResult.message })
            }
            finalContent = jsonResult.message
            toolCalls = jsonResult.toolCalls
          } else {
            // JSON parse failed — fallback to XML parsing
            onChunk({ type: 'text', content: finalContent })
            toolCalls = this.parseToolCalls(finalContent)
          }
        } else {
          // Extract <plan> block before parsing tool calls (XML mode)
          const planMatch = finalContent.match(/<plan>\s*([\s\S]*?)\s*<\/plan>/)
          if (planMatch) {
            onChunk({ type: 'plan', plan: planMatch[1].trim() })
          }
          toolCalls = this.parseToolCalls(finalContent)
        }

        if (toolCalls.length === 0 || !projectId) {
          // No tool calls or no project context — final response
          break
        }

        // Detect tool call loops — break if same calls repeated 3x
        const callHash = toolCalls.map((c) => `${c.name}:${JSON.stringify(c.arguments)}`).join('|')
        recentCallHashes.push(callHash)
        if (recentCallHashes.length >= 3) {
          const last3 = recentCallHashes.slice(-3)
          if (last3[0] === last3[1] && last3[1] === last3[2]) {
            break
          }
        }

        // Add assistant message with tool calls to history
        history.push({
          id: generateId(),
          role: 'assistant',
          content: finalContent,
          timestamp: now(),
          toolCalls,
        })

        // Multi-tool preview: if 2+ write tools, ask user before executing
        const writeToolCalls = toolCalls.filter((tc) => WRITE_TOOLS.has(tc.name))
        let stepByStep = false

        if (writeToolCalls.length >= 2) {
          const action = await this.requestMultiToolPreview(toolCalls, projectId, onChunk)
          if (action === 'cancel') {
            history.push({
              id: generateId(),
              role: 'tool_result',
              content: JSON.stringify({
                success: false,
                result: null,
                error: 'Operaciones canceladas por el usuario',
              }),
              timestamp: now(),
              toolName: '_batch_cancel',
            })
            break
          }
          stepByStep = action === 'step_by_step'
        }

        // Execute tools
        for (const toolCall of toolCalls) {
          if (controller.signal.aborted) break

          // Destructive tools always require user confirmation
          // In step-by-step mode, all write tools require confirmation
          const needsConfirmation =
            DESTRUCTIVE_TOOLS.has(toolCall.name) || (stepByStep && WRITE_TOOLS.has(toolCall.name))

          if (needsConfirmation) {
            const confirmed = await this.requestConfirmation(toolCall, projectId, onChunk)
            if (!confirmed) {
              const cancelResult = {
                success: false,
                result: null,
                error: 'Operación cancelada por el usuario',
              }
              history.push({
                id: generateId(),
                role: 'tool_result',
                content: JSON.stringify(cancelResult),
                timestamp: now(),
                toolName: toolCall.name,
              })
              continue
            }
          }

          onChunk({ type: 'tool_call_start', toolCall })

          const toolResult = await executeTool(toolCall, projectId)
          executedToolNames.push(toolCall.name)
          completedTools.push({
            name: toolCall.name,
            result: toolResult.result,
            success: toolResult.success,
          })

          // Track usage patterns
          if (toolResult.success) {
            const current = (usageStore.get('toolUsage') || {}) as Record<string, number>
            current[toolCall.name] = (current[toolCall.name] || 0) + 1
            usageStore.set('toolUsage', current)
          } else {
            // Track recent errors for error memory
            this.recentErrors.push({
              toolName: toolCall.name,
              error: toolResult.error || 'error',
              timestamp: Date.now(),
            })
            if (this.recentErrors.length > MAX_RECENT_ERRORS) this.recentErrors.shift()
          }

          onChunk({
            type: 'tool_result',
            toolResult: {
              name: toolCall.name,
              result: toolResult.result,
              success: toolResult.success,
            },
          })

          // Add tool result to history for next iteration (truncate if too large)
          let resultStr = JSON.stringify(toolResult)
          if (resultStr.length > MAX_TOOL_RESULT_CHARS) {
            resultStr =
              resultStr.substring(0, MAX_TOOL_RESULT_CHARS) +
              '... [resultado truncado, usa filtros mas especificos]'
          }
          history.push({
            id: generateId(),
            role: 'tool_result',
            content: resultStr,
            timestamp: now(),
            toolName: toolCall.name,
          })
        }

        toolIterations++
        // Reset for next iteration — the LLM will produce a fresh response
        // incorporating tool results. finalContent from previous iteration
        // was already saved into history above.
        finalContent = ''
      }

      // If finalContent is empty after tool iterations, the last iteration
      // had tool calls but no final text response. Use the last streamed content
      // that was saved to history instead.
      let cleanContent: string
      if (useJsonMode && finalContent) {
        // In JSON mode, finalContent is already the clean message (set during parsing).
        // If we broke out early (error/cancel) with raw JSON, try to extract the message.
        const jsonExtract = this.parseJsonToolResponse(finalContent)
        cleanContent = jsonExtract?.message || finalContent
      } else {
        cleanContent = this.cleanThinking(this.cleanToolCalls(finalContent))
      }
      if (!cleanContent && toolIterations > 0) {
        // The last assistant message in history has the last LLM response
        const lastAssistant = [...history].reverse().find((m) => m.role === 'assistant')
        if (lastAssistant) {
          const lastText = textOf(lastAssistant.content)
          cleanContent = useJsonMode
            ? this.parseJsonToolResponse(lastText)?.message || lastText
            : this.cleanThinking(this.cleanToolCalls(lastText))
        }
      }

      // Strip any <suggestions> tags LLMs may still generate spontaneously
      cleanContent = cleanContent.replace(/<suggestions>[\s\S]*?<\/suggestions>/g, '').trim()

      // Strip non-HTML XML tags (e.g. <resumen>, <analysis>) — keeps content between tags
      cleanContent = this.cleanNonHtmlTags(cleanContent)

      // Heuristic suggestions based on executed tools (no LLM-generated suggestions)
      const suggestions =
        executedToolNames.length > 0 ? this.generateHeuristicSuggestions(executedToolNames) : []

      const assistantMsg: CopilotMessage = {
        id: generateId(),
        role: 'assistant',
        content: cleanContent,
        timestamp: now(),
        ...(completedTools.length > 0 ? { completedTools } : {}),
      }
      history.push(assistantMsg)
      onChunk({ type: 'done', suggestions })

      this.trimHistory(historyKey)

      return assistantMsg
    } finally {
      this.activeControllers.delete(historyKey)
      signal?.removeEventListener('abort', onExternalAbort)
    }
  }

  private buildContextualPrompt(
    projectId: string | undefined,
    selectedFeatureId: string | undefined,
    useJsonMode?: boolean
  ): string {
    if (!projectId) {
      return buildSystemPrompt(null, '', undefined, undefined, useJsonMode)
    }

    const project = ProjectService.get(projectId)
    const features = FeatureService.list(projectId)
    const modules = features
      .filter((f) => !f.parentFeatureId)
      .map((m) => ({
        name: m.name,
        status: m.status,
        nature: m.nature,
        description: m.description,
        children: features
          .filter((f) => f.parentFeatureId === m.id)
          .map((c) => ({
            name: c.name,
            nature: c.nature,
            childCount: features.filter((f) => f.parentFeatureId === c.id).length,
          })),
      }))

    const modulesSummary = buildEnrichedSummary(modules)

    let selectedContext: string | undefined
    if (selectedFeatureId) {
      const selected = features.find((f) => f.id === selectedFeatureId)
      if (selected) {
        // Build ancestor chain for breadcrumb
        const ancestors: typeof features = []
        let current = selected
        while (current.parentFeatureId) {
          const parent = features.find((f) => f.id === current.parentFeatureId)
          if (!parent) break
          ancestors.unshift(parent)
          current = parent
        }
        const depth = ancestors.length
        const breadcrumb = ancestors
          .map((a, i) => `${getHierarchyLevel(i).displayName} ${a.name}`)
          .join(' > ')
        const children = features.filter((f) => f.parentFeatureId === selected.id)
        const notes = FeatureNotesService.list(projectId, selected.id).slice(0, 3)

        selectedContext = [
          `ID: ${selected.id}`,
          `Nombre: "${selected.name}"`,
          `Nivel: ${getHierarchyLevel(depth).displayName} (profundidad ${depth})`,
          breadcrumb ? `Breadcrumb: ${breadcrumb}` : null,
          `Naturaleza: ${selected.nature || 'sin naturaleza'}`,
          `Estado: ${selected.status}`,
          selected.description ? `Descripcion: ${selected.description.substring(0, 200)}` : null,
          selected.keywords?.length ? `Keywords: ${selected.keywords.join(', ')}` : null,
          children.length > 0
            ? `Hijos (${children.length}): ${children
                .slice(0, 8)
                .map((c) => `${c.name} [${c.nature || 'sin nat.'}]`)
                .join(', ')}${children.length > 8 ? ` ... y ${children.length - 8} mas` : ''}`
            : 'Sin hijos (nodo hoja)',
          notes.length > 0
            ? `Notas recientes:\n${notes.map((n) => `  - ${n.content.substring(0, 100)}`).join('\n')}`
            : null,
        ]
          .filter(Boolean)
          .join('\n')
      }
    }

    // Load memory context
    const memoryContext = this.getMemoryContext(projectId)

    // Build usage context from tracked patterns
    let usageContext: string | undefined
    const toolUsage = (usageStore.get('toolUsage') || {}) as Record<string, number>
    const topTools = Object.entries(toolUsage)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
    if (topTools.length > 0) {
      usageContext = `PATRON DE USO: Herramientas mas usadas: ${topTools.map(([t, c]) => `${t}(${c}x)`).join(', ')}`
    }

    return buildSystemPrompt(
      project?.name || 'Desconocido',
      modulesSummary,
      selectedContext,
      memoryContext,
      useJsonMode,
      usageContext
    )
  }

  private getMemoryContext(projectId: string): string | undefined {
    const entries = CopilotMemoryService.list(projectId)
    if (entries.length === 0) return undefined
    return entries.map((e) => `- **${e.key}**: ${e.content}`).join('\n')
  }

  private buildChatMessages(systemPrompt: string, history: CopilotMessage[]): AIChatMessage[] {
    const messages: AIChatMessage[] = [{ role: 'system', content: systemPrompt }]

    // Inject recent errors as system context to prevent retry loops
    const activeErrors = this.recentErrors.filter(
      (e) => Date.now() - e.timestamp < ERROR_MEMORY_TTL
    )
    if (activeErrors.length > 0) {
      const errCtx = activeErrors.map((e) => `- ${e.toolName}: ${e.error}`).join('\n')
      messages.push({
        role: 'system',
        content: `ERRORES RECIENTES (evita repetir estas llamadas fallidas):\n${errCtx}`,
      })
    }

    const recent = history.slice(-MAX_HISTORY_MESSAGES)

    // Count tool_result messages to mask older ones
    const toolResultIndices: number[] = []
    for (let i = 0; i < recent.length; i++) {
      if (recent[i].role === 'tool_result') toolResultIndices.push(i)
    }
    // Keep the last 4 tool results in full, summarize older ones
    const recentToolCutoff =
      toolResultIndices.length > 4 ? toolResultIndices[toolResultIndices.length - 4] : -1

    for (let i = 0; i < recent.length; i++) {
      const msg = recent[i]
      if (msg.role === 'user') {
        messages.push({ role: 'user', content: msg.content })
      } else if (msg.role === 'assistant') {
        messages.push({ role: 'assistant', content: msg.content })
      } else if (msg.role === 'tool_result') {
        if (i < recentToolCutoff) {
          // Summarize old tool results to save context
          const status = msg.content.includes('"success":true') ? 'exitoso' : 'error'
          messages.push({
            role: 'user',
            content: `[Resultado de herramienta "${msg.toolName}": ${status} (detalle omitido)]`,
          })
        } else {
          messages.push({
            role: 'user',
            content: `[Resultado de herramienta "${msg.toolName}"]:\n${msg.content}`,
          })
        }
      }
    }

    return messages
  }

  /** Parse JSON structured response: { message, plan?, tool_calls } */
  private parseJsonToolResponse(
    text: string
  ): { message: string; plan?: string; toolCalls: CopilotToolCall[] } | null {
    try {
      const parsed = extractJSON(text)
      if (parsed && typeof parsed.message === 'string') {
        const toolCalls: CopilotToolCall[] = Array.isArray(parsed.tool_calls)
          ? parsed.tool_calls
              .filter((tc: Record<string, unknown>) => tc.name && typeof tc.name === 'string')
              .map((tc: Record<string, unknown>) => ({
                name: tc.name as string,
                arguments: (tc.arguments as Record<string, unknown>) || {},
              }))
          : []
        const plan = typeof parsed.plan === 'string' ? parsed.plan : undefined
        return { message: parsed.message, plan, toolCalls }
      }
    } catch {
      console.warn('[Copilot] JSON tool response parse failed, falling back to XML')
    }
    return null
  }

  /** Parse XML tool calls: <tool_call>{JSON}</tool_call> */
  private parseToolCalls(text: string): CopilotToolCall[] {
    const regex = /<tool_call>\s*([\s\S]*?)\s*<\/tool_call>/g
    const calls: CopilotToolCall[] = []
    let match
    while ((match = regex.exec(text)) !== null) {
      try {
        const parsed = extractJSON(match[1])
        if (parsed.name && typeof parsed.name === 'string') {
          calls.push({
            name: parsed.name,
            arguments: parsed.arguments || {},
          })
        }
      } catch (e) {
        console.warn('[Copilot] Tool call malformado:', match[1].substring(0, 120), e)
      }
    }
    return calls
  }

  private cleanToolCalls(text: string): string {
    return text
      .replace(/<tool_call>\s*[\s\S]*?\s*<\/tool_call>/g, '')
      .replace(/<plan>\s*[\s\S]*?\s*<\/plan>/g, '')
      .trim()
  }

  private cleanThinking(text: string): string {
    return text.replace(/<thinking>[\s\S]*?<\/thinking>/g, '').trim()
  }

  private static readonly HTML_TAGS = new Set([
    'p',
    'br',
    'strong',
    'em',
    'del',
    'code',
    'pre',
    'ul',
    'ol',
    'li',
    'blockquote',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'a',
    'table',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
    'hr',
    'span',
    'div',
    'b',
    'i',
    'u',
  ])

  /** Strip non-HTML XML tags that LLMs generate spontaneously — keeps content between tags */
  private cleanNonHtmlTags(text: string): string {
    // Strip matched pairs: <tag>content</tag> → keep content only
    let cleaned = text.replace(/<(\w+)>([\s\S]*?)<\/\1>/g, (match, tag, content) => {
      return CopilotService.HTML_TAGS.has(tag.toLowerCase()) ? match : content
    })
    // Strip orphan opening/closing tags
    cleaned = cleaned.replace(/<\/?(\w+)>/g, (match, tag) => {
      return CopilotService.HTML_TAGS.has(tag.toLowerCase()) ? match : ''
    })
    return cleaned.trim()
  }

  private generateHeuristicSuggestions(executedTools: string[]): string[] {
    const TOOL_SUGGESTIONS: Record<string, string[]> = {
      get_project_summary: ['Lista los módulos', 'Busca elementos activos'],
      list_features: ['Dame el detalle de un elemento', 'Busca por nombre'],
      get_feature: ['Genera una descripción', 'Agrega una nota'],
      get_branch: ['Lista los elementos del módulo', 'Dame un resumen del proyecto'],
      create_feature: ['Crea otro elemento', 'Lista los módulos'],
      update_feature: ['Dame el detalle actualizado', 'Lista los elementos'],
      delete_feature: ['Lista los elementos restantes', 'Dame un resumen'],
      save_memory: ['Guarda otra memoria', 'Dame un resumen del proyecto'],
      add_note: ['Agrega otra nota', 'Dame el detalle del elemento'],
      analyze_gaps: ['Analiza el riesgo del proyecto', 'Detecta dependencias entre elementos'],
      get_risk_analysis: ['Busca gaps en la estructura', 'Detecta dependencias entre elementos'],
      get_activity_summary: ['Analiza gaps del proyecto', 'Analiza el riesgo'],
      generate_docs: ['Analiza gaps del proyecto', 'Detecta dependencias entre elementos'],
      get_dependencies: ['Analiza el riesgo del proyecto', 'Genera documentación de un módulo'],
      move_feature: ['Lista los hijos del nuevo padre', 'Mueve otro elemento'],
      bulk_create: ['Lista los elementos creados', 'Agrega más elementos'],
      bulk_update_status: ['Dame un resumen del proyecto', 'Lista los elementos actualizados'],
      update_keywords: ['Genera keywords con IA', 'Lista el elemento actualizado'],
      generate_keywords: ['Lista el elemento actualizado', 'Genera keywords para otro elemento'],
      decompose_feature: ['Lista los hijos creados', 'Descompón otro elemento'],
      bulk_delete: ['Dame un resumen del proyecto', 'Lista los elementos restantes'],
      duplicate_branch: ['Renombra los elementos clonados', 'Lista la rama duplicada'],
    }

    // Use last executed tool for most relevant suggestions
    const lastTool = executedTools[executedTools.length - 1]
    return TOOL_SUGGESTIONS[lastTool] || []
  }

  private trimHistory(historyKey: string): void {
    const history = this.histories.get(historyKey)
    if (history && history.length > MAX_HISTORY_MESSAGES * 2) {
      const trimmed = history.slice(-MAX_HISTORY_MESSAGES)
      this.histories.set(historyKey, trimmed)
    }
    this.persistHistory(historyKey)
  }

  getHistory(historyKey: string): CopilotMessage[] {
    if (!this.histories.has(historyKey)) {
      // Try to load from persistent store
      const stored = historyStore.get(historyKey) as CopilotMessage[] | undefined
      this.histories.set(historyKey, stored || [])
    }
    return this.histories.get(historyKey)!
  }

  clearHistory(historyKey: string): void {
    this.histories.delete(historyKey)
    historyStore.delete(historyKey as string)
  }

  private persistHistory(historyKey: string): void {
    const history = this.histories.get(historyKey)
    if (history) {
      // Only persist user + assistant messages (not tool_result for space)
      const toPersist = history.filter((m) => m.role === 'user' || m.role === 'assistant')
      historyStore.set(historyKey, toPersist)
    }
  }

  /** Clean up all resources for a project (call when project is deleted) */
  cleanup(projectId: string): void {
    const historyKey = projectId || '__global__'
    this.stopGeneration(historyKey)
    this.histories.delete(historyKey)
    historyStore.delete(historyKey as string)
  }

  stopGeneration(historyKey: string): void {
    const controller = this.activeControllers.get(historyKey)
    if (controller) {
      controller.abort()
      this.activeControllers.delete(historyKey)
    }
    // Also reject any pending confirmations
    const pendingResolver = this.pendingConfirmations.get(historyKey)
    if (pendingResolver) {
      pendingResolver(false)
      this.pendingConfirmations.delete(historyKey)
    }
    // Also reject any pending multi-tool previews
    const pendingMultiTool = this.pendingMultiToolActions.get(historyKey)
    if (pendingMultiTool) {
      pendingMultiTool('cancel')
      this.pendingMultiToolActions.delete(historyKey)
    }
  }

  confirmAction(historyKey: string, confirmed: boolean): void {
    const resolver = this.pendingConfirmations.get(historyKey)
    if (resolver) {
      resolver(confirmed)
      this.pendingConfirmations.delete(historyKey)
    }
  }

  private describeToolCall(toolCall: CopilotToolCall, projectId: string): string {
    const args = toolCall.arguments
    switch (toolCall.name) {
      case 'create_feature':
        return `Crear "${args.name || ''}"`
      case 'update_feature': {
        const fields = Object.keys(args).filter((k) => k !== 'featureId')
        const feature = FeatureService.get(projectId, args.featureId as string)
        const name = feature?.name || args.featureId
        return `Actualizar ${fields.join(', ')} de "${name}"`
      }
      case 'delete_feature': {
        const feature = FeatureService.get(projectId, args.featureId as string)
        return `Eliminar "${feature?.name || args.featureId}"`
      }
      case 'save_memory':
        return `Guardar memoria "${args.key || ''}"`
      case 'add_note': {
        const feature = FeatureService.get(projectId, args.featureId as string)
        return `Agregar nota a "${feature?.name || args.featureId}"`
      }
      default:
        return toolCall.name
    }
  }

  private async requestMultiToolPreview(
    toolCalls: CopilotToolCall[],
    projectId: string,
    onChunk: (chunk: CopilotStreamChunk) => void
  ): Promise<MultiToolAction> {
    const historyKey = projectId || '__global__'
    const operations = toolCalls
      .filter((tc) => WRITE_TOOLS.has(tc.name))
      .map((tc) => ({
        toolName: tc.name,
        description: this.describeToolCall(tc, projectId),
      }))

    onChunk({
      type: 'multi_tool_preview',
      multiToolPreview: { operations },
    })

    return new Promise<MultiToolAction>((resolve) => {
      this.pendingMultiToolActions.set(historyKey, resolve)

      // Auto-cancel after 5 minutes if no response
      setTimeout(() => {
        if (this.pendingMultiToolActions.has(historyKey)) {
          this.pendingMultiToolActions.get(historyKey)?.('cancel')
          this.pendingMultiToolActions.delete(historyKey)
        }
      }, 5 * 60_000)
    })
  }

  multiToolAction(historyKey: string, action: MultiToolAction): void {
    const resolver = this.pendingMultiToolActions.get(historyKey)
    if (resolver) {
      resolver(action)
      this.pendingMultiToolActions.delete(historyKey)
    }
  }

  private async requestConfirmation(
    toolCall: CopilotToolCall,
    projectId: string,
    onChunk: (chunk: CopilotStreamChunk) => void
  ): Promise<boolean> {
    const historyKey = projectId || '__global__'
    let featureName = 'desconocido'
    const featureId = toolCall.arguments.featureId as string

    if (featureId) {
      const feature = FeatureService.get(projectId, featureId)
      if (feature) featureName = feature.name
    }

    onChunk({
      type: 'confirmation_required',
      confirmation: {
        toolName: toolCall.name,
        description: this.describeToolCall(toolCall, projectId),
        featureId: featureId || '',
        featureName,
      },
    })

    return new Promise<boolean>((resolve) => {
      this.pendingConfirmations.set(historyKey, resolve)

      // Auto-cancel after 5 minutes if no response
      setTimeout(() => {
        if (this.pendingConfirmations.has(historyKey)) {
          this.pendingConfirmations.get(historyKey)?.(false)
          this.pendingConfirmations.delete(historyKey)
        }
      }, 5 * 60_000)
    })
  }
}
