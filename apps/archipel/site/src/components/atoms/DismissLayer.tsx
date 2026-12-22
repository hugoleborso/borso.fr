import { useEscapeKey } from '@site/lib/escape-key.hook';
import { useTranslation } from 'react-i18next';

export type DimStrength = 'light' | 'medium' | 'strong' | 'deep';
export type DismissLayerTone = DimStrength | 'clear';
export type DismissLayerReach = 'parent' | 'screen';

const LAYER_CLASS_BY_TONE = {
  light: 'bg-scrim',
  medium: 'bg-scrim-medium',
  strong: 'bg-scrim-strong',
  deep: 'bg-scrim-deep',
  clear: 'bg-transparent',
} as const satisfies Record<DismissLayerTone, string>;

const LAYER_CLASS_BY_REACH = {
  parent: 'absolute inset-0',
  screen: 'fixed inset-0',
} as const satisfies Record<DismissLayerReach, string>;

interface DismissLayerProps {
  readonly tone: DismissLayerTone;
  readonly reach?: DismissLayerReach;
  readonly onDismiss: (() => void) | null;
}

// @FollowsBlueprint atom-plain
export function DismissLayer({ tone, reach = 'parent', onDismiss }: DismissLayerProps) {
  const { t } = useTranslation('common');

  useEscapeKey(onDismiss, 'layer');

  const className = `${LAYER_CLASS_BY_REACH[reach]} ${LAYER_CLASS_BY_TONE[tone]}`;
  if (onDismiss === null) return <span aria-hidden="true" className={className} />;
  return (
    <button
      type="button"
      aria-label={t('sheet.close')}
      className={className}
      onClick={onDismiss}
      tabIndex={-1}
    />
  );
}
