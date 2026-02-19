/**
 * FeatureKeywordsService - Genera keywords y patterns para features
 *
 * Usa IA cuando está disponible, con fallback heurístico.
 * Las keywords se usan para mapear commits a features automáticamente.
 */

import { getAIService } from './ai/ai.service'
import { CsvAnalyzerService } from './ai/csv-analyzer.service'
import type {
  KeywordsGenerationParams,
  KeywordsGenerationResult,
} from '../../../shared/types/feature.types'

const STOPWORDS_ES = [
  'de',
  'del',
  'la',
  'las',
  'el',
  'los',
  'un',
  'una',
  'unos',
  'unas',
  'en',
  'con',
  'por',
  'para',
  'sin',
  'sobre',
  'entre',
  'hacia',
  'y',
  'o',
  'ni',
  'que',
  'como',
  'se',
  'su',
  'sus',
  'al',
  'es',
]

const STOPWORDS_EN = [
  'the',
  'a',
  'an',
  'of',
  'in',
  'on',
  'at',
  'to',
  'for',
  'with',
  'and',
  'or',
  'but',
  'is',
  'are',
  'was',
  'be',
  'by',
  'as',
  'it',
]

const ALL_STOPWORDS = new Set([...STOPWORDS_ES, ...STOPWORDS_EN])

export class FeatureKeywordsService {
  static async generate(params: KeywordsGenerationParams): Promise<KeywordsGenerationResult> {
    const aiService = getAIService()
    let isAvailable = false

    try {
      isAvailable = await aiService.isAvailable()
    } catch {
      // IA not configured
    }

    if (!isAvailable) {
      return this.generateHeuristic(params)
    }

    try {
      const prompt = this.buildPrompt(params)
      const response = await aiService.complete(prompt, {
        timeout: 30000,
        temperature: 0.3,
      })

      if (!response.success || !response.content) {
        return this.generateHeuristic(params)
      }

      const parsed = CsvAnalyzerService.extractJSON(response.content)

      if (!parsed || !Array.isArray(parsed.keywords) || parsed.keywords.length === 0) {
        return this.generateHeuristic(params)
      }

      return {
        keywords: parsed.keywords
          .map((k: unknown) => String(k).toLowerCase().trim())
          .filter(Boolean),
        patterns: Array.isArray(parsed.patterns)
          ? parsed.patterns.map((p: unknown) => String(p).trim()).filter(Boolean)
          : [],
        reasoning: parsed.reasoning || undefined,
      }
    } catch (err) {
      console.error('[FeatureKeywords] IA error, using heuristic:', err)
      return this.generateHeuristic(params)
    }
  }

  static generateHeuristic(params: KeywordsGenerationParams): KeywordsGenerationResult {
    const tokens = new Set<string>()

    // Tokenize name
    const nameTokens = params.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // remove accents
      .split(/[\s_\-/(),.]+/)
      .filter((w) => w.length > 2 && !ALL_STOPWORDS.has(w))

    for (const t of nameTokens) {
      tokens.add(t)
    }

    // Add full name as kebab-case (useful for branch names, file paths)
    const kebab = params.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '')
    if (kebab.length > 2) {
      tokens.add(kebab)
    }

    // Tokenize description
    if (params.description) {
      const descTokens = params.description
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .split(/[\s_\-/(),.]+/)
        .filter((w) => w.length > 3 && !ALL_STOPWORDS.has(w))

      for (const t of descTokens.slice(0, 5)) {
        tokens.add(t)
      }
    }

    const keywords = Array.from(tokens).slice(0, 8)

    return {
      keywords: keywords.length > 0 ? keywords : [params.name.toLowerCase()],
      patterns: [],
      reasoning: undefined,
    }
  }

  private static buildPrompt(params: KeywordsGenerationParams): string {
    const lines: string[] = [
      'Genera keywords y patterns regex para identificar commits Git relacionados con este elemento de un mapa de proyecto.',
      '',
      `Nombre: ${params.name}`,
    ]

    if (params.description) {
      lines.push(`Descripción: ${params.description}`)
    }
    if (params.nature) {
      lines.push(`Naturaleza: ${params.nature}`)
    }
    if (params.parentName) {
      lines.push(`Elemento padre: ${params.parentName}`)
    }

    lines.push(
      '',
      'Reglas:',
      '- Keywords: 3-8 palabras que aparecerían en mensajes de commit (en inglés preferentemente, incluir variantes en español si son relevantes)',
      '- Patterns: 0-3 expresiones regulares para conventional commits (ej: "feat\\\\(auth\\\\):", "fix\\\\(login\\\\):")',
      '- Incluir términos técnicos relacionados (nombres de archivos, módulos, componentes)',
      '- NO incluir palabras genéricas como "fix", "update", "add" solas',
      '',
      'Responde SOLO con JSON válido:',
      '{"keywords": ["term1", "term2"], "patterns": ["pattern1"], "reasoning": "explicación breve"}'
    )

    return lines.join('\n')
  }
}
