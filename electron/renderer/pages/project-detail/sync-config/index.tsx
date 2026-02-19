import { Layers } from 'lucide-react'
import { useProjectContext } from '../../../hooks/use-project-context'

export function SyncConfigPage() {
  const { project, isLoading } = useProjectContext()

  if (isLoading) {
    return <div className="p-8">Cargando...</div>
  }

  if (!project) {
    return <div className="p-8">Proyecto no encontrado</div>
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center gap-2">
        <Layers className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Configuracion de Fuentes</h1>
      </div>

      <p className="text-muted-foreground">Proyecto: {project.name}</p>

      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 border rounded-lg">
          <h2 className="font-semibold mb-2">Tableros de Monday</h2>
          <p className="text-sm text-muted-foreground">
            Selecciona los tableros que deseas sincronizar
          </p>
        </div>

        <div className="p-4 border rounded-lg">
          <h2 className="font-semibold mb-2">Repositorios de GitHub</h2>
          <p className="text-sm text-muted-foreground">
            Agrega los repositorios que deseas sincronizar
          </p>
        </div>
      </div>
    </div>
  )
}
