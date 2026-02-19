// Copilot Pipeline Types

export type PipelineId =
  | 'full_analysis'
  | 'scaffold_module'
  | 'documentation'
  | 'enrichment'
  | 'diagnostic'

export interface PipelineStepDef {
  id: string
  label: string
  toolName: string
  buildArgs: (
    context: PipelineContext,
    prevResults: Record<string, unknown>
  ) => Record<string, unknown>
  optional?: boolean
}

export interface PipelineDef {
  id: PipelineId
  name: string
  description: string
  triggerPatterns: RegExp[]
  requiresFeatureId: boolean
  steps: PipelineStepDef[]
  synthesisPrompt: string
}

export interface PipelineContext {
  projectId: string
  featureId?: string
  projectName: string
  userMessage: string
}

export interface PipelineStepResult {
  stepId: string
  success: boolean
  data: unknown
  error?: string
}
