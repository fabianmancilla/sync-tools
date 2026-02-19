import {
  SharedCardWrapper,
  DescriptionLine,
  ProgressBar,
  KeywordChips,
} from './shared-card-wrapper'
import type { NatureCardProps } from './shared-card-wrapper'

export function PantallaCard({ feature, onNavigate }: NatureCardProps) {
  return (
    <SharedCardWrapper feature={feature} onNavigate={onNavigate}>
      <DescriptionLine text={feature.description} />
      <ProgressBar progress={feature.progress} status={feature.status} />
      <KeywordChips keywords={feature.keywords} />
    </SharedCardWrapper>
  )
}
