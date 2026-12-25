/** @Feature shell */

import { OfflineBanner } from '../molecules/OfflineBanner';
import { useIsOnline } from '../molecules/online-status.hook';
import { useOutbox } from '../molecules/outbox.hook';

// @FollowsBlueprint molecule-local-state
export function OutboxNotices(): JSX.Element {
  const isOnline = useIsOnline();
  const { waitingCount } = useOutbox();
  return <OfflineBanner isOnline={isOnline} waitingCount={waitingCount} />;
}
