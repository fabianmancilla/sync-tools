import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import {
  FolderGit2,
  Settings,
  Workflow,
  ArrowLeft,
  LayoutDashboard,
  Network,
  RefreshCcw,
  CheckCircle2,
  History,
  Plug2,
  PanelLeftClose,
  PanelLeftOpen,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { useProjectStore } from '../../store/project.store'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip'
import { HelpIcon } from '../ui/help-icon'

// Items para navegación global (fuera de proyecto)
const globalNavItems = [
  { to: '/projects', icon: FolderGit2, label: 'Proyectos' },
  { to: '/settings', icon: Settings, label: 'Configuración' },
]

// Items para navegación dentro de un proyecto
const projectNavItems = [
  { to: '', icon: LayoutDashboard, label: 'Resumen', end: true },
  {
    to: 'features',
    icon: Network,
    label: 'Mapa del Proyecto',
    help: 'Visualiza la jerarquía de tu proyecto: Módulos contienen Vistas, que contienen Bloques y Elementos.',
  },
  { to: 'hub', icon: RefreshCcw, label: 'Sync Hub' },
  { to: 'sync-config', icon: Plug2, label: 'Fuentes' },
  { to: 'review', icon: CheckCircle2, label: 'Revisión' },
  { to: 'history', icon: History, label: 'Historial' },
  { to: 'settings', icon: Settings, label: 'Configuración' },
]

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const { currentProject } = useProjectStore()

  // Extraer projectId de la URL manualmente (useParams no funciona fuera de las rutas anidadas)
  const projectIdMatch = location.pathname.match(/^\/projects\/([^/]+)/)
  const projectId = projectIdMatch ? projectIdMatch[1] : null

  // Detectar si estamos dentro del contexto de un proyecto
  const isInProjectContext = !!projectId

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          'h-screen bg-card/70 backdrop-blur-xl border-r border-border/30 flex flex-col shrink-0 transition-[width] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] overflow-hidden shadow-2xl',
          collapsed ? 'w-16' : 'w-56'
        )}
      >
        {/* Logo/Title area - draggable */}
        {collapsed ? (
          /* Collapsed: drag zone for traffic lights only, no logo */
          <div className="h-14 drag-region shrink-0" />
        ) : (
          <div className="h-14 flex items-center border-b border-border/40 drag-region pl-20 pr-4">
            <div className="flex items-center gap-2.5 no-drag group cursor-default">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary via-primary to-primary-end shadow-glow-sm flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                <Workflow className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="font-bold text-sm tracking-tight text-foreground/90 whitespace-nowrap uppercase">
                Sync <span className="text-primary">Tools</span>
              </span>
            </div>
          </div>
        )}

        <div className="flex-1 flex flex-col min-h-0 py-4">
          {isInProjectContext ? (
            <ProjectNavigation
              projectId={projectId}
              projectName={currentProject?.name}
              onBack={() => navigate('/projects')}
              collapsed={collapsed}
            />
          ) : (
            <GlobalNavigation collapsed={collapsed} />
          )}
        </div>

        {/* Footer: toggle button */}
        <div className="p-3 border-t border-border/40 bg-background/20">
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={onToggle}
                  className="flex items-center justify-center py-2.5 w-full rounded-xl text-muted-foreground hover:bg-primary/10 hover:text-primary transition-all duration-200 active:scale-95"
                  aria-label="Expandir sidebar"
                >
                  <PanelLeftOpen className="w-5 h-5 shrink-0" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Expandir (⌘B)</TooltipContent>
            </Tooltip>
          ) : (
            <button
              onClick={onToggle}
              className="flex items-center gap-3 w-full rounded-xl text-sm font-medium text-muted-foreground hover:bg-primary/10 hover:text-primary transition-all duration-200 px-4 py-2.5 active:scale-95 group"
              aria-label="Colapsar sidebar"
            >
              <PanelLeftClose className="w-4 h-4 shrink-0 transition-transform group-hover:-translate-x-0.5" />
              <span className="whitespace-nowrap">Colapsar</span>
            </button>
          )}
        </div>
      </aside>
    </TooltipProvider>
  )
}

// --- NavItem con tooltip condicional ---

interface NavItemProps {
  to: string
  icon: LucideIcon
  label: string
  collapsed: boolean
  end?: boolean
  help?: string
}

function NavItem({ to, icon: Icon, label, collapsed, end, help }: NavItemProps) {
  const link = (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'relative flex items-center rounded-xl text-sm font-medium transition-all duration-200 group outline-none focus-visible:ring-2 focus-visible:ring-primary/20',
          collapsed ? 'justify-center py-2.5 px-2 mx-2' : 'gap-3 px-4 py-2.5 mx-3',
          isActive
            ? 'bg-primary/15 text-primary shadow-sm'
            : 'text-muted-foreground/80 hover:bg-accent/50 hover:text-foreground'
        )
      }
    >
      {({ isActive }) => (
        <>
          {/* Active indicator bar */}
          <span
            className={cn(
              'absolute left-0 top-1/2 -translate-y-1/2 w-[3px] rounded-r-full bg-primary shadow-glow transition-all duration-300 ease-out',
              isActive ? 'h-6 opacity-100' : 'h-0 opacity-0'
            )}
          />
          <Icon
            className={cn(
              'shrink-0 transition-all duration-300',
              collapsed ? 'w-5 h-5' : 'w-4.5 h-4.5',
              isActive ? 'scale-110 drop-shadow-[0_0_8px_hsl(var(--primary)/0.5)]' : 'group-hover:scale-110'
            )}
            style={{ strokeWidth: isActive ? 2 : 1.5 }}
            aria-hidden="true"
          />
          {!collapsed && (
            <span className="whitespace-nowrap flex items-center gap-1.5 flex-1 transition-transform duration-200 group-hover:translate-x-0.5">
              {label}
              {help && (
                <HelpIcon
                  description={help}
                  size="sm"
                  className="ml-auto shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                />
              )}
            </span>
          )}
        </>
      )}
    </NavLink>
  )

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{link}</TooltipTrigger>
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
    )
  }

  return link
}

// --- Global Navigation ---

function GlobalNavigation({ collapsed }: { collapsed: boolean }) {
  return (
    <nav className={cn('flex-1 px-3', collapsed ? 'space-y-4' : 'space-y-2')}>
      <div className="space-y-1">
        {globalNavItems.map((item) => (
          <NavItem
            key={item.to}
            to={item.to}
            icon={item.icon}
            label={item.label}
            collapsed={collapsed}
          />
        ))}
      </div>
    </nav>
  )
}

// --- Project Navigation ---

interface ProjectNavigationProps {
  projectId: string
  projectName?: string
  onBack: () => void
  collapsed: boolean
}

function ProjectNavigation({ projectId, projectName, onBack, collapsed }: ProjectNavigationProps) {
  const backButton = (
    <button
      onClick={onBack}
      className={cn(
        'group flex items-center w-full rounded-xl text-xs font-semibold uppercase tracking-wider text-muted-foreground/70 hover:bg-primary/10 hover:text-primary transition-all duration-200 active:scale-95',
        collapsed ? 'justify-center py-2.5 px-2' : 'gap-2.5 px-4 py-2'
      )}
    >
      <ArrowLeft
        className={cn(
          'shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5',
          collapsed ? 'w-5 h-5' : 'w-3.5 h-3.5'
        )}
      />
      {!collapsed && <span className="whitespace-nowrap">Proyectos</span>}
    </button>
  )

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {collapsed ? (
        /* Collapsed: compact vertical stack without redundant borders */
        <>
          <div className="px-3 pb-4">
            <Tooltip>
              <TooltipTrigger asChild>{backButton}</TooltipTrigger>
              <TooltipContent side="right">Volver a proyectos</TooltipContent>
            </Tooltip>
          </div>

          <div className="px-3 pb-6 flex justify-center">
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center cursor-default shadow-sm border border-primary/10 transition-transform hover:scale-105">
                  <FolderGit2 className="w-5 h-5 text-primary" />
                </div>
              </TooltipTrigger>
              <TooltipContent side="right">{projectName || 'Cargando...'}</TooltipContent>
            </Tooltip>
          </div>

          <div className="mx-4 mb-6 border-t border-border/30" />

          <nav className="flex-1 space-y-3 overflow-y-auto px-0">
            {projectNavItems.map((item) => (
              <NavItem
                key={item.to}
                to={`/projects/${projectId}/${item.to}`}
                icon={item.icon}
                label={item.label}
                collapsed={collapsed}
                end={item.end}
                help={item.help}
              />
            ))}
          </nav>
        </>
      ) : (
        /* Expanded: full layout with borders */
        <>
          <div className="px-4 pb-4">{backButton}</div>

          <div className="px-3 mb-6">
            <div className="bg-primary/5 border border-primary/10 rounded-2xl p-4 flex items-center gap-3 transition-colors hover:bg-primary/[0.08]">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary-end flex items-center justify-center shrink-0 shadow-glow-sm">
                <FolderGit2 className="w-5 h-5 text-primary-foreground" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] uppercase font-bold tracking-widest text-primary/70 leading-none mb-1">Proyecto</span>
                <span className="font-bold text-sm text-foreground truncate leading-tight" title={projectName}>
                  {projectName || 'Cargando...'}
                </span>
              </div>
            </div>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto">
            {projectNavItems.map((item) => (
              <NavItem
                key={item.to}
                to={`/projects/${projectId}/${item.to}`}
                icon={item.icon}
                label={item.label}
                collapsed={collapsed}
                end={item.end}
                help={item.help}
              />
            ))}
          </nav>
        </>
      )}
    </div>
  )
}
