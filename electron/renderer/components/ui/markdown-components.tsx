import type { Components } from 'react-markdown'
import { MermaidBlock } from './mermaid-block'

/**
 * Custom react-markdown components shared between CopilotMessage and CommentItem.
 * Overrides <pre> to detect ```mermaid fenced blocks and render them as SVG diagrams.
 */
export const markdownComponents: Components = {
  pre({ children, node, ...props }) {
    // Detect <pre><code className="language-mermaid">...</code></pre> in the HAST tree
    if (
      node &&
      node.children?.length === 1 &&
      node.children[0].type === 'element' &&
      node.children[0].tagName === 'code'
    ) {
      const codeNode = node.children[0]
      const classNames = codeNode.properties?.className as string[] | undefined

      if (classNames?.some((c) => c === 'language-mermaid')) {
        const text =
          codeNode.children
            ?.filter((c): c is { type: 'text'; value: string } => c.type === 'text')
            .map((c) => c.value)
            .join('') || ''

        if (text.trim()) {
          return <MermaidBlock chart={text} />
        }
      }
    }

    return <pre {...props}>{children}</pre>
  },
}
