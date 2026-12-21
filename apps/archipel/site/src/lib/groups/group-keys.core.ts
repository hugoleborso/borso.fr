import type { MomentDay } from '../history/history-format.utils';
import type { GroupLiveGame } from './groups.queries';

// @FollowsBlueprint core-lookup-table
export const LIVE_GAME_KEY = {
  lobby: 'live.lobby',
  live: 'live.live',
} as const satisfies Record<GroupLiveGame['status'], string>;

export const REPLAY_GAME_KEY = {
  today: 'games.replayToday',
  yesterday: 'games.replayYesterday',
  earlier: 'games.replayEarlier',
} as const satisfies Record<MomentDay, string>;
