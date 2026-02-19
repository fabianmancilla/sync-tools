import { Component, lazy, Suspense, type ErrorInfo, type ReactNode } from 'react'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'sonner'
import { Shell } from './components/layout/Shell'
import { ProjectLayout } from './components/layout/ProjectLayout'
import { LoadingSpinner, TooltipProvider } from './components/ui'
import { OnboardingProvider } from './components/onboarding'
import { useTheme } from './hooks'

// [DEBUG] ErrorBoundary para capturar errores de render y evitar pantalla en blanco
class DebugErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null; errorInfo: ErrorInfo | null }
> {
  state = { error: null as Error | null, errorInfo: null as ErrorInfo | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary]', error.message, error.stack)
    console.error('[ErrorBoundary componentStack]', errorInfo.componentStack)
    this.setState({ errorInfo })
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            padding: 32,
            fontFamily: 'monospace',
            color: '#ff6b6b',
            background: '#1a1a2e',
            height: '100vh',
            overflow: 'auto',
          }}
        >
          <h1 style={{ fontSize: 20 }}>React Error Caught</h1>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 13, marginTop: 16, color: '#eee' }}>
            {this.state.error.message}
          </pre>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 11, marginTop: 16, color: '#888' }}>
            {this.state.error.stack}
          </pre>
          {this.state.errorInfo && (
            <pre style={{ whiteSpace: 'pre-wrap', fontSize: 11, marginTop: 16, color: '#666' }}>
              {this.state.errorInfo.componentStack}
            </pre>
          )}
        </div>
      )
    }
    return this.props.children
  }
}

// Global pages (lazy loaded)
import { ProjectsPage } from './pages/projects'
const SettingsPage = lazy(() =>
  import('./pages/settings').then((m) => ({ default: m.SettingsPage }))
)

// Project-scoped pages (lazy loaded)
const ProjectOverviewPage = lazy(() =>
  import('./pages/project-detail').then((m) => ({ default: m.ProjectOverviewPage }))
)
const FeaturesPage = lazy(() =>
  import('./pages/project-detail/features').then((m) => ({ default: m.FeaturesPage }))
)
const HubPage = lazy(() =>
  import('./pages/project-detail/hub').then((m) => ({ default: m.HubPage }))
)
const ReviewPage = lazy(() =>
  import('./pages/project-detail/review').then((m) => ({ default: m.ReviewPage }))
)
const HistoryPage = lazy(() =>
  import('./pages/project-detail/history').then((m) => ({ default: m.HistoryPage }))
)
const ProjectSettingsPage = lazy(() =>
  import('./pages/project-detail/settings').then((m) => ({ default: m.ProjectSettingsPage }))
)
const SyncConfigPage = lazy(() =>
  import('./pages/project-detail/sync-config').then((m) => ({ default: m.SyncConfigPage }))
)

function PageFallback() {
  return (
    <div className="flex items-center justify-center h-full">
      <LoadingSpinner size="lg" />
    </div>
  )
}

export function App() {
  // Cargar y aplicar tema al iniciar
  useTheme()

  return (
    <DebugErrorBoundary>
      <HashRouter>
        <TooltipProvider delayDuration={300}>
          <OnboardingProvider>
            <Shell>
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  {/* Redirect root to projects */}
                  <Route path="/" element={<Navigate to="/projects" replace />} />

                  {/* Global routes */}
                  <Route path="/projects" element={<ProjectsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />

                  {/* Project-scoped routes */}
                  <Route path="/projects/:id" element={<ProjectLayout />}>
                    <Route index element={<ProjectOverviewPage />} />
                    <Route path="features" element={<FeaturesPage />} />
                    <Route path="hub" element={<HubPage />} />
                    <Route path="review" element={<ReviewPage />} />
                    <Route path="history" element={<HistoryPage />} />
                    <Route path="sync-config" element={<SyncConfigPage />} />
                    <Route path="settings" element={<ProjectSettingsPage />} />
                  </Route>

                  {/* Catch-all redirect */}
                  <Route path="*" element={<Navigate to="/projects" replace />} />
                </Routes>
              </Suspense>
            </Shell>
            <Toaster position="bottom-right" richColors closeButton />
          </OnboardingProvider>
        </TooltipProvider>
      </HashRouter>
    </DebugErrorBoundary>
  )
}
