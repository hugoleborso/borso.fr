import { useEscapeKey } from '@site/lib/escape-key.hook';
import { useTranslation } from 'react-i18next';

export type DismissLayerTone = 'sheet' | 'scrim' | 'clear';

const LAYER_CLASS_BY_TONE = {
  sheet: 'absolute inset-0 bg-black/25',
  scrim: 'fixed inset-0 bg-scrim',
  clear: 'absolute inset-0 bg-transparent',
} as const satisfies Record<DismissLayerTone, string>;

interface DismissLayerProps {
  readonly tone: DismissLayerTone;
  readonly onDismiss: () => void;
}

// @FollowsBlueprint atom-plain
export function DismissLayer({ tone, onDismiss }: DismissLayerProps) {
  const { t } = useTranslation('common');

  useEscapeKey(onDismiss, 'layer');

  return (
    <button
      type="button"
      aria-label={t('sheet.close')}
      className={LAYER_CLASS_BY_TONE[tone]}
      onClick={onDismiss}
      tabIndex={-1}
    />
  );
}
