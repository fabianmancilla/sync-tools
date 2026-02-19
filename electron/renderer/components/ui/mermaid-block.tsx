import { useState, useEffect, useId } from 'react'
import { AlertTriangle } from 'lucide-react'

// Lazy-loaded mermaid module (~2MB, only loaded when first diagram appears)
let mermaidPromise: Promise<typeof import('mermaid')> | null = null

function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid')
  }
  return mermaidPromise
}

function isDarkMode(): boolean {
  return document.documentElement.classList.contains('dark')
}

interface MermaidBlockProps {
  chart: string
}

export function MermaidBlock({ chart }: MermaidBlockProps) {
  const [svg, setSvg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const uniqueId = useId().replace(/:/g, '-')

  useEffect(() => {
    let cancelled = false

    async function render() {
      try {
        const { default: mermaid } = await loadMermaid()

        mermaid.initialize({
          startOnLoad: false,
          theme: isDarkMode() ? 'dark' : 'default',
          flowchart: { padding: 8, nodeSpacing: 30, rankSpacing: 30 },
          sequence: { actorMargin: 30, messageFontSize: 12 },
          fontSize: 12,
          securityLevel: 'strict',
        })

        const { svg: rendered } = await mermaid.render(`mermaid${uniqueId}`, chart.trim())

        if (!cancelled) {
          setSvg(rendered)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error al renderizar diagrama')
          setSvg(null)
        }
      }
    }

    render()
    return () => {
      cancelled = true
    }
  }, [chart, uniqueId])

  if (error) {
    return (
      <div className="mermaid-error">
        <div className="flex items-center gap-1.5 text-xs text-amber-500 mb-1">
          <AlertTriangle className="w-3 h-3" />
          <span>Diagrama inv\u00e1lido</span>
        </div>
        <pre className="bg-muted rounded-md p-2 overflow-x-auto">
          <code className="text-xs font-mono">{chart}</code>
        </pre>
      </div>
    )
  }

  if (!svg) {
    return (
      <div className="flex items-center justify-center p-4 bg-muted/50 rounded-md my-2">
        <span className="text-xs text-muted-foreground">Renderizando diagrama...</span>
      </div>
    )
  }

  return <div className="mermaid-container" dangerouslySetInnerHTML={{ __html: svg }} />
}
