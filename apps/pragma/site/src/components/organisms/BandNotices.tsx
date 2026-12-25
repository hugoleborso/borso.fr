/** @Feature shell */

import { OfflineBanner } from '../molecules/OfflineBanner';
import { useIsOnline } from '../molecules/online-status.hook';

// @FollowsBlueprint molecule-local-state
export function BandNotices(): JSX.Element {
  const isOnline = useIsOnline();
  return <OfflineBanner isOnline={isOnline} waitingCount={0} />;
}
