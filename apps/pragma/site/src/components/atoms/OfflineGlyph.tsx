import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, type IconSize } from './Icon';

export interface OfflineGlyphProps {
  readonly id?: string;
  readonly size?: IconSize;
  readonly className?: string;
}

// @FollowsBlueprint atom-plain
export function OfflineGlyph(props: OfflineGlyphProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <Icon
      name="offline"
      role="img"
      aria-hidden={false}
      aria-label={t('common.needsNetwork')}
      {...props}
    />
  );
}
