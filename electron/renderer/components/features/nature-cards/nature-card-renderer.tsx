import type { NodeNature } from '../../../../../shared/constants/nature.constants'
import type { NatureCardProps } from './shared-card-wrapper'
import { PantallaCard } from './pantalla-card'
import { ComponenteCard } from './componente-card'
import { AccionCard } from './accion-card'
import { FlujoCard } from './flujo-card'
import { EstadoCard } from './estado-card'
import { ReglaCard } from './regla-card'

const CARD_MAP: Record<NodeNature, React.ComponentType<NatureCardProps>> = {
  pantalla: PantallaCard,
  componente: ComponenteCard,
  accion: AccionCard,
  flujo: FlujoCard,
  estado: EstadoCard,
  regla: ReglaCard,
}

export function NatureCardRenderer({ feature, onNavigate }: NatureCardProps) {
  const nature = (feature.nature || 'componente') as NodeNature
  const Card = CARD_MAP[nature]
  return <Card feature={feature} onNavigate={onNavigate} />
}
