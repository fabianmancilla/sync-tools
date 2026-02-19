// Copilot Types

// Chat message in the copilot conversation
export interface CopilotMessage {
  id: string
  role: 'user' | 'assistant' | 'tool_result'
  content: string
  timestamp: string
  isStreaming?: boolean
  toolCalls?: CopilotToolCall[]
  toolName?: string
  completedTools?: CompletedToolInfo[]
}

// Tool call parsed from LLM response
export interface CopilotToolCall {
  name: string
  arguments: Record<string, unknown>
}

// Tool definition for the system prompt
export interface CopilotToolDefinition {
  name: string
  description: string
  parameters: Record<
    string,
    {
      type: string
      description: string
      required?: boolean
      enum?: string[]
    }
  >
}

// Tool execution result
export interface CopilotToolResult {
  success: boolean
  result: unknown
  error?: string
}

// Compact tool result persisted within assistant messages
export interface CompletedToolInfo {
  name: string
  success: boolean
  result: unknown
}

// Payload sent from renderer to main
export interface CopilotSendMessagePayload {
  projectId?: string
  message: string
  selectedFeatureId?: string
  modelOverride?: string
}

// Streaming chunk emitted from main to renderer
export interface CopilotStreamChunk {
  type:
    | 'text'
    | 'tool_call_start'
    | 'tool_result'
    | 'error'
    | 'done'
    | 'confirmation_required'
    | 'multi_tool_preview'
    | 'plan'
    | 'pipeline_step'
  content?: string
  toolCall?: CopilotToolCall
  toolResult?: { name: string; result: unknown; success: boolean }
  error?: string
  confirmation?: CopilotConfirmationInfo
  multiToolPreview?: MultiToolPreviewInfo
  suggestions?: string[]
  plan?: string
  pipelineStep?: { id: string; label: string; status: 'running' | 'done' | 'error' }
}

// Final result returned from IPC handler
export interface CopilotSendMessageResult {
  success: boolean
  error?: string
  assistantMessage?: CopilotMessage
}

// Confirmation info for destructive operations
export interface CopilotConfirmationInfo {
  toolName: string
  description: string
  featureId: string
  featureName: string
}

// Multi-tool preview for batch write operations
export interface MultiToolPreviewInfo {
  operations: Array<{
    toolName: string
    description: string
  }>
}

export type MultiToolAction = 'execute_all' | 'step_by_step' | 'cancel'

// Data changed notification
export interface CopilotDataChangedPayload {
  projectId: string
  action: 'create' | 'update' | 'delete'
  featureId?: string
}
