import { describe, expect, it } from 'vitest';
import { LIVE_GAME_KEY } from './group-keys.core';

// @FollowsBlueprint test-pure-unit
describe('the banner of a group game still open', () => {
  it('has one line for a game waiting for players and one for a game in progress', () => {
    expect(LIVE_GAME_KEY).toStrictEqual({ lobby: 'live.lobby', live: 'live.live' });
  });
});
