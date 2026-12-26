import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../atoms/Icon';

// @FollowsBlueprint molecule-presentational
export function OfflineBanner(): JSX.Element {
  const { t } = useTranslation();
  return (
    <div role="status" className="px-4 pt-3 short:pt-1.5 h-(--offline-banner-height)">
      <div className="flex items-center gap-2 h-full px-3 rounded-md text-body-sm bg-warning-soft text-warning">
        <Icon name="offline" size={16} />
        <span>{t('common.offline')}</span>
      </div>
    </div>
  );
}
