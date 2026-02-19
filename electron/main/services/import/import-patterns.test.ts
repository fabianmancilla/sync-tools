/**
 * Tests for import-patterns - Column detection patterns and utility functions
 */
import { describe, it, expect } from 'vitest'
import {
  normalizeColumnName,
  matchesPattern,
  detectColumnMapping,
  hasOnlyNumericValues,
  hasTechnicalValues,
  NAME_PATTERNS,
  DESCRIPTION_PATTERNS,
  KEYWORDS_PATTERNS,
  FILE_PATTERNS_PATTERNS,
  NATURE_PATTERNS,
  CLASSIFIER_PATTERNS,
  METADATA_PATTERNS,
  IGNORE_PATTERNS,
} from '@shared/constants/import-patterns'

describe('normalizeColumnName', () => {
  it('convierte a minúsculas', () => {
    expect(normalizeColumnName('Feature')).toBe('feature')
    expect(normalizeColumnName('NAME')).toBe('name')
  })

  it('remueve guiones bajos', () => {
    expect(normalizeColumnName('feature_name')).toBe('featurename')
    expect(normalizeColumnName('created_at')).toBe('createdat')
  })

  it('remueve guiones', () => {
    expect(normalizeColumnName('feature-name')).toBe('featurename')
    expect(normalizeColumnName('due-date')).toBe('duedate')
  })

  it('remueve espacios', () => {
    expect(normalizeColumnName('Feature Name')).toBe('featurename')
    expect(normalizeColumnName('  spaced  ')).toBe('spaced')
  })

  it('combina todas las transformaciones', () => {
    expect(normalizeColumnName('Feature_Name-Test Value')).toBe('featurenametestvalue')
  })
})

describe('matchesPattern', () => {
  it('match exacto con NAME_PATTERNS', () => {
    expect(matchesPattern('name', NAME_PATTERNS)).toBe(true)
    expect(matchesPattern('nombre', NAME_PATTERNS)).toBe(true)
    expect(matchesPattern('feature', NAME_PATTERNS)).toBe(true)
  })

  it('match por palabra con NAME_PATTERNS', () => {
    expect(matchesPattern('feature_name', NAME_PATTERNS)).toBe(true)
    expect(matchesPattern('task_name', NAME_PATTERNS)).toBe(true)
  })

  it('no matchea por substring corto (evita colisiones)', () => {
    // "keywords" NO debe matchear IGNORE por contener "key" (3 chars < 4)
    expect(matchesPattern('keywords', IGNORE_PATTERNS)).toBe(false)
    // "prioridad" NO debe matchear IGNORE por contener "id" (2 chars < 4)
    expect(matchesPattern('prioridad', IGNORE_PATTERNS)).toBe(false)
  })

  it('match con normalización (mayúsculas, espacios)', () => {
    expect(matchesPattern('Feature Name', NAME_PATTERNS)).toBe(true)
    expect(matchesPattern('NOMBRE', NAME_PATTERNS)).toBe(true)
  })

  it('retorna false si no hay match', () => {
    expect(matchesPattern('xyz123', NAME_PATTERNS)).toBe(false)
    expect(matchesPattern('random', NAME_PATTERNS)).toBe(false)
  })

  it('match de NATURE_PATTERNS', () => {
    expect(matchesPattern('nature', NATURE_PATTERNS)).toBe(true)
    expect(matchesPattern('naturaleza', NATURE_PATTERNS)).toBe(true)
    expect(matchesPattern('node_nature', NATURE_PATTERNS)).toBe(true)
    expect(matchesPattern('tipo_elemento', NATURE_PATTERNS)).toBe(true)
    expect(matchesPattern('tipoNodo', NATURE_PATTERNS)).toBe(true)
  })

  it('match de CLASSIFIER_PATTERNS', () => {
    expect(matchesPattern('module', CLASSIFIER_PATTERNS)).toBe(true)
    expect(matchesPattern('modulo', CLASSIFIER_PATTERNS)).toBe(true)
    expect(matchesPattern('epic', CLASSIFIER_PATTERNS)).toBe(true)
  })

  it('match de METADATA_PATTERNS', () => {
    expect(matchesPattern('priority', METADATA_PATTERNS)).toBe(true)
    expect(matchesPattern('prioridad', METADATA_PATTERNS)).toBe(true)
    expect(matchesPattern('sprint', METADATA_PATTERNS)).toBe(true)
    expect(matchesPattern('estimate', METADATA_PATTERNS)).toBe(true)
  })

  it('match de IGNORE_PATTERNS', () => {
    expect(matchesPattern('id', IGNORE_PATTERNS)).toBe(true)
    expect(matchesPattern('created_at', IGNORE_PATTERNS)).toBe(true)
    expect(matchesPattern('uuid', IGNORE_PATTERNS)).toBe(true)
  })
})

describe('detectColumnMapping', () => {
  describe('prioridad de detección', () => {
    it('detecta ignore con máxima prioridad', () => {
      const result = detectColumnMapping('id')
      expect(result).toEqual({ target: 'ignore', confidence: 1.0 })
    })

    it('detecta ignore para timestamps', () => {
      const result = detectColumnMapping('created_at')
      expect(result).toEqual({ target: 'ignore', confidence: 1.0 })
    })

    it('detecta name', () => {
      expect(detectColumnMapping('name')).toEqual({ target: 'name', confidence: 1.0 })
      expect(detectColumnMapping('nombre')).toEqual({ target: 'name', confidence: 1.0 })
    })

    it('detecta description', () => {
      expect(detectColumnMapping('description')).toEqual({ target: 'description', confidence: 1.0 })
      expect(detectColumnMapping('descripcion')).toEqual({ target: 'description', confidence: 1.0 })
    })

    it('detecta keywords', () => {
      // "keywords" tiene match exacto en KEYWORDS_PATTERNS → gana sobre IGNORE "key"
      expect(detectColumnMapping('keywords')).toEqual({ target: 'keywords', confidence: 1.0 })
      expect(detectColumnMapping('tags')).toEqual({ target: 'keywords', confidence: 1.0 })
      expect(detectColumnMapping('etiquetas')).toEqual({ target: 'keywords', confidence: 1.0 })
    })

    it('detecta patterns', () => {
      expect(detectColumnMapping('patterns')).toEqual({ target: 'patterns', confidence: 1.0 })
      expect(detectColumnMapping('patrones')).toEqual({ target: 'patterns', confidence: 1.0 })
    })

    it('detecta nature', () => {
      expect(detectColumnMapping('nature')).toEqual({ target: 'nature', confidence: 1.0 })
      expect(detectColumnMapping('naturaleza')).toEqual({ target: 'nature', confidence: 1.0 })
    })

    it('detecta metadata', () => {
      expect(detectColumnMapping('priority')).toEqual({ target: 'metadata', confidence: 1.0 })
      expect(detectColumnMapping('status')).toEqual({ target: 'metadata', confidence: 1.0 })
      expect(detectColumnMapping('sprint')).toEqual({ target: 'metadata', confidence: 1.0 })
    })

    it('detecta classifier', () => {
      expect(detectColumnMapping('module')).toEqual({ target: 'classifier', confidence: 1.0 })
      expect(detectColumnMapping('epic')).toEqual({ target: 'classifier', confidence: 1.0 })
    })

    it('retorna null para columnas desconocidas', () => {
      expect(detectColumnMapping('random_column')).toBeNull()
      expect(detectColumnMapping('xyz')).toBeNull()
    })
  })

  describe('confianza por match exacto vs substring', () => {
    it('match exacto de name da confianza 1.0', () => {
      expect(detectColumnMapping('name')!.confidence).toBe(1.0)
    })

    it('match exacto de featurename da confianza 1.0', () => {
      // "featurename" es un patrón exacto en NAME_PATTERNS
      expect(detectColumnMapping('featurename')!.confidence).toBe(1.0)
    })

    it('match fuzzy (por palabra) da confianza menor', () => {
      // "my_name" → palabra "name" matchea NAME_PATTERNS → fuzzy confidence 0.85
      expect(detectColumnMapping('my_name')!.confidence).toBe(0.85)
      expect(detectColumnMapping('my_name')!.target).toBe('name')
    })

    it('match exacto de classifier da confianza 1.0', () => {
      expect(detectColumnMapping('module')!.confidence).toBe(1.0)
    })
  })

  describe('columnas en español', () => {
    it('detecta columnas de nombre en español', () => {
      expect(detectColumnMapping('titulo')?.target).toBe('name')
      expect(detectColumnMapping('elemento')?.target).toBe('name')
    })

    it('detecta columnas de metadata en español', () => {
      // "prioridad" tiene match exacto en METADATA_PATTERNS → ya no colisiona con IGNORE "id"
      expect(detectColumnMapping('prioridad')).toEqual({ target: 'metadata', confidence: 1.0 })
      expect(detectColumnMapping('estimado')?.target).toBe('metadata')
      expect(detectColumnMapping('sprint')?.target).toBe('metadata')
    })

    it('detecta columnas de nature en español', () => {
      expect(detectColumnMapping('tipo_nodo')?.target).toBe('nature')
      // "tipo_elemento" tiene match exacto en NATURE_PATTERNS → gana sobre NAME "elemento"
      expect(detectColumnMapping('tipo_elemento')?.target).toBe('nature')
      expect(detectColumnMapping('naturaleza')?.target).toBe('nature')
    })
  })
})

describe('hasOnlyNumericValues', () => {
  it('retorna true para valores numéricos puros', () => {
    expect(hasOnlyNumericValues(['1', '2', '3'])).toBe(true)
  })

  it('retorna true para decimales', () => {
    expect(hasOnlyNumericValues(['1.5', '2.0', '3.14'])).toBe(true)
  })

  it('retorna true para mezcla de numéricos y vacíos', () => {
    expect(hasOnlyNumericValues(['1', '', '3'])).toBe(true)
  })

  it('retorna false para valores mixtos', () => {
    expect(hasOnlyNumericValues(['1', 'abc', '3'])).toBe(false)
  })

  it('retorna false para array vacío', () => {
    expect(hasOnlyNumericValues([])).toBe(false)
  })

  it('retorna true para solo strings vacíos', () => {
    expect(hasOnlyNumericValues(['', ''])).toBe(true)
  })
})

describe('hasTechnicalValues', () => {
  it('retorna true cuando hay suficientes valores técnicos', () => {
    expect(hasTechnicalValues(['frontend', 'backend', 'api'])).toBe(true)
  })

  it('retorna false con menos de 2 valores técnicos', () => {
    expect(hasTechnicalValues(['frontend'])).toBe(false)
  })

  it('retorna false para array vacío', () => {
    expect(hasTechnicalValues([])).toBe(false)
  })

  it('retorna false para solo strings vacíos', () => {
    expect(hasTechnicalValues(['', '', ''])).toBe(false)
  })

  it('detecta valores técnicos case-insensitive', () => {
    expect(hasTechnicalValues(['Frontend', 'Backend', 'API'])).toBe(true)
  })

  it('respeta umbral del 30% mínimo', () => {
    // 2 técnicos de 10 = 20%, y ceil(10*0.3)=3, así que necesita >= 3
    const samples = ['frontend', 'backend', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
    expect(hasTechnicalValues(samples)).toBe(false)
  })

  it('retorna true cuando 30% son técnicos con suficiente cantidad', () => {
    // 3 técnicos de 6 = 50%, ceil(6*0.3)=2, max(2,2)=2, 3>=2 = true
    const samples = ['frontend', 'backend', 'api', 'ventas', 'rrhh', 'legal']
    expect(hasTechnicalValues(samples)).toBe(true)
  })
})
