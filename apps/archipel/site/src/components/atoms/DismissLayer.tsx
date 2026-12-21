import { useEffect } from 'react';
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

  // eslint-disable-next-line borso/no-use-effect -- synchronises with an external system: the document's keyboard, whose Escape closes what this layer lies under wherever the focus is, and the listener has to go with the layer
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      const isEscape = event.key === 'Escape';
      if (isEscape) onDismiss();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [onDismiss]);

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
