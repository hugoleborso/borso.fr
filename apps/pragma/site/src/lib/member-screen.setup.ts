/** @Feature auth */

import { startSessionBand } from './band/band.setup';
import { noteMemberScreen } from './failure-notice.store';
import { keepBandLive } from './live-invalidation.setup';
import { queryClient } from './query-client.setup';
import { startTakeQueue } from './take-queue.setup';

// @FollowsBlueprint machine-singleton
export function openMemberScreen(): () => void {
  const forgetScreen = noteMemberScreen();
  const stopLive = keepBandLive();
  startSessionBand(queryClient);
  startTakeQueue();
  return () => {
    stopLive();
    forgetScreen();
  };
}
