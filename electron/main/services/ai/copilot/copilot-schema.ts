import { COPILOT_TOOLS } from './copilot-tools'

/**
 * Builds a JSON Schema for structured tool call responses.
 * Used with LM Studio's json_schema mode to constrain model output.
 * The enum on tool names guarantees only valid tools can be selected.
 */
export function buildToolCallSchema(): object {
  const toolNames = COPILOT_TOOLS.map((t) => t.name)

  return {
    type: 'object',
    properties: {
      message: {
        type: 'string',
        description: 'Response text to show the user (markdown)',
      },
      plan: {
        type: 'string',
        description: 'Optional step-by-step plan when using 2+ tools',
      },
      tool_calls: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              enum: toolNames,
            },
            arguments: {
              type: 'object',
            },
          },
          required: ['name', 'arguments'],
          additionalProperties: false,
        },
      },
    },
    required: ['message', 'tool_calls'],
    additionalProperties: false,
  }
}
