import { statSync } from 'fs'
import { extname } from 'path'
import { nativeImage } from 'electron'
import { getAIService } from './ai/ai.service'
import { FeatureService } from './feature.service'
import { extractJSON } from '../../../shared/lib/json-utils'
import type {
  MockupAnalysisParams,
  MockupAnalysisResult,
  InferredUIElement,
} from '../../../shared/types/mockup-analysis.types'
import type { NodeNature } from '../../../shared/constants/nature.constants'
import type { AITextContent, AIImageContent } from '../../../shared/types/ai.types'

const MAX_IMAGE_SIZE = 10 * 1024 * 1024 // 10MB
const MAX_IMAGE_DIMENSION = 2048
const JPEG_QUALITY = 80

const SUPPORTED_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}

const ANALYSIS_PROMPT = `Analiza este mockup/pantalla. Identifica los elementos UI visibles y su jerarquía.

Responde SOLO con JSON válido en este formato:
{
  "elements": [
    {
      "name": "Nombre descriptivo del elemento",
      "nature": "pantalla|componente|accion|flujo|estado|regla",
      "description": "Breve descripción de qué hace",
      "children": [
        {
          "name": "Sub-elemento",
          "nature": "componente",
          "description": "Descripción"
        }
      ]
    }
  ]
}

Reglas:
- El primer nivel debe ser pantallas o secciones principales
- Botones y formularios son "accion"
- Barras de navegación, headers, cards son "componente"
- Nombres descriptivos en español
- Máximo 2 niveles de profundidad
- Máximo 15 elementos totales`

export class MockupAnalysisService {
  /**
   * Analyze a mockup image and return inferred UI elements.
   */
  static async analyze(params: MockupAnalysisParams): Promise<MockupAnalysisResult> {
    const { imagePath } = params

    try {
      const ext = extname(imagePath).toLowerCase()
      const mimeType = SUPPORTED_MIME[ext]
      if (!mimeType) {
        return {
          success: false,
          error: `Formato de imagen no soportado: ${ext}. Usa PNG, JPG, WebP o GIF.`,
        }
      }

      const aiService = getAIService()
      const available = await aiService.isAvailable()
      if (!available) {
        return { success: false, error: 'No hay proveedor de IA configurado' }
      }

      // Check vision support
      const capabilities = aiService.getProviderCapabilities()
      if (capabilities.supportsVision === false) {
        return {
          success: false,
          error:
            'El proveedor de IA configurado no soporta análisis de imágenes. Usa Gemini o un modelo con soporte de visión.',
        }
      }

      // Validate image size before reading
      const fileStat = statSync(imagePath)
      if (fileStat.size > MAX_IMAGE_SIZE) {
        const sizeMB = (fileStat.size / (1024 * 1024)).toFixed(1)
        return {
          success: false,
          error: `La imagen es demasiado grande (${sizeMB} MB). El máximo permitido es 10 MB.`,
        }
      }

      // Read and preprocess image (resize + JPEG conversion to reduce tokens)
      const { base64Data: processedBase64, mimeType: processedMime } =
        this.preprocessImage(imagePath)

      // Build multimodal message
      const messages = [
        {
          role: 'system' as const,
          content:
            'Eres un analista de UI/UX experto. Analizas mockups y extraes elementos de interfaz estructurados.',
        },
        {
          role: 'user' as const,
          content: [
            { type: 'text' as const, text: ANALYSIS_PROMPT } as AITextContent,
            {
              type: 'image' as const,
              mimeType: processedMime,
              base64Data: processedBase64,
            } as AIImageContent,
          ],
        },
      ]

      let fullResponse = ''
      const result = await aiService.chatStream(
        messages,
        { temperature: 0.2, maxTokens: 2048, timeout: 30_000 },
        (chunk) => {
          fullResponse += chunk
        }
      )

      if (!result.success) {
        return { success: false, error: result.error || 'Error al analizar la imagen' }
      }

      // Parse JSON response
      const parsed = extractJSON(fullResponse)
      if (!parsed || !parsed.elements || !Array.isArray(parsed.elements)) {
        return {
          success: false,
          error:
            'No se pudo interpretar la respuesta del modelo. Intenta con otra imagen o modelo.',
        }
      }

      const elements = this.validateElements(parsed.elements)
      return { success: true, elements }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al analizar mockup',
      }
    }
  }

  /**
   * Analyze a mockup and create features in DB.
   */
  static async analyzeAndCreate(params: MockupAnalysisParams): Promise<MockupAnalysisResult> {
    const analysisResult = await this.analyze(params)
    if (!analysisResult.success || !analysisResult.elements) {
      return analysisResult
    }

    if (!params.autoCreate) {
      return analysisResult
    }

    try {
      const createdIds: string[] = []
      this.createFeaturesRecursive(
        params.projectId,
        analysisResult.elements,
        params.parentFeatureId,
        createdIds
      )

      return {
        success: true,
        elements: analysisResult.elements,
        createdFeatureIds: createdIds,
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al crear elementos',
        elements: analysisResult.elements,
      }
    }
  }

  /**
   * Create features from pre-edited elements (used by MockupAnalysisDialog).
   */
  static createFromElements(
    projectId: string,
    elements: InferredUIElement[],
    parentFeatureId?: string
  ): { success: boolean; createdFeatureIds?: string[]; error?: string } {
    try {
      const validated = this.validateElements(elements)
      const createdIds: string[] = []
      this.createFeaturesRecursive(projectId, validated, parentFeatureId, createdIds)
      return { success: true, createdFeatureIds: createdIds }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error al crear elementos',
      }
    }
  }

  private static createFeaturesRecursive(
    projectId: string,
    elements: InferredUIElement[],
    parentId: string | undefined,
    createdIds: string[]
  ): void {
    for (const el of elements) {
      const feature = FeatureService.create(
        projectId,
        {
          name: el.name,
          description: el.description,
          keywords: [],
          nature: el.nature,
          parentFeatureId: parentId,
        },
        { skipActivityLog: true, actor: 'copilot' }
      )

      createdIds.push(feature.id)

      if (el.children && el.children.length > 0) {
        this.createFeaturesRecursive(projectId, el.children, feature.id, createdIds)
      }
    }
  }

  private static preprocessImage(imagePath: string): { base64Data: string; mimeType: string } {
    const img = nativeImage.createFromPath(imagePath)
    const size = img.getSize()

    // Resize if either dimension exceeds max
    let processed = img
    if (size.width > MAX_IMAGE_DIMENSION || size.height > MAX_IMAGE_DIMENSION) {
      const scale = Math.min(MAX_IMAGE_DIMENSION / size.width, MAX_IMAGE_DIMENSION / size.height)
      processed = img.resize({
        width: Math.round(size.width * scale),
        height: Math.round(size.height * scale),
      })
    }

    // Convert to JPEG for consistent, smaller base64
    const jpegBuffer = processed.toJPEG(JPEG_QUALITY)
    return {
      base64Data: jpegBuffer.toString('base64'),
      mimeType: 'image/jpeg',
    }
  }

  private static validateElements(raw: unknown[]): InferredUIElement[] {
    const validNatures = new Set(['pantalla', 'componente', 'accion', 'flujo', 'estado', 'regla'])

    return raw
      .filter((el): el is Record<string, unknown> => typeof el === 'object' && el !== null)
      .map((el) => ({
        name: String(el.name || 'Sin nombre'),
        nature: (validNatures.has(String(el.nature))
          ? String(el.nature)
          : 'componente') as NodeNature,
        description: el.description ? String(el.description) : undefined,
        children: Array.isArray(el.children) ? this.validateElements(el.children) : undefined,
      }))
      .slice(0, 15)
  }
}
