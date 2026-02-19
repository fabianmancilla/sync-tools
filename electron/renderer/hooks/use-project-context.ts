import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useProjectStore } from '../store/project.store'

/**
 * Hook que extrae el projectId de la URL y carga el proyecto.
 * Usar en páginas dentro de /projects/:id/*
 */
export function useProjectContext() {
  const { id: projectId } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const {
    currentProject: project,
    currentProjectId,
    loading,
    error,
    fetchProject,
  } = useProjectStore()

  useEffect(() => {
    if (projectId && projectId !== currentProjectId) {
      fetchProject(projectId)
    }
  }, [projectId, currentProjectId, fetchProject])

  const goBack = () => navigate('/projects')

  return {
    projectId: projectId ?? null,
    project,
    isLoading: loading,
    error,
    goBack,
  }
}
