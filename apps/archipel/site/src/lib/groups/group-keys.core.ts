import type { GroupLiveGame } from './groups.queries';

// @FollowsBlueprint core-lookup-table
export const LIVE_GAME_KEY = {
  lobby: 'live.lobby',
  live: 'live.live',
} as const satisfies Record<GroupLiveGame['status'], string>;
