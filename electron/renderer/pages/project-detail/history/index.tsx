import { History, CheckCircle2, XCircle, Clock, RefreshCw } from 'lucide-react'
import { useProjectContext } from '../../../hooks/use-project-context'
import { useProjectStats } from '../../../hooks/use-projects'
import { Button, EmptyState, ErrorBanner, LoadingSpinner } from '../../../components/ui'

export function HistoryPage() {
  const { project, projectId } = useProjectContext()
  const { stats, loading, error, refresh } = useProjectStats(projectId)

  const entries = stats?.syncHistory ?? []

  if (!project || !projectId) {
    return null
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Historial</h1>
          <p className="text-muted-foreground">Sincronizaciones anteriores de {project.name}</p>
        </div>
        <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </Button>
      </div>

      {error && <ErrorBanner message={error} variant="banner" />}

      {loading && entries.length === 0 ? (
        <div className="bg-card border border-border rounded-lg p-12 flex items-center justify-center">
          <LoadingSpinner size="lg" />
        </div>
      ) : entries.length === 0 ? (
        <div className="bg-card border border-border rounded-lg">
          <EmptyState
            icon={History}
            title="Sin historial"
            description="Ejecuta una sincronización para ver el historial"
            size="lg"
          />
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map((entry) => {
            const successful = entry.success ? entry.actionsCount : 0
            const failed = entry.success ? 0 : entry.actionsCount

            return (
              <div
                key={entry.id}
                className="bg-card border border-border rounded-lg p-4 hover:border-primary/50 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      entry.success ? 'bg-green-500/10' : 'bg-destructive/10'
                    }`}
                  >
                    {entry.success ? (
                      <CheckCircle2 className="w-5 h-5 text-green-500" />
                    ) : (
                      <XCircle className="w-5 h-5 text-destructive" />
                    )}
                  </div>

                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground">
                        {new Date(entry.executedAt).toLocaleString('es', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-xs rounded-full ${
                          entry.mode === 'apply'
                            ? 'bg-green-500/20 text-green-400'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {entry.mode === 'apply' ? 'Aplicado' : 'Dry Run'}
                      </span>
                    </div>
                    {entry.error && <p className="text-sm text-destructive mt-1">{entry.error}</p>}
                  </div>

                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <Clock className="w-4 h-4" />
                      {entry.actionsCount} acciones
                    </div>
                    {successful > 0 && (
                      <div className="flex items-center gap-1 text-green-400">
                        <CheckCircle2 className="w-4 h-4" />
                        {successful}
                      </div>
                    )}
                    {failed > 0 && (
                      <div className="flex items-center gap-1 text-red-400">
                        <XCircle className="w-4 h-4" />
                        {failed}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
