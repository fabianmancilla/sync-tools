import { app, BrowserWindow, ipcMain } from 'electron'
import { createWindow } from './window'
import { registerPipelineHandlers } from './ipc/pipeline.ipc'
import { registerConfigHandlers } from './ipc/config.ipc'
import { registerReposHandlers } from './ipc/repos.ipc'
import { registerGitHandlers } from './ipc/git.ipc'
import { registerHITLHandlers } from './ipc/hitl.ipc'
import { registerSystemHandlers } from './ipc/system.ipc'
import { registerProjectHandlers } from './ipc/project.ipc'
import { registerMondayHandlers } from './ipc/monday.ipc'
import { registerFeatureHandlers } from './ipc/feature.ipc'
import { registerImportHandlers } from './ipc/import.ipc'
import { registerAIHandlers } from './ipc/ai.ipc'
import { registerSettingsHandlers } from './ipc/settings.ipc'
import { registerClassifierHandlers } from './ipc/classifier.ipc'
import { registerGitHubHandlers } from './ipc/github.ipc'
import { registerSyncHubHandlers } from './ipc/sync-hub.ipc'
import { registerCodeAnalysisHandlers } from './ipc/code-analysis.ipc'
import { registerHomologationHandlers } from './ipc/homologation.ipc'
import { registerFeatureDecompositionHandlers } from './ipc/feature-decomposition.ipc'
import { registerRepoSyncHandlers } from './ipc/repo-sync.ipc'
import { registerCopilotHandlers } from './ipc/copilot.ipc'
import { registerActivityHandlers } from './ipc/activity.ipc'
import { registerExportHandlers } from './ipc/export.ipc'
import { registerChangelogHandlers } from './ipc/changelog.ipc'
import { registerCommentHandlers } from './ipc/comment.ipc'
import { registerFeatureNotesHandlers } from './ipc/feature-notes.ipc'
import { registerGapAnalysisHandlers } from './ipc/gap-analysis.ipc'
import { registerRiskAnalysisHandlers } from './ipc/risk-analysis.ipc'
import { registerFeatureBriefHandlers } from './ipc/feature-brief.ipc'
import { registerDependencyAnalysisHandlers } from './ipc/dependency-analysis.ipc'
import { registerExecutiveSummaryHandlers } from './ipc/executive-summary.ipc'
import { registerProjectFolderHandlers } from './ipc/project-folder.ipc'
import { databaseService } from './services/database.service'
import dotenv from 'dotenv'

// Load environment variables
dotenv.config()

// Register all IPC handlers
function registerAllHandlers() {
  // Core handlers
  registerProjectHandlers(ipcMain)
  registerPipelineHandlers(ipcMain)
  registerConfigHandlers(ipcMain)
  registerGitHandlers(ipcMain)
  registerGitHubHandlers(ipcMain)
  registerSyncHubHandlers(ipcMain)
  registerMondayHandlers(ipcMain)
  registerFeatureHandlers(ipcMain)

  // Legacy repos handler (for backwards compatibility)
  registerReposHandlers(ipcMain)

  // Other handlers
  registerHITLHandlers(ipcMain)
  registerSystemHandlers(ipcMain)
  registerImportHandlers(ipcMain)
  registerAIHandlers(ipcMain)
  registerCodeAnalysisHandlers(ipcMain)
  registerHomologationHandlers(ipcMain)
  registerFeatureDecompositionHandlers(ipcMain)
  registerSettingsHandlers(ipcMain)
  registerClassifierHandlers(ipcMain)
  registerRepoSyncHandlers(ipcMain)
  registerCopilotHandlers(ipcMain)
  registerActivityHandlers(ipcMain)
  registerExportHandlers(ipcMain)
  registerChangelogHandlers(ipcMain)
  registerCommentHandlers(ipcMain)
  registerFeatureNotesHandlers(ipcMain)
  registerGapAnalysisHandlers(ipcMain)
  registerRiskAnalysisHandlers(ipcMain)
  registerFeatureBriefHandlers(ipcMain)
  registerDependencyAnalysisHandlers(ipcMain)
  registerExecutiveSummaryHandlers(ipcMain)
  registerProjectFolderHandlers(ipcMain)
}

// App lifecycle
app.whenReady().then(() => {
  // Initialize SQLite database
  databaseService.init()

  registerAllHandlers()
  createWindow()

  app.on('activate', () => {
    // On macOS re-create window when dock icon is clicked
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  // On macOS, apps typically stay active until Cmd+Q
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// Security: Prevent navigation to external URLs
app.on('web-contents-created', (_, contents) => {
  contents.on('will-navigate', (event, _url) => {
    event.preventDefault()
  })
})
