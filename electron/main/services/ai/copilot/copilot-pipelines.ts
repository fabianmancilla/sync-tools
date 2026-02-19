import { AIService } from '../ai.service'
import { executeTool } from './copilot-tools'
import { PIPELINE_DEFS } from '../../../../../shared/constants/copilot-pipelines.constants'
import type { CopilotStreamChunk } from '../../../../../shared/types/copilot.types'
import type {
  PipelineDef,
  PipelineContext,
  PipelineStepResult,
  PipelineId,
} from '../../../../../shared/types/copilot-pipeline.types'

const MAX_RESULT_CHARS_PER_STEP = 3000

export class CopilotPipelineRunner {
  /**
   * Detect if a user message matches a pipeline trigger pattern.
   * Returns the matched pipeline or null.
   */
  static detectPipeline(message: string): PipelineDef | null {
    for (const pipeline of PIPELINE_DEFS) {
      for (const pattern of pipeline.triggerPatterns) {
        if (pattern.test(message)) {
          return pipeline
        }
      }
    }
    return null
  }

  /**
   * Find a pipeline by its ID (for explicit tool invocation).
   */
  static getPipeline(id: PipelineId): PipelineDef | undefined {
    return PIPELINE_DEFS.find((p) => p.id === id)
  }

  /**
   * Execute a pipeline: run steps deterministically, then synthesize with LLM.
   * Returns the final synthesized content.
   */
  static async run(
    pipeline: PipelineDef,
    context: PipelineContext,
    onChunk: (chunk: CopilotStreamChunk) => void,
    signal?: AbortSignal
  ): Promise<string> {
    // Emit plan with pipeline steps
    const planText = pipeline.steps.map((s, i) => `${i + 1}. ${s.label}`).join('\n')
    onChunk({ type: 'plan', plan: `Pipeline: ${pipeline.name}\n${planText}` })

    const results: Record<string, unknown> = {}
    const stepResults: PipelineStepResult[] = []

    // Execute each step deterministically
    for (const step of pipeline.steps) {
      if (signal?.aborted) break

      // Emit step start
      onChunk({
        type: 'pipeline_step',
        pipelineStep: { id: step.id, label: step.label, status: 'running' },
      })

      try {
        const args = step.buildArgs(context, results)
        const toolCall = { name: step.toolName, arguments: args }
        const result = await executeTool(toolCall, context.projectId)

        results[step.id] = result.result
        stepResults.push({
          stepId: step.id,
          success: result.success,
          data: result.result,
          error: result.error,
        })

        onChunk({
          type: 'pipeline_step',
          pipelineStep: {
            id: step.id,
            label: step.label,
            status: result.success ? 'done' : 'error',
          },
        })
      } catch (err) {
        const error = err instanceof Error ? err.message : 'Error desconocido'
        stepResults.push({ stepId: step.id, success: false, data: null, error })
        onChunk({
          type: 'pipeline_step',
          pipelineStep: { id: step.id, label: step.label, status: 'error' },
        })

        if (!step.optional) break
      }
    }

    if (signal?.aborted) return 'Pipeline cancelado.'

    // Build context for synthesis LLM call
    const resultsContext = stepResults
      .map((sr) => {
        let dataStr = JSON.stringify(sr.data)
        if (dataStr.length > MAX_RESULT_CHARS_PER_STEP) {
          dataStr = dataStr.substring(0, MAX_RESULT_CHARS_PER_STEP) + '... [truncado]'
        }
        return `### ${sr.stepId} (${sr.success ? 'exitoso' : 'error'})\n${sr.success ? dataStr : sr.error}`
      })
      .join('\n\n')

    const synthesisMessages = [
      {
        role: 'system' as const,
        content: `Eres el Copilot de Sync Tools. El usuario pidio: "${context.userMessage}". Se ejecuto el pipeline "${pipeline.name}" para el proyecto "${context.projectName}". Responde en espanol, usa markdown. Se conciso y usa datos exactos.`,
      },
      {
        role: 'user' as const,
        content: `${pipeline.synthesisPrompt}\n\nRESULTADOS RECOPILADOS:\n${resultsContext}`,
      },
    ]

    // Single LLM call for synthesis
    let synthesized = ''
    const aiService = AIService.getInstance()
    const streamResult = await aiService.chatStream(
      synthesisMessages,
      { temperature: 0.3, maxTokens: 2048, signal },
      (chunk) => {
        synthesized += chunk
        onChunk({ type: 'text', content: chunk })
      }
    )

    if (!streamResult.success) {
      // Fallback: return raw results summary
      const fallback = `## ${pipeline.name}\n\nSe ejecutaron ${stepResults.length} pasos.\n\n${stepResults.map((sr) => `- **${sr.stepId}**: ${sr.success ? 'OK' : sr.error}`).join('\n')}`
      onChunk({ type: 'text', content: fallback })
      return fallback
    }

    return synthesized
  }
}
