import { ProjectService } from './project.service'
import { FeatureService } from './feature.service'
import { SettingsService } from './settings.service'
import { databaseService } from './database.service'
import {
  TUTORIAL_PROJECT_NAME,
  TUTORIAL_PROJECT_DESCRIPTION,
  TUTORIAL_FEATURES,
  type TutorialFeatureTemplate,
} from '../../../shared/constants/tutorial-template'

export class TutorialService {
  /**
   * Crea el proyecto tutorial con toda su jerarquía.
   * Retorna el ID del proyecto creado.
   */
  static create(): string {
    // Evitar duplicados
    const settings = SettingsService.getAll()
    if (settings.tutorialProjectId) {
      return settings.tutorialProjectId
    }

    // Crear proyecto sin repo
    const project = ProjectService.create({
      name: TUTORIAL_PROJECT_NAME,
    })

    // Actualizar descripción
    ProjectService.update(project.id, { description: TUTORIAL_PROJECT_DESCRIPTION })

    // Crear features en transacción
    const db = databaseService.getDb()
    db.exec('BEGIN')
    try {
      this.createFeaturesRecursive(project.id, TUTORIAL_FEATURES, undefined)
      db.exec('COMMIT')
    } catch (err) {
      db.exec('ROLLBACK')
      ProjectService.delete(project.id)
      throw err
    }

    // Guardar referencia en settings
    SettingsService.setAll({
      hasSeenWelcome: true,
      tutorialProjectId: project.id,
    })

    return project.id
  }

  private static createFeaturesRecursive(
    projectId: string,
    features: TutorialFeatureTemplate[],
    parentFeatureId: string | undefined
  ): void {
    for (const template of features) {
      const created = FeatureService.create(
        projectId,
        {
          name: template.name,
          description: template.description,
          keywords: template.keywords,
          nature: template.nature,
          parentFeatureId,
        },
        { skipCommitCalculation: true, skipActivityLog: true, actor: 'system' }
      )

      // Actualizar status si no es 'active' (default)
      if (template.status !== 'active') {
        FeatureService.update(
          projectId,
          created.id,
          {
            status: template.status,
          },
          { skipCommitCalculation: true, skipActivityLog: true, actor: 'system' }
        )
      }

      if (template.children?.length) {
        this.createFeaturesRecursive(projectId, template.children, created.id)
      }
    }
  }

  static isTutorialProject(projectId: string): boolean {
    const settings = SettingsService.getAll()
    return settings.tutorialProjectId === projectId
  }

  /**
   * Limpia la referencia al tutorial cuando se elimina el proyecto.
   */
  static clearTutorialRef(): void {
    SettingsService.setAll({ tutorialProjectId: null })
  }
}
