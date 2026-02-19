import { Fragment } from 'react'
import { SharedCardWrapper, DescriptionLine, ProgressBar } from './shared-card-wrapper'
import type { NatureCardProps } from './shared-card-wrapper'

export function FlujoCard({ feature, onNavigate }: NatureCardProps) {
  return (
    <SharedCardWrapper feature={feature} onNavigate={onNavigate}>
      <DescriptionLine text={feature.description} />
      <FlowPlaceholder />
      <ProgressBar progress={feature.progress} status={feature.status} />
    </SharedCardWrapper>
  )
}

function FlowPlaceholder() {
  return (
    <div
      className="flex items-center gap-1 py-0.5"
      aria-hidden="true"
      title="Diagrama de flujo disponible próximamente"
    >
      {[0, 1, 2, 3].map((i) => (
        <Fragment key={i}>
          {i > 0 && <div className="h-0.5 w-3 bg-purple-500/30" />}
          <div className="h-2.5 w-2.5 rounded-full border-2 border-purple-500/50 bg-purple-500/10" />
        </Fragment>
      ))}
    </div>
  )
}
