/**
 * Tests para NatureInferenceService - Inferencia de naturaleza de elementos
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NatureInferenceService } from './nature-inference.service'
import type { ParsedFeature } from '@shared/types'

// Mock AI service
vi.mock('../ai/ai.service', () => ({
  getAIService: vi.fn(() => ({
    isAvailable: vi.fn(() => Promise.resolve(false)),
    complete: vi.fn(),
  })),
}))

vi.mock('../ai/csv-analyzer.service', () => ({
  CsvAnalyzerService: {
    extractJSON: vi.fn((text: string) => JSON.parse(text)),
  },
}))

function makeFeature(name: string, description = '', nature?: string): ParsedFeature {
  return {
    name,
    description,
    keywords: [],
    source: 'test.csv',
    ...(nature ? { nature: nature as ParsedFeature['nature'] } : {}),
  }
}

describe('NatureInferenceService', () => {
  describe('inferByHeuristic', () => {
    describe('verbos infinitivos → acción', () => {
      it('detecta verbos en español al inicio', () => {
        expect(NatureInferenceService.inferByHeuristic('Crear usuario')).toMatchObject({
          nature: 'accion',
          confidence: 0.85,
        })
        expect(NatureInferenceService.inferByHeuristic('Validar email')).toMatchObject({
          nature: 'accion',
        })
        expect(NatureInferenceService.inferByHeuristic('Enviar notificación')).toMatchObject({
          nature: 'accion',
        })
      })

      it('detecta verbos en inglés al inicio', () => {
        expect(NatureInferenceService.inferByHeuristic('Create user')).toMatchObject({
          nature: 'accion',
        })
        expect(NatureInferenceService.inferByHeuristic('Submit form')).toMatchObject({
          nature: 'accion',
        })
        expect(NatureInferenceService.inferByHeuristic('Delete record')).toMatchObject({
          nature: 'accion',
        })
      })

      it('NO detecta verbos en medio del nombre', () => {
        // "Auto-crear" empieza con "auto", no con un verbo
        const result = NatureInferenceService.inferByHeuristic('Auto-crear cosas')
        // No debería ser acción por verbo al inicio (auto no es verbo)
        expect(result?.nature !== 'accion' || result === null).toBe(true)
      })
    })

    describe('keywords → naturaleza específica', () => {
      it('detecta pantalla', () => {
        expect(NatureInferenceService.inferByHeuristic('Login page')).toMatchObject({
          nature: 'pantalla',
        })
        expect(NatureInferenceService.inferByHeuristic('Dashboard principal')).toMatchObject({
          nature: 'pantalla',
        })
        expect(NatureInferenceService.inferByHeuristic('Formulario de registro')).toMatchObject({
          nature: 'pantalla',
        })
        expect(NatureInferenceService.inferByHeuristic('Modal de confirmación')).toMatchObject({
          nature: 'pantalla',
        })
      })

      it('detecta flujo', () => {
        expect(NatureInferenceService.inferByHeuristic('Flujo de compra')).toMatchObject({
          nature: 'flujo',
        })
        expect(NatureInferenceService.inferByHeuristic('Proceso de aprobación')).toMatchObject({
          nature: 'flujo',
        })
        expect(NatureInferenceService.inferByHeuristic('Checkout workflow')).toMatchObject({
          nature: 'flujo',
        })
        expect(NatureInferenceService.inferByHeuristic('Onboarding')).toMatchObject({
          nature: 'flujo',
        })
      })

      it('detecta estado', () => {
        expect(NatureInferenceService.inferByHeuristic('Estado activo')).toMatchObject({
          nature: 'estado',
        })
        expect(NatureInferenceService.inferByHeuristic('Status pendiente')).toMatchObject({
          nature: 'estado',
        })
        expect(NatureInferenceService.inferByHeuristic('Transición a completado')).toMatchObject({
          nature: 'estado',
        })
      })

      it('detecta regla', () => {
        expect(NatureInferenceService.inferByHeuristic('Regla de contraseña')).toMatchObject({
          nature: 'regla',
        })
        expect(NatureInferenceService.inferByHeuristic('Validación de email')).toMatchObject({
          nature: 'regla',
        })
        expect(NatureInferenceService.inferByHeuristic('Política de acceso')).toMatchObject({
          nature: 'regla',
        })
        expect(NatureInferenceService.inferByHeuristic('Permiso admin')).toMatchObject({
          nature: 'regla',
        })
      })

      it('detecta componente', () => {
        expect(NatureInferenceService.inferByHeuristic('Sidebar lateral')).toMatchObject({
          nature: 'componente',
        })
        expect(NatureInferenceService.inferByHeuristic('Navbar')).toMatchObject({
          nature: 'componente',
        })
        expect(NatureInferenceService.inferByHeuristic('Botón principal')).toMatchObject({
          nature: 'componente',
        })
      })
    })

    describe('keywords en descripción', () => {
      it('infiere por descripción con confianza menor', () => {
        const result = NatureInferenceService.inferByHeuristic(
          'Área principal',
          'Esta es la pantalla principal del sistema'
        )
        expect(result).toMatchObject({
          nature: 'pantalla',
          confidence: 0.6,
        })
      })

      it('nombre tiene prioridad sobre descripción', () => {
        // "Formulario" en nombre → pantalla (0.75), aunque la descripción tenga "flujo"
        const result = NatureInferenceService.inferByHeuristic(
          'Formulario de pago',
          'Parte del flujo de checkout'
        )
        expect(result).toMatchObject({
          nature: 'pantalla', // keyword "formulario" en nombre gana
          confidence: 0.75,
        })
      })
    })

    describe('prioridad entre naturalezas', () => {
      it('pantalla tiene prioridad sobre componente', () => {
        // "Dashboard" es keyword de pantalla y podría confundirse con componente
        const result = NatureInferenceService.inferByHeuristic('Dashboard')
        expect(result?.nature).toBe('pantalla')
      })

      it('verbo siempre gana (antes que keywords)', () => {
        // "Crear formulario" → acción (verbo al inicio), no pantalla (formulario)
        const result = NatureInferenceService.inferByHeuristic('Crear formulario')
        expect(result?.nature).toBe('accion')
      })
    })

    describe('sin match', () => {
      it('retorna null para nombres genéricos', () => {
        expect(NatureInferenceService.inferByHeuristic('Auth')).toBeNull()
        expect(NatureInferenceService.inferByHeuristic('Módulo de pagos')).toBeNull()
        expect(NatureInferenceService.inferByHeuristic('Feature XYZ')).toBeNull()
      })
    })
  })

  describe('inferNatures', () => {
    beforeEach(() => {
      vi.clearAllMocks()
    })

    it('respeta naturalezas ya establecidas', async () => {
      const features = [makeFeature('Login page', '', 'pantalla'), makeFeature('Crear usuario')]

      const result = await NatureInferenceService.inferNatures(features)

      expect(result.stats.alreadySet).toBe(1)
      expect(result.features[0].nature).toBe('pantalla')
    })

    it('aplica heurísticas para features sin naturaleza', async () => {
      const features = [
        makeFeature('Crear usuario'),
        makeFeature('Dashboard principal'),
        makeFeature('Flujo de compra'),
      ]

      const result = await NatureInferenceService.inferNatures(features)

      expect(result.features[0].nature).toBe('accion')
      expect(result.features[1].nature).toBe('pantalla')
      expect(result.features[2].nature).toBe('flujo')
      expect(result.stats.heuristicInferred).toBe(3)
    })

    it('cuenta features sin inferir como unchanged', async () => {
      const features = [makeFeature('Algo genérico'), makeFeature('Módulo Auth')]

      const result = await NatureInferenceService.inferNatures(features)

      expect(result.stats.unchanged).toBe(2)
      expect(result.stats.heuristicInferred).toBe(0)
    })

    it('no muta el array original', async () => {
      const features = [makeFeature('Crear usuario')]

      await NatureInferenceService.inferNatures(features)

      expect(features[0].nature).toBeUndefined()
    })

    it('reporta progreso via callback', async () => {
      const features = [makeFeature('Login page'), makeFeature('Crear usuario')]

      const progress: Array<{ phase: string; current: number; total: number }> = []
      await NatureInferenceService.inferNatures(features, (p) => progress.push({ ...p }))

      expect(progress.length).toBeGreaterThan(0)
      expect(progress[0].phase).toBe('heuristic')
      expect(progress[progress.length - 1].phase).toBe('complete')
    })

    it('maneja features vacías', async () => {
      const result = await NatureInferenceService.inferNatures([])

      expect(result.features).toEqual([])
      expect(result.stats.total).toBe(0)
    })

    it('mix de features con y sin naturaleza', async () => {
      const features = [
        makeFeature('Login page', '', 'pantalla'), // ya tiene
        makeFeature('Validar email'), // heurística → acción
        makeFeature('XYZ random'), // sin match
      ]

      const result = await NatureInferenceService.inferNatures(features)

      expect(result.stats.alreadySet).toBe(1)
      expect(result.stats.heuristicInferred).toBe(1)
      expect(result.stats.unchanged).toBe(1)
      expect(result.features[0].nature).toBe('pantalla')
      expect(result.features[1].nature).toBe('accion')
      expect(result.features[2].nature).toBeUndefined()
    })
  })
})
