import { memo } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { User, Bot } from 'lucide-react'
import { cn } from '../../lib/utils'
import { markdownComponents } from '../ui/markdown-components'
import type { CopilotMessage as CopilotMessageType } from '../../../../shared/types/copilot.types'

const ALLOWED_ELEMENTS = [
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
]

const ALLOWED_SET = new Set(ALLOWED_ELEMENTS)

/** Strip internal XML tags from LLM output (complete blocks + incomplete streaming tails) */
function stripInternalTags(text: string): string {
  let cleaned = text
  // Remove complete <tag>...</tag> blocks for all internal tags
  for (const tag of ['thinking', 'tool_call', 'suggestions', 'plan']) {
    cleaned = cleaned.replace(new RegExp(`<${tag}>[\\s\\S]*?<\\/${tag}>`, 'g'), '')
  }
  // Remove incomplete opening tags at end (streaming — closing tag hasn't arrived yet)
  cleaned = cleaned.replace(/<(?:thinking|tool_call|suggestions|plan)>[\s\S]*$/g, '')
  return cleaned.trim()
}

/** Strip non-HTML XML tags that LLMs generate spontaneously (e.g. <resumen>, <analysis>) — keeps content */
function stripNonHtmlTags(text: string): string {
  // Strip matched pairs: <tag>content</tag> → keep content only
  let cleaned = text.replace(/<(\w+)>([\s\S]*?)<\/\1>/g, (match, tag, content) => {
    return ALLOWED_SET.has(tag.toLowerCase()) ? match : content
  })
  // Strip orphan opening/closing tags
  cleaned = cleaned.replace(/<\/?(\w+)>/g, (match, tag) => {
    return ALLOWED_SET.has(tag.toLowerCase()) ? match : ''
  })
  return cleaned.trim()
}

interface CopilotMessageProps {
  message?: CopilotMessageType
  streamingContent?: string
  isStreaming?: boolean
}

export const CopilotMessage = memo(function CopilotMessage({
  message,
  streamingContent,
  isStreaming,
}: CopilotMessageProps) {
  const role = message?.role || 'assistant'
  const content = stripNonHtmlTags(stripInternalTags(streamingContent || message?.content || ''))
  const isUser = role === 'user'

  if (!content) return null

  return (
    <div className={cn('flex gap-3 mb-2', isUser ? 'flex-row-reverse' : 'flex-row')}>
      <div
        className={cn(
          'flex items-center justify-center w-8 h-8 rounded-xl shrink-0 mt-1 shadow-sm border transition-all duration-300',
          isUser
            ? 'bg-primary/10 border-primary/20 text-primary shadow-glow-sm'
            : 'bg-card border-border/50 text-muted-foreground'
        )}
      >
        {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4 text-primary" />}
      </div>

      <div
        className={cn(
          'px-4 py-3 text-sm max-w-[85%] min-w-0 shadow-sm border transition-all duration-300',
          isUser
            ? 'bg-primary text-primary-foreground border-primary/20 bubble-user'
            : 'bg-card border-border/50 text-foreground/90 bubble-bot'
        )}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap break-words leading-relaxed">{content}</p>
        ) : (
          <div className="copilot-prose break-words">
            <Markdown
              remarkPlugins={[remarkGfm]}
              allowedElements={ALLOWED_ELEMENTS}
              components={markdownComponents}
            >
              {content}
            </Markdown>
            {isStreaming && (
              <span className="inline-block w-2 h-4 ml-1.5 bg-primary/40 animate-pulse align-text-bottom rounded-full" />
            )}
          </div>
        )}
      </div>
    </div>
  )
})
