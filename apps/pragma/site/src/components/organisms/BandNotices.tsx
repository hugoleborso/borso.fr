/** @Feature shell */

import { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { getCurrentTime, readServerTime, subscribeClock } from '../../clock.store';
import { useBandLastSync, useWaitingChangesCount } from '../../lib/band/band-status.hook';
import { createOfflinePillPlace } from '../../lib/offline-pill-place.adapter';
import { useIsOnline } from '../../lib/online-status.hook';
import { OfflineBanner } from '../molecules/OfflineBanner';

// @FollowsBlueprint molecule-local-state
export function BandNotices(): JSX.Element {
  const [place] = useState(createOfflinePillPlace);
  const isOnline = useIsOnline();
  const waitingCount = useWaitingChangesCount(isOnline);
  const lastSyncAt = useBandLastSync();
  const now = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  return (
    <div ref={place.follow} hidden>
      {createPortal(
        <OfflineBanner
          isOnline={isOnline}
          waitingCount={waitingCount}
          lastSyncAt={lastSyncAt}
          now={now}
        />,
        place.element,
      )}
    </div>
  );
}
