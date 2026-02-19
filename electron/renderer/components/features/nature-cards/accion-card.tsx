import { SharedCardWrapper, DescriptionLine, KeywordChips } from './shared-card-wrapper'
import type { NatureCardProps } from './shared-card-wrapper'

export function AccionCard({ feature, onNavigate }: NatureCardProps) {
  return (
    <SharedCardWrapper feature={feature} onNavigate={onNavigate}>
      <DescriptionLine text={feature.description} />
      <KeywordChips keywords={feature.keywords} />
    </SharedCardWrapper>
  )
}
