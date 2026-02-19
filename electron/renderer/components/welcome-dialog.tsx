import { GraduationCap, Plus, Upload } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  LoadingSpinner,
} from './ui'

interface WelcomeDialogProps {
  open: boolean
  onCreateTutorial: () => void
  onCreateBlank: () => void
  onImportCsv: () => void
  onSkip: () => void
  loading?: boolean
}

interface OptionCardProps {
  icon: React.ReactNode
  title: string
  description: string
  onClick: () => void
  disabled?: boolean
}

function OptionCard({ icon, title, description, onClick, disabled }: OptionCardProps) {
  return (
    <button
      className="flex items-start gap-4 p-4 rounded-lg border border-border bg-card text-left hover:border-primary/50 hover:bg-accent/30 hover:shadow-md transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none"
      onClick={onClick}
      disabled={disabled}
    >
      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div className="space-y-1">
        <h3 className="font-semibold text-sm text-foreground">{title}</h3>
        <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
      </div>
    </button>
  )
}

export function WelcomeDialog({
  open,
  onCreateTutorial,
  onCreateBlank,
  onImportCsv,
  onSkip,
  loading,
}: WelcomeDialogProps) {
  return (
    <Dialog open={open}>
      <DialogContent
        className="sm:max-w-md"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="text-xl">Bienvenido a sync-tools</DialogTitle>
          <DialogDescription>
            Mapea la estructura de tu proyecto de software con jerarquías y naturalezas.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3 py-2">
          {loading ? (
            <div className="flex flex-col items-center gap-3 py-8">
              <LoadingSpinner />
              <p className="text-sm text-muted-foreground">Creando proyecto de ejemplo...</p>
            </div>
          ) : (
            <>
              <OptionCard
                icon={<GraduationCap className="w-5 h-5 text-primary" />}
                title="Crear proyecto de ejemplo"
                description="Explora un sistema de autenticación con módulos, vistas y todas las naturalezas"
                onClick={onCreateTutorial}
              />
              <OptionCard
                icon={<Plus className="w-5 h-5 text-primary" />}
                title="Empezar en blanco"
                description="Crea un proyecto vacío y construye tu mapa desde cero"
                onClick={onCreateBlank}
              />
              <OptionCard
                icon={<Upload className="w-5 h-5 text-primary" />}
                title="Importar desde CSV"
                description="Importa tu estructura existente desde un archivo"
                onClick={onImportCsv}
              />
            </>
          )}
        </div>

        {!loading && (
          <div className="text-center">
            <button
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              onClick={onSkip}
            >
              Saltar
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
