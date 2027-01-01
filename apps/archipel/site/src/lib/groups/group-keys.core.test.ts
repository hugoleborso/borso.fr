import { describe, expect, it } from 'vitest';
import { ApiError } from '@borso/shared/http/api-failure';
import {
  LIVE_GAME_KEY,
  REFUSAL_MESSAGE_KEY,
  selectGroupRefusal,
  shouldRetryGroupRead,
} from './group-keys.core';

// @FollowsBlueprint test-pure-unit
describe('the banner of a group game still open', () => {
  it('has one line for a game waiting for players and one for a game in progress', () => {
    expect(LIVE_GAME_KEY).toStrictEqual({ lobby: 'live.lobby', live: 'live.live' });
  });
});

describe('the refusal a group read answers', () => {
  it('reads a missing session, a reader outside the group and a group that does not exist apart from a load failure', () => {
    expect(selectGroupRefusal(new ApiError(401, 'session-required'))).toBe('session-required');
    expect(selectGroupRefusal(new ApiError(403, 'not-a-member'))).toBe('not-a-member');
    expect(selectGroupRefusal(new ApiError(404, 'group-not-found'))).toBe('not-found');
    expect(selectGroupRefusal(new ApiError(400, 'value-out-of-range'))).toBe('not-found');
    expect(selectGroupRefusal(new ApiError(500, 'unexpected-failure'))).toBeNull();
    expect(selectGroupRefusal(new ApiError(502, 'unexpected-failure'))).toBeNull();
    expect(selectGroupRefusal(new Error('offline'))).toBeNull();
    expect(selectGroupRefusal(null)).toBeNull();
  });

  it('says each refusal in its own sentence', () => {
    expect(REFUSAL_MESSAGE_KEY).toStrictEqual({
      'session-required': 'refused.withoutSession',
      'not-a-member': 'refused.notMember',
      'not-found': 'refused.notFound',
    });
  });

  it('retries a load failure once and never a refusal, which no retry changes', () => {
    const failure = new ApiError(500, 'unexpected-failure');
    expect(shouldRetryGroupRead(0, failure)).toBe(true);
    expect(shouldRetryGroupRead(1, failure)).toBe(false);
    expect(shouldRetryGroupRead(0, new ApiError(401, 'session-required'))).toBe(false);
    expect(shouldRetryGroupRead(0, new ApiError(403, 'not-a-member'))).toBe(false);
    expect(shouldRetryGroupRead(0, new ApiError(404, 'group-not-found'))).toBe(false);
  });
});
