import { ApiError } from '../api-failure.core';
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

export type GroupRefusal = 'session-required' | 'not-a-member';

const UNAUTHORIZED_STATUS = 401;
const FORBIDDEN_STATUS = 403;
const GROUP_READ_RETRIES = 1;

const REFUSAL_BY_STATUS: ReadonlyMap<number, GroupRefusal> = new Map([
  [UNAUTHORIZED_STATUS, 'session-required'],
  [FORBIDDEN_STATUS, 'not-a-member'],
]);

export const REFUSAL_MESSAGE_KEY = {
  'session-required': 'refused.withoutSession',
  'not-a-member': 'refused.notMember',
} as const satisfies Record<GroupRefusal, string>;

// @FollowsBlueprint core-code-for-any-rejection
export function selectGroupRefusal(failure: unknown): GroupRefusal | null {
  if (!(failure instanceof ApiError)) return null;
  return REFUSAL_BY_STATUS.get(failure.status) ?? null;
}

// @FollowsBlueprint core-decision
export function shouldRetryGroupRead(failureCount: number, failure: unknown): boolean {
  return selectGroupRefusal(failure) === null && failureCount < GROUP_READ_RETRIES;
}
