import JSON5 from 'json5'

/**
 * Encuentra el } que cierra el { en la posición dada, respetando strings y anidamiento.
 */
function findMatchingBrace(content: string, start: number): number {
  let depth = 0
  let inString = false
  let escapeNext = false

  for (let i = start; i < content.length; i++) {
    const ch = content[i]

    if (escapeNext) {
      escapeNext = false
      continue
    }

    if (ch === '\\' && inString) {
      escapeNext = true
      continue
    }

    if (ch === '"') {
      inString = !inString
      continue
    }

    if (inString) continue

    if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) return i
    }
  }

  return -1
}

/**
 * Repara errores comunes que los LLMs generan en JSON:
 * - Comentarios de línea (//)
 * - Trailing commas
 * - Caracteres de control
 * - Ellipsis en arrays/objetos
 * - Python booleans (True/False/None)
 * - Newlines dentro de strings
 */
export function repairJSON(json: string): string {
  let result = json
  // Quitar comentarios de línea (// ...) que no estén dentro de strings
  result = result.replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*/g, (match, str) => str ?? '')
  // Quitar trailing commas antes de ] o }
  result = result.replace(/,\s*([\]}])/g, '$1')
  // Quitar caracteres de control (excepto \n \r \t)
  result = result.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
  // Quitar ellipsis en arrays/objetos (... o …)
  result = result.replace(/,\s*\.{3}\s*([\]}])/g, '$1')
  result = result.replace(/,\s*\u2026\s*([\]}])/g, '$1')
  // Reemplazar Python booleans/None
  result = result.replace(/("(?:[^"\\]|\\.)*")|\bTrue\b/g, (match, str) => str ?? 'true')
  result = result.replace(/("(?:[^"\\]|\\.)*")|\bFalse\b/g, (match, str) => str ?? 'false')
  result = result.replace(/("(?:[^"\\]|\\.)*")|\bNone\b/g, (match, str) => str ?? 'null')
  // Escapar newlines dentro de strings JSON
  result = result.replace(/"(?:[^"\\]|\\.)*"/g, (match) => {
    return match.replace(/\n/g, '\\n').replace(/\r/g, '\\r')
  })
  return result
}

/**
 * Extrae y parsea JSON de respuestas de LLMs, tolerando:
 * - Bloques markdown ```json ... ```
 * - Texto extra antes/después del JSON
 * - Errores comunes (trailing commas, comentarios, Python booleans)
 * - Fallback a json5 para JSON "relajado"
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function extractJSON(raw: string): any {
  let content = raw.trim()

  // 1. Quitar bloques markdown ```json ... ```
  const codeBlockMatch = content.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/)
  if (codeBlockMatch) {
    content = codeBlockMatch[1].trim()
  }

  // 2. Extraer JSON usando matching de braces
  const firstBrace = content.indexOf('{')
  if (firstBrace !== -1) {
    const matchEnd = findMatchingBrace(content, firstBrace)
    if (matchEnd !== -1) {
      content = content.substring(firstBrace, matchEnd + 1)
    } else {
      // Fallback al último } si no se pudo matchear
      const lastBrace = content.lastIndexOf('}')
      if (lastBrace > firstBrace) {
        content = content.substring(firstBrace, lastBrace + 1)
      }
    }
  }

  // 3. Intentar parsear directamente
  try {
    return JSON.parse(content)
  } catch {
    // 4. Reparar errores comunes de LLMs y reintentar
    const repaired = repairJSON(content)
    try {
      return JSON.parse(repaired)
    } catch {
      // 5. Fallback con json5 (parsea JSON relajado)
      try {
        return JSON5.parse(repaired)
      } catch (e) {
        throw new Error(
          `JSON inválido en respuesta de IA (${raw.length} chars): ${e instanceof Error ? e.message : String(e)}`
        )
      }
    }
  }
}
