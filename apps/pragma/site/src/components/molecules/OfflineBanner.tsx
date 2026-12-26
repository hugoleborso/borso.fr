import { useTranslation } from 'react-i18next';
import { PulsingDot } from '../atoms/PulsingDot';

export interface OfflineBannerProps {
  readonly isOnline: boolean;
  readonly waitingCount: number;
}

// @FollowsBlueprint molecule-presentational
export function OfflineBanner({ isOnline, waitingCount }: OfflineBannerProps): JSX.Element | null {
  const { t } = useTranslation();
  const hasChangesWaiting = waitingCount > 0;
  if (isOnline && !hasChangesWaiting) return null;
  return (
    <div
      data-top-strip
      role="status"
      aria-live="polite"
      className="flex items-center gap-2.5 border-b border-rule bg-warn-soft px-4 py-2 low-phone:py-1 text-meta text-ink low-phone:text-label"
    >
      <PulsingDot tone="warn" />
      {isOnline ? null : (
        <span className="font-medium low-phone:shrink-0">{t('common.offlineTitle')}</span>
      )}
      <span className="min-w-0">
        {hasChangesWaiting
          ? t('common.waitingChanges', { count: waitingCount })
          : t('common.offlineHint')}
      </span>
    </div>
  );
}
