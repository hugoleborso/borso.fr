import { useTranslation } from 'react-i18next';
import { PulsingDot } from '../atoms/PulsingDot';
import { selectOfflineTitle } from './offline-banner.core';

export interface OfflineBannerProps {
  readonly isOnline: boolean;
  readonly waitingCount: number;
  readonly lastSyncAt: number | null;
  readonly now: number;
}

// @FollowsBlueprint molecule-presentational
export function OfflineBanner(props: OfflineBannerProps): JSX.Element | null {
  const { isOnline, waitingCount, lastSyncAt, now } = props;
  const { t, i18n } = useTranslation();
  const hasChangesWaiting = waitingCount > 0;
  if (isOnline && !hasChangesWaiting) return null;
  const title = selectOfflineTitle({ lastSyncAt, now, locale: i18n.language });
  return (
    <div
      data-top-strip
      role="status"
      aria-live="polite"
      className="flex items-center gap-2.5 border-b border-rule bg-warn-soft px-4 py-2 text-meta text-ink"
    >
      <PulsingDot tone="warn" />
      {isOnline ? null : <span className="font-medium">{t(title.key, title)}</span>}
      <span className="min-w-0">
        {hasChangesWaiting
          ? t('common.waitingChanges', { count: waitingCount })
          : t('common.offlineHint')}
      </span>
    </div>
  );
}
