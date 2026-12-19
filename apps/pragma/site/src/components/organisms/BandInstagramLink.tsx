/** @Feature concert-registrations */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { iconButtonVariants } from '../atoms/button.variants';
import { Icon } from '../atoms/Icon';
import { NEW_TAB_ATTRIBUTES } from '../atoms/new-tab.utils';

const PRAGMA_INSTAGRAM_URL = 'https://www.instagram.com/pragma.musik/';

// @FollowsBlueprint organism-presentational
export function BandInstagramLink(): JSX.Element {
  const { t } = useTranslation();
  return (
    <a
      href={PRAGMA_INSTAGRAM_URL}
      {...NEW_TAB_ATTRIBUTES}
      aria-label={t('concerts.instagram')}
      title={t('concerts.instagram')}
      className={iconButtonVariants()}
    >
      <Icon name="instagram" size="lg" />
    </a>
  );
}
