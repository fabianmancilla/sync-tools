import { ReactNode, useCallback, useEffect, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ChevronRight,
  Clock,
  Eye,
  FolderKanban,
  GitBranch,
  Map,
  MessageSquare,
  MessageSquareOff,
  Moon,
  Settings,
  Bot,
  Gift,
  Sun,
} from 'lucide-react'
import { Sidebar } from './Sidebar'
import { cn } from '../../lib/utils'
import { AIStatusBadge, Button } from '../ui'
import { CopilotPanel } from '../copilot'
import { CommandPalette } from '../command-palette'
import { OnboardingChecklist } from '../checklist'
import { WhatsNewButton, WhatsNewDialog } from '../whats-new'
import { commandRegistry, type Command } from '../../lib/command-registry'
import { useHITLNotifications } from '../../hooks/use-hitl-notifications'
import { useHotkey } from '../../hooks/use-hotkey'
import { useSidebar } from '../../hooks/use-sidebar'
import { useTheme } from '../../hooks/use-theme'
import { useProjectStore } from '../../store/project.store'
import { useCopilotStore } from '../../store/copilot.store'
import { useChecklistStore } from '../../store/checklist.store'
import { useWhatsNewStore } from '../../store/whats-new.store'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'
import type { Announcement } from '../../../../shared/constants/whats-new.constants'

interface ShellProps {
  children: ReactNode
}

// Mapeo de segmentos de ruta a labels legibles
const ROUTE_LABELS: Record<string, string> = {
  projects: 'Proyectos',
  settings: 'Configuración',
  features: 'Mapa del Proyecto',
  hub: 'Sync Hub',
  review: 'Revisión',
  history: 'Historial',
  'sync-config': 'Fuentes',
}

export function Shell({ children }: ShellProps) {
  // Escuchar notificaciones HITL globalmente
  useHITLNotifications()

  const { collapsed, toggle } = useSidebar()
  const location = useLocation()
  const navigate = useNavigate()
  const { currentProject } = useProjectStore()
  const copilotToggle = useCopilotStore((s) => s.toggle)
  const copilotIsOpen = useCopilotStore((s) => s.isOpen)
  const copilotOpen = useCopilotStore((s) => s.open)
  const copilotClose = useCopilotStore((s) => s.close)
  const { setTheme } = useTheme()
  const whatsNewIsOpen = useWhatsNewStore((s) => s.isOpen)
  const whatsNewClose = useWhatsNewStore((s) => s.close)
  const whatsNewUnread = useWhatsNewStore((s) => s.unreadAnnouncements)

  // Cargar estado del checklist y whats-new
  useEffect(() => {
    useChecklistStore.getState().load()
    // Cargar y auto-show de novedades
    async function initWhatsNew() {
      await useWhatsNewStore.getState().load()
      const store = useWhatsNewStore.getState()
      if (store.shouldAutoShow()) {
        store.open()
        window.api
          .invoke(IPC_CHANNELS.SETTINGS_SET, {
            lastWhatsNewAutoShow: new Date().toISOString(),
          })
          .catch(() => {})
      }
    }
    initWhatsNew()
  }, [])

  const handleAnnouncementAction = useCallback(
    (announcement: Announcement) => {
      whatsNewClose()
      if (!announcement.action) return
      if (announcement.action.route === '__copilot__') {
        copilotOpen()
        return
      }
      if (announcement.action.requiresProject && currentProject?.id) {
        navigate(`/projects/${currentProject.id}/${announcement.action.route}`)
      } else if (!announcement.action.requiresProject) {
        navigate(announcement.action.route)
      }
    },
    [whatsNewClose, copilotOpen, currentProject?.id, navigate]
  )

  // Atajos globales de layout
  useHotkey('b', ['meta'], toggle, { allowInInputs: true })
  useHotkey('c', ['meta', 'shift'], copilotToggle, { allowInInputs: true })

  // Registrar comandos globales
  useEffect(() => {
    const projectId = currentProject?.id
    const isDark = () => document.documentElement.classList.contains('dark')

    const commands: Command[] = [
      // Navegación
      {
        id: 'nav:projects',
        label: 'Ir a Proyectos',
        category: 'navigation',
        icon: FolderKanban,
        keywords: ['proyecto', 'inicio', 'home'],
        action: () => navigate('/projects'),
      },
      {
        id: 'nav:settings',
        label: 'Ir a Configuración',
        category: 'navigation',
        icon: Settings,
        shortcut: '⌘,',
        keywords: ['config', 'ajustes', 'opciones', 'settings'],
        action: () => navigate('/settings'),
      },
      {
        id: 'nav:features',
        label: 'Ir a Mapa del Proyecto',
        category: 'navigation',
        icon: Map,
        keywords: ['features', 'mapa', 'árbol', 'jerarquía'],
        action: () => navigate(`/projects/${projectId}/features`),
        isAvailable: () => !!projectId,
      },
      {
        id: 'nav:hub',
        label: 'Ir a Sync Hub',
        category: 'navigation',
        icon: GitBranch,
        keywords: ['sync', 'hub', 'sincronizar', 'git'],
        action: () => navigate(`/projects/${projectId}/hub`),
        isAvailable: () => !!projectId,
      },
      {
        id: 'nav:history',
        label: 'Ir a Historial',
        category: 'navigation',
        icon: Clock,
        keywords: ['historial', 'history', 'commits', 'cambios'],
        action: () => navigate(`/projects/${projectId}/history`),
        isAvailable: () => !!projectId,
      },
      {
        id: 'nav:review',
        label: 'Ir a Revisión',
        category: 'navigation',
        icon: Eye,
        keywords: ['revisión', 'review', 'diff'],
        action: () => navigate(`/projects/${projectId}/review`),
        isAvailable: () => !!projectId,
      },
      // Acciones
      {
        id: 'action:copilot-open',
        label: 'Abrir Copilot',
        category: 'action',
        icon: MessageSquare,
        shortcut: '⇧⌘C',
        keywords: ['copilot', 'chat', 'ia', 'asistente'],
        action: () => copilotOpen(),
        isAvailable: () => !copilotIsOpen,
      },
      {
        id: 'action:copilot-close',
        label: 'Cerrar Copilot',
        category: 'action',
        icon: MessageSquareOff,
        shortcut: '⇧⌘C',
        keywords: ['copilot', 'chat', 'cerrar'],
        action: () => copilotClose(),
        isAvailable: () => copilotIsOpen,
      },
      {
        id: 'action:whats-new',
        label: 'Ver novedades',
        category: 'action',
        icon: Gift,
        keywords: ['novedades', 'changelog', 'nuevo', 'whats new', 'cambios'],
        action: () => useWhatsNewStore.getState().open(),
      },
      // Settings
      {
        id: 'settings:theme-light',
        label: 'Cambiar a tema claro',
        category: 'settings',
        icon: Sun,
        keywords: ['tema', 'claro', 'light', 'modo'],
        action: () => setTheme('light'),
        isAvailable: () => isDark(),
      },
      {
        id: 'settings:theme-dark',
        label: 'Cambiar a tema oscuro',
        category: 'settings',
        icon: Moon,
        keywords: ['tema', 'oscuro', 'dark', 'modo'],
        action: () => setTheme('dark'),
        isAvailable: () => !isDark(),
      },
    ]

    return commandRegistry.registerMany(commands)
  }, [currentProject?.id, copilotIsOpen, navigate, copilotOpen, copilotClose, setTheme])

  const breadcrumbs = useMemo(() => {
    const segments = location.pathname.split('/').filter(Boolean)
    const crumbs: string[] = []

    // /projects
    if (segments[0] === 'projects') {
      crumbs.push('Proyectos')

      // /projects/:id — contexto de proyecto
      if (segments.length >= 2) {
        const projectId = segments[1]
        // Si es un ID (no "settings"), mostrar nombre del proyecto
        if (projectId !== 'settings') {
          crumbs.push(currentProject?.name || 'Proyecto')

          // Subruta del proyecto: /projects/:id/features, /projects/:id/hub, etc.
          if (segments.length >= 3) {
            const subRoute = segments[2]
            // "settings" dentro de proyecto
            if (subRoute === 'settings') {
              crumbs.push('Configuración')
            } else {
              crumbs.push(ROUTE_LABELS[subRoute] || subRoute)
            }
          } else {
            // /projects/:id → Resumen
            crumbs.push('Resumen')
          }
        }
      }
    } else if (segments[0] === 'settings') {
      crumbs.push('Configuración')
    }

    return crumbs
  }, [location.pathname, currentProject?.name])

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar collapsed={collapsed} onToggle={toggle} />
      <main className="flex-1 flex flex-col overflow-hidden min-w-0 relative">
        {/* Header */}
        <div className="h-12 flex-shrink-0 drag-region bg-card/80 backdrop-blur-md border-b border-border/50 flex items-center justify-between px-4">
          {/* Breadcrumb */}
          <nav className="no-drag flex items-center gap-1 text-sm min-w-0" aria-label="Breadcrumb">
            {breadcrumbs.map((crumb, index) => (
              <span key={index} className="flex items-center gap-1 min-w-0">
                {index > 0 && (
                  <ChevronRight
                    className="w-3.5 h-3.5 text-muted-foreground shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={
                    index === breadcrumbs.length - 1
                      ? 'text-foreground font-medium truncate'
                      : 'text-muted-foreground truncate'
                  }
                >
                  {crumb}
                </span>
              </span>
            ))}
          </nav>

          {/* Right side: Copilot toggle + AI Status */}
          <div className="no-drag shrink-0 ml-4 flex items-center gap-2">
            <WhatsNewButton />
            <Button
              variant={copilotIsOpen ? 'default' : 'ghost'}
              size="sm"
              className={cn(
                'h-8 gap-1.5',
                !copilotIsOpen && 'text-muted-foreground hover:text-foreground'
              )}
              onClick={copilotToggle}
              title="Copilot (⇧⌘C)"
              aria-label={copilotIsOpen ? 'Cerrar Copilot' : 'Abrir Copilot'}
            >
              <Bot className="w-3.5 h-3.5" />
              <span className="text-xs">Copilot</span>
            </Button>
            <AIStatusBadge />
          </div>
        </div>

        {/* Content area + Copilot sidebar */}
        <div className="flex-1 flex overflow-hidden">
          <div className="flex-1 overflow-auto p-4 xl:p-6">
            <div key={location.pathname} className="max-w-7xl mx-auto animate-fade-up">
              {children}
            </div>
          </div>
          <CopilotPanel />
        </div>
        <OnboardingChecklist />
      </main>
      <CommandPalette />
      <WhatsNewDialog
        open={whatsNewIsOpen}
        onOpenChange={(open) => {
          if (!open) whatsNewClose()
        }}
        unreadIds={new Set(whatsNewUnread.map((a) => a.id))}
        onAction={handleAnnouncementAction}
      />
    </div>
  )
}
