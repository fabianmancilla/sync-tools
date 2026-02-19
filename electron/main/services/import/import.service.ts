import * as path from 'path'
import type {
  ImportSource,
  ImportSourceType,
  ParseResult,
  ParsedFeature,
  ImportOptions,
  ImportResult,
  ImportProgress,
  ImportError,
  ImportErrorType,
} from '@shared/types'
import type { ClassifierConfig } from '@shared/types/classifier.types'
import { FeatureService } from '../feature.service'
import { ActivityService } from '../activity.service'
import { databaseService } from '../database.service'
import { parseJsonFile, parseCsvFile, parseMarkdownFile, parseFolderPath } from './parsers'

export class ImportService {
  /**
   * Detecta el tipo de fuente basándose en la extensión o si es carpeta
   */
  static detectSourceType(filePath: string, isDirectory: boolean): ImportSourceType | null {
    if (isDirectory) {
      return 'folder'
    }

    const ext = path.extname(filePath).toLowerCase()
    switch (ext) {
      case '.json':
        return 'json'
      case '.csv':
        return 'csv'
      case '.md':
      case '.markdown':
        return 'markdown'
      default:
        return null
    }
  }

  /**
   * Parsea una fuente y retorna las features detectadas (para preview)
   */
  static parse(source: ImportSource): ParseResult {
    switch (source.type) {
      case 'json':
        return parseJsonFile(source.path)
      case 'csv':
        return parseCsvFile(source.path)
      case 'markdown':
        return parseMarkdownFile(source.path)
      case 'folder':
        return parseFolderPath(source.path)
      default:
        return {
          success: false,
          features: [],
          warnings: [],
          errors: [`Tipo de fuente no soportado: ${source.type}`],
          sourceInfo: {
            type: source.type,
            path: source.path,
            parsedAt: new Date().toISOString(),
          },
        }
    }
  }

  /**
   * Ejecuta la importación de features a un proyecto
   */
  static async execute(
    projectId: string,
    features: ParsedFeature[],
    options: ImportOptions,
    onProgress?: (progress: ImportProgress) => void,
    signal?: AbortSignal
  ): Promise<ImportResult> {
    const errors: ImportError[] = []
    const featureIds: string[] = []
    const leafFeatureIds: string[] = [] // Solo hojas (para recalcular commits)
    let importedFeatures = 0
    let createdContainers = 0
    let skipped = 0
    let replaced = 0

    // Obtener features existentes para detectar duplicados
    // Key compuesta: parentId/name para evitar colisiones entre nodos con mismo nombre en ramas distintas
    const existingFeatures = FeatureService.list(projectId)
    const existingByParentAndName = new Map(
      existingFeatures.map((f) => [`${f.parentFeatureId || 'root'}/${f.name.toLowerCase()}`, f])
    )
    // Fallback por solo nombre (para retrocompatibilidad cuando no hay jerarquía)
    const existingNames = new Map(existingFeatures.map((f) => [f.name.toLowerCase(), f]))

    // Si hay configuración de jerarquía, crear features contenedor primero
    const containerFeatureIds = new Map<string, string>() // path -> featureId
    const classifierConfig = options.classifierConfig?.filter((c) => c.enabled) || []
    const sortedClassifiers = [...classifierConfig].sort((a, b) => a.orderIndex - b.orderIndex)

    // Throttle de progreso: emitir y ceder el event loop cada ~50ms
    let containerCount = 0
    let lastEmitTime = 0
    const THROTTLE_MS = 50
    const startedAt = Date.now()

    const emitProgress = async (
      phase: ImportProgress['phase'],
      current: number,
      total: number,
      featureName: string,
      force = false
    ) => {
      const now = Date.now()
      if (!force && now - lastEmitTime < THROTTLE_MS) return

      const globalCurrent = phase === 'containers' ? current : containerCount + current
      const globalTotal = containerCount + features.length
      onProgress?.({ phase, current, total, featureName, globalCurrent, globalTotal, startedAt })
      lastEmitTime = now
      // Ceder el event loop para que los mensajes IPC se despachen
      await new Promise<void>((resolve) => setImmediate(resolve))
    }

    // Transacción SQLite: un solo fsync al final en vez de uno por cada INSERT/UPDATE
    const db = databaseService.getDb()
    db.exec('BEGIN')

    try {
      if (classifierConfig.length > 0) {
        // Recolectar todas las rutas únicas de contenedores
        const containerPaths = new Set<string>()

        for (const feature of features) {
          if (!feature.classifiers) continue

          // Construir rutas para cada nivel de jerarquía
          let currentPath = ''
          for (const classifier of sortedClassifiers) {
            const value =
              feature.classifiers[classifier.name] || feature.classifiers[classifier.csvColumn]
            if (!value) break

            currentPath = currentPath ? `${currentPath}/${value}` : value
            containerPaths.add(currentPath)
          }
        }

        // Crear contenedores en orden (de menor a mayor profundidad)
        const sortedPaths = Array.from(containerPaths).sort((a, b) => {
          const depthA = a.split('/').length
          const depthB = b.split('/').length
          return depthA - depthB
        })

        containerCount = sortedPaths.length

        for (let ci = 0; ci < sortedPaths.length; ci++) {
          if (signal?.aborted) break
          const containerPath = sortedPaths[ci]
          const parts = containerPath.split('/')
          const containerName = parts[parts.length - 1]

          await emitProgress(
            'containers',
            ci + 1,
            sortedPaths.length,
            containerName,
            ci === 0 || ci === sortedPaths.length - 1
          )
          const lowerName = containerName.toLowerCase()

          // Determinar el padre del contenedor primero (necesario para dedup)
          let parentId: string | undefined
          if (parts.length > 1) {
            const parentPath = parts.slice(0, -1).join('/')
            parentId = containerFeatureIds.get(parentPath)
          }

          // Verificar si ya existe (por parentId + nombre para evitar colisiones entre ramas)
          const dedupKey = `${parentId || 'root'}/${lowerName}`
          const existing = existingByParentAndName.get(dedupKey)
          if (existing) {
            containerFeatureIds.set(containerPath, existing.id)
            continue
          }

          try {
            // Crear feature contenedor
            const created = FeatureService.create(
              projectId,
              {
                name: containerName,
                description: `Grupo: ${containerPath}`,
                keywords: [containerName.toLowerCase()],
                parentFeatureId: parentId,
                classifiers: this.buildClassifiersForPath(containerPath, sortedClassifiers),
              },
              { skipCommitCalculation: true, skipActivityLog: true }
            )

            containerFeatureIds.set(containerPath, created.id)
            existingByParentAndName.set(dedupKey, created)
            featureIds.push(created.id)
            createdContainers++
          } catch (err) {
            errors.push({
              rowIndex: -1,
              featureName: containerName,
              errorType: 'other',
              message: `Error creando contenedor: ${err instanceof Error ? err.message : 'Error desconocido'}`,
              originalData: {
                name: containerName,
                description: `Grupo: ${containerPath}`,
                keywords: [containerName.toLowerCase()],
                source: 'container',
              },
            })
          }
        }
      }

      // Importar features hoja
      for (let fi = 0; fi < features.length; fi++) {
        if (signal?.aborted) break
        const feature = features[fi]

        await emitProgress(
          'features',
          fi + 1,
          features.length,
          feature.name,
          fi === 0 || fi === features.length - 1
        )

        const lowerName = feature.name.toLowerCase()

        // Determinar el padre de esta feature
        let parentId: string | undefined
        if (classifierConfig.length > 0 && feature.classifiers) {
          let parentPath = ''

          for (const classifier of sortedClassifiers) {
            const value =
              feature.classifiers[classifier.name] || feature.classifiers[classifier.csvColumn]
            if (!value) break
            parentPath = parentPath ? `${parentPath}/${value}` : value
          }

          if (parentPath) {
            parentId = containerFeatureIds.get(parentPath)
          }
        }

        // Buscar duplicado: con jerarquía usa parentId+name, sin jerarquía usa solo name
        const existing =
          classifierConfig.length > 0
            ? existingByParentAndName.get(`${parentId || 'root'}/${lowerName}`)
            : existingNames.get(lowerName)

        // Validación pre-insert
        if (!feature.name || !feature.name.trim()) {
          errors.push({
            rowIndex: fi,
            featureName: feature.name || '(vacío)',
            errorType: 'missing_required',
            message: 'El nombre es obligatorio',
            originalData: feature,
          })
          continue
        }

        if (classifierConfig.length > 0 && feature.classifiers) {
          // Verificar que el padre se resolvió correctamente
          let parentPath = ''
          for (const classifier of sortedClassifiers) {
            const value =
              feature.classifiers[classifier.name] || feature.classifiers[classifier.csvColumn]
            if (!value) break
            parentPath = parentPath ? `${parentPath}/${value}` : value
          }
          if (parentPath && !containerFeatureIds.get(parentPath)) {
            errors.push({
              rowIndex: fi,
              featureName: feature.name,
              errorType: 'parent_not_found',
              message: `Contenedor padre "${parentPath}" no encontrado`,
              originalData: feature,
            })
            continue
          }
        }

        try {
          if (existing) {
            if (options.skipDuplicates) {
              skipped++
              continue
            }

            if (options.mode === 'replace') {
              // Actualizar feature existente
              FeatureService.update(
                projectId,
                existing.id,
                {
                  description: feature.description,
                  keywords: feature.keywords,
                  patterns: feature.patterns,
                  classifiers: feature.classifiers,
                  nature: feature.nature,
                  metadata: feature.metadata,
                },
                { skipCommitCalculation: true, skipActivityLog: true }
              )
              featureIds.push(existing.id)
              leafFeatureIds.push(existing.id)
              replaced++
            } else {
              // mode === 'merge' - mantener existente
              skipped++
            }
          } else {
            // Crear nueva feature
            const created = FeatureService.create(
              projectId,
              {
                name: feature.name,
                description: feature.description,
                keywords: feature.keywords,
                patterns: feature.patterns,
                classifiers: feature.classifiers,
                nature: feature.nature,
                parentFeatureId: parentId,
              },
              { skipCommitCalculation: true, skipActivityLog: true }
            )
            featureIds.push(created.id)
            leafFeatureIds.push(created.id)
            importedFeatures++
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Error desconocido'
          let errorType: ImportErrorType = 'other'
          if (
            message.toLowerCase().includes('unique') ||
            message.toLowerCase().includes('duplicate')
          ) {
            errorType = 'duplicate'
          } else if (
            message.toLowerCase().includes('invalid') ||
            message.toLowerCase().includes('inválid')
          ) {
            errorType = 'invalid_value'
          }
          errors.push({
            rowIndex: fi,
            featureName: feature.name,
            errorType,
            message,
            originalData: feature,
          })
        }
      }

      // Notificar fase de finalización antes del batch (yield para que IPC despache)
      if (featureIds.length > 0) {
        const globalTotal = containerCount + features.length
        onProgress?.({
          phase: 'finalizing',
          current: 0,
          total: 0,
          featureName: '',
          globalCurrent: globalTotal,
          globalTotal,
          startedAt,
        })
        await new Promise<void>((resolve) => setImmediate(resolve))
      }

      // Recalcular commits solo para hojas (contenedores no tienen keywords significativas)
      if (leafFeatureIds.length > 0) {
        FeatureService.recalculateCommitsBatch(projectId, leafFeatureIds)
      }

      db.exec('COMMIT')
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }

    const wasCancelled = signal?.aborted === true
    const imported = importedFeatures + createdContainers

    if (imported > 0 || replaced > 0) {
      ActivityService.log({
        projectId,
        actionType: 'import_completed',
        actor: 'import',
        changes: {
          imported: importedFeatures,
          containers: createdContainers,
          replaced,
          skipped,
          errors: errors.length,
          cancelled: wasCancelled,
        },
      })
    }

    return {
      success: !wasCancelled && (imported > 0 || replaced > 0),
      cancelled: wasCancelled || undefined,
      imported,
      importedFeatures,
      createdContainers,
      skipped,
      replaced,
      errors,
      featureIds,
    }
  }

  /**
   * Construye el objeto classifiers para un path de contenedor
   */
  private static buildClassifiersForPath(
    containerPath: string,
    sortedClassifiers: ClassifierConfig[]
  ): Record<string, string> {
    const parts = containerPath.split('/')
    const classifiers: Record<string, string> = {}

    for (let i = 0; i < parts.length && i < sortedClassifiers.length; i++) {
      classifiers[sortedClassifiers[i].name] = parts[i]
    }

    return classifiers
  }
}
