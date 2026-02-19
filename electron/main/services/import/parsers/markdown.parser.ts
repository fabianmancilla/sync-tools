import * as fs from 'fs'
import type { ParsedFeature, ParseResult } from '@shared/types'

interface MarkdownSection {
  title: string
  content: string
  level: number
}

export function parseMarkdownFile(filePath: string): ParseResult {
  const warnings: string[] = []
  const errors: string[] = []
  const features: ParsedFeature[] = []

  try {
    const content = fs.readFileSync(filePath, 'utf-8')
    const sections = extractSections(content)

    if (sections.length === 0) {
      return {
        success: false,
        features: [],
        warnings: [],
        errors: ['No se encontraron secciones ## en el documento'],
        sourceInfo: {
          type: 'markdown',
          path: filePath,
          parsedAt: new Date().toISOString(),
        },
      }
    }

    for (const section of sections) {
      const name = section.title.trim()
      if (name === '') continue

      // Extraer keywords si hay línea "Keywords: ..." o "Tags: ..."
      const keywordsMatch = section.content.match(/(?:keywords|tags|palabras clave):\s*(.+)/i)
      let keywords: string[] = []

      if (keywordsMatch) {
        keywords = keywordsMatch[1]
          .split(/[,;]/)
          .map((k) => k.trim())
          .filter((k) => k !== '')
      }

      if (keywords.length === 0) {
        keywords = generateKeywordsFromName(name)
        warnings.push(`"${name}": Sin keywords explícitos, generados desde nombre`)
      }

      // Descripción = contenido sin la línea de keywords
      let description = section.content
        .replace(/(?:keywords|tags|palabras clave):\s*.+/gi, '')
        .trim()

      // Limpiar bullets y formato markdown básico
      description = cleanMarkdownContent(description)

      features.push({
        name,
        description,
        keywords,
        source: `Markdown: ## ${name}`,
      })
    }

    return {
      success: features.length > 0,
      features,
      warnings,
      errors,
      sourceInfo: {
        type: 'markdown',
        path: filePath,
        parsedAt: new Date().toISOString(),
      },
    }
  } catch (err) {
    return {
      success: false,
      features: [],
      warnings: [],
      errors: [
        `Error leyendo archivo: ${err instanceof Error ? err.message : 'Error desconocido'}`,
      ],
      sourceInfo: {
        type: 'markdown',
        path: filePath,
        parsedAt: new Date().toISOString(),
      },
    }
  }
}

function extractSections(content: string): MarkdownSection[] {
  const sections: MarkdownSection[] = []
  const lines = content.split(/\r?\n/)

  let currentSection: MarkdownSection | null = null

  for (const line of lines) {
    // Detectar headers ## (nivel 2) - usamos ## como features
    const headerMatch = line.match(/^(#{2})\s+(.+)$/)

    if (headerMatch) {
      // Guardar sección anterior si existe
      if (currentSection) {
        sections.push(currentSection)
      }

      currentSection = {
        title: headerMatch[2].trim(),
        content: '',
        level: headerMatch[1].length,
      }
    } else if (currentSection) {
      // Ignorar headers de nivel 1 (#) y 3+ (###) dentro del contenido
      if (!line.match(/^#{1,3}\s/)) {
        currentSection.content += line + '\n'
      }
    }
  }

  // Guardar última sección
  if (currentSection) {
    sections.push(currentSection)
  }

  return sections
}

function cleanMarkdownContent(content: string): string {
  return content
    .replace(/^\s*[-*+]\s+/gm, '') // quitar bullets
    .replace(/\*\*(.+?)\*\*/g, '$1') // quitar bold
    .replace(/\*(.+?)\*/g, '$1') // quitar italic
    .replace(/`(.+?)`/g, '$1') // quitar inline code
    .replace(/\[(.+?)\]\(.+?\)/g, '$1') // convertir links a texto
    .replace(/\n{3,}/g, '\n\n') // reducir líneas vacías múltiples
    .trim()
}

function generateKeywordsFromName(name: string): string[] {
  const words = name
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[-_]/g, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2)

  return [...new Set(words)]
}
