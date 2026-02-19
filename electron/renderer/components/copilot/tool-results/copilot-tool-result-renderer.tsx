import { CopilotToolCard } from '../copilot-tool-card'
import { CopilotActionResult } from './copilot-action-result'
import { CopilotContextPreview } from './copilot-context-preview'
import { CopilotFeatureCard } from './copilot-feature-card'
import { CopilotFeatureList } from './copilot-feature-list'
import { CopilotMemoryEntries } from './copilot-memory-entries'
import { CopilotMiniTree } from './copilot-mini-tree'
import { CopilotNotesList } from './copilot-notes-list'
import { CopilotProjectSummary } from './copilot-project-summary'
import { CopilotSearchResults } from './copilot-search-results'
import { CopilotWriteConfirm } from './copilot-write-confirm'
import type {
  CreateFeatureResult,
  DeleteFeatureResult,
  GenerateDescriptionResult,
  GetBranchResult,
  GetFeatureResult,
  GetMemoryResult,
  GetNotesResult,
  GetProjectSummaryResult,
  ListFeaturesResult,
  SearchFeaturesResult,
  UpdateFeatureResult,
  AddNoteResult,
  SaveMemoryResult,
} from './tool-result.types'

interface CopilotToolResultRendererProps {
  toolName: string
  result: { name: string; result: unknown; success: boolean }
}

export function CopilotToolResultRenderer({ toolName, result }: CopilotToolResultRendererProps) {
  if (!result.success || !result.result) {
    return <CopilotToolCard toolName={toolName} result={result} />
  }

  switch (toolName) {
    // --- Read tools ---
    case 'get_branch':
      return <CopilotMiniTree data={result.result as GetBranchResult} />
    case 'get_feature':
      return <CopilotFeatureCard data={result.result as GetFeatureResult} />
    case 'get_project_summary':
      return <CopilotProjectSummary data={result.result as GetProjectSummaryResult} />
    case 'search_features':
      return <CopilotSearchResults data={result.result as SearchFeaturesResult} />
    case 'list_features':
      return <CopilotFeatureList data={result.result as ListFeaturesResult} />
    case 'generate_description':
      return <CopilotContextPreview data={result.result as GenerateDescriptionResult} />
    case 'get_memory':
      return <CopilotMemoryEntries data={result.result as GetMemoryResult} />
    case 'get_notes':
      return <CopilotNotesList data={result.result as GetNotesResult} />

    // --- Write tools ---
    case 'create_feature':
      return <CopilotActionResult action="create" data={result.result as CreateFeatureResult} />
    case 'update_feature':
      return <CopilotActionResult action="update" data={result.result as UpdateFeatureResult} />
    case 'delete_feature':
      return <CopilotActionResult action="delete" data={result.result as DeleteFeatureResult} />
    case 'save_memory':
      return <CopilotWriteConfirm type="memory" data={result.result as SaveMemoryResult} />
    case 'add_note':
      return <CopilotWriteConfirm type="note" data={result.result as AddNoteResult} />

    default:
      return <CopilotToolCard toolName={toolName} result={result} />
  }
}
