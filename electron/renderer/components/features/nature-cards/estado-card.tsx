import { SharedCardWrapper, DescriptionLine } from './shared-card-wrapper'
import type { NatureCardProps } from './shared-card-wrapper'

export function EstadoCard({ feature, onNavigate }: NatureCardProps) {
  return (
    <SharedCardWrapper feature={feature} onNavigate={onNavigate}>
      <DescriptionLine text={feature.description} />
      <StatePlaceholder />
    </SharedCardWrapper>
  )
}

function StatePlaceholder() {
  return (
    <div
      className="flex items-center gap-0.5 py-0.5"
      aria-hidden="true"
      title="Máquina de estados disponible próximamente"
    >
      <div className="h-2.5 w-2.5 rounded-full bg-rose-500/40" />
      <span className="text-rose-500/40 text-[8px] leading-none">&rarr;</span>
      <div className="h-2.5 w-2.5 rounded-full border-2 border-rose-500/50 bg-rose-500/10" />
      <span className="text-rose-500/40 text-[8px] leading-none">&rarr;</span>
      <div className="h-2.5 w-2.5 rounded-full bg-rose-500/20" />
    </div>
  )
}
