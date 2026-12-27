import { describe, expect, it } from 'vitest';
import { ApiError } from '../api.client';
import { isVotingRoundClosed } from './voting-round-refusal.core';

const CLOSED = { error: 'round-closed' };

// @FollowsBlueprint test-pure-unit
describe('isVotingRoundClosed', () => {
  it('reads the reason the server gives, not its status', () => {
    expect(isVotingRoundClosed(new ApiError(409, 'vote 409', CLOSED))).toBe(true);
    expect(isVotingRoundClosed(new ApiError(409, 'vote 409', { error: 'duplicate-vote' }))).toBe(
      false,
    );
    expect(isVotingRoundClosed(new ApiError(409, 'vote 409', null))).toBe(false);
  });

  it('reads nothing from an error that is no answer of the API', () => {
    expect(isVotingRoundClosed(Object.assign(new Error('vote 409'), { body: CLOSED }))).toBe(false);
    expect(isVotingRoundClosed(null)).toBe(false);
  });
});
