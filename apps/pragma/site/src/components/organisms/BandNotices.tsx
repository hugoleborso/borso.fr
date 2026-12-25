/** @Feature shell */

import { useSyncExternalStore } from 'react';
import { getCurrentTime, readServerTime, subscribeClock } from '../../clock.store';
import { useBandLastSync, useWaitingChangesCount } from '../../lib/band/band-status.hook';
import { OfflineBanner } from '../molecules/OfflineBanner';
import { useIsOnline } from '../molecules/online-status.hook';

// @FollowsBlueprint molecule-local-state
export function BandNotices(): JSX.Element {
  const isOnline = useIsOnline();
  const waitingCount = useWaitingChangesCount(isOnline);
  const lastSyncAt = useBandLastSync();
  const now = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  return (
    <OfflineBanner
      isOnline={isOnline}
      waitingCount={waitingCount}
      lastSyncAt={lastSyncAt}
      now={now}
    />
  );
}
