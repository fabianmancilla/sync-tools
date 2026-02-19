import { Outlet } from 'react-router-dom'
import { useProjectContext } from '../../hooks/use-project-context'
import { AlertCircle } from 'lucide-react'
import { LoadingSpinner } from '../ui/loading-spinner'
import { EmptyState } from '../ui/empty-state'

/**
 * Layout wrapper para las páginas de proyecto.
 * Carga el proyecto desde la URL y lo provee a las rutas hijas via Outlet.
 */
export function ProjectLayout() {
  const { project, isLoading, error, goBack } = useProjectContext()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <EmptyState
          icon={AlertCircle}
          title="Error al cargar proyecto"
          description={error}
          action={{ label: 'Volver a proyectos', onClick: goBack }}
        />
      </div>
    )
  }

  if (!project) {
    return (
      <div className="flex items-center justify-center h-64">
        <EmptyState
          icon={AlertCircle}
          title="Proyecto no encontrado"
          action={{ label: 'Volver a proyectos', onClick: goBack }}
        />
      </div>
    )
  }

  return <Outlet />
}
