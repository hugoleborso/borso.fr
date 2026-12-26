import { useTranslation } from 'react-i18next';
import { PulsingDot } from '../atoms/PulsingDot';
import { selectOfflineTitle } from './offline-banner.core';

const PART_SEPARATOR = ' · ';

export interface OfflineBannerProps {
  readonly isOnline: boolean;
  readonly waitingCount: number;
  readonly lastSyncAt: number | null;
  readonly now: number;
}

function joinParts(...parts: readonly (string | null)[]): string {
  return parts.filter((part) => part !== null).join(PART_SEPARATOR);
}

// @FollowsBlueprint molecule-presentational
export function OfflineBanner(props: OfflineBannerProps): JSX.Element | null {
  const { isOnline, waitingCount, lastSyncAt, now } = props;
  const { t, i18n } = useTranslation();
  const hasChangesWaiting = waitingCount > 0;
  if (isOnline && !hasChangesWaiting) return null;
  const title = selectOfflineTitle({ lastSyncAt, now, locale: i18n.language });
  const state = isOnline ? null : joinParts(t('common.offlineTitle'), title.shortDate);
  const sentence = joinParts(
    isOnline ? null : t(title.key, title),
    hasChangesWaiting ? t('common.waitingChanges', { count: waitingCount }) : null,
  );
  const count = hasChangesWaiting ? t('common.waitingCount', { count: waitingCount }) : null;
  const bareCount = hasChangesWaiting ? String(waitingCount) : null;
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={sentence}
      className="flex h-6 items-center gap-1.5 rounded-pill bg-warn-soft px-1.5 text-label whitespace-nowrap text-ink group-data-[extent=dot]/pill:h-auto group-data-[extent=dot]/pill:p-0"
    >
      <PulsingDot tone="warn" />
      <span className="sr-only">{sentence}</span>
      <span aria-hidden="true" className="hidden group-data-[extent=whole]/pill:inline">
        {joinParts(state, count)}
      </span>
      <span aria-hidden="true" className="hidden group-data-[extent=short]/pill:inline">
        {joinParts(state, bareCount)}
      </span>
      <span aria-hidden="true" className="hidden group-data-[extent=state]/pill:inline">
        {state ?? bareCount}
      </span>
    </div>
  );
}
