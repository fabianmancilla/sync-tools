import { SharedCardWrapper, DescriptionLine, ProgressBar } from './shared-card-wrapper'
import type { NatureCardProps } from './shared-card-wrapper'

export function ComponenteCard({ feature, onNavigate }: NatureCardProps) {
  return (
    <SharedCardWrapper feature={feature} onNavigate={onNavigate}>
      <DescriptionLine text={feature.description} />
      <ProgressBar progress={feature.progress} status={feature.status} />
    </SharedCardWrapper>
  )
}
