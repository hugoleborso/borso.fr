/** @Feature shell */

import { outbox } from '../../lib/api.client';
import { OfflineBanner } from '../molecules/OfflineBanner';
import { useIsOnline } from '../molecules/online-status.hook';
import { useOutbox } from '../molecules/outbox.hook';
import { RefusedChangeNotice } from '../molecules/RefusedChangeNotice';

// @FollowsBlueprint molecule-local-state
export function OutboxNotices(): JSX.Element {
  const isOnline = useIsOnline();
  const { waitingCount, refused } = useOutbox();
  const [oldestRefusal] = refused;
  return (
    <>
      <OfflineBanner isOnline={isOnline} waitingCount={waitingCount} />
      {oldestRefusal === undefined ? null : (
        <RefusedChangeNotice
          key={oldestRefusal.key}
          change={oldestRefusal}
          onSendAgain={() => void outbox.sendAgain(oldestRefusal.key)}
          onDismiss={() => void outbox.dismissRefusal(oldestRefusal.key)}
        />
      )}
    </>
  );
}
