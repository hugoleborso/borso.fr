import { describe, expect, it } from 'vitest';
import { selectRowStatusKey } from './history-keys.core';

// @FollowsBlueprint test-pure-unit
describe('the line under a game in the history', () => {
  it('names the mode of a finished game', () => {
    expect(selectRowStatusKey('finished', 'rush')).toBe('mode.rush');
    expect(selectRowStatusKey('finished', 'classic')).toBe('mode.classic');
  });

  it('names the state of a game still open', () => {
    expect(selectRowStatusKey('lobby', 'classic')).toBe('status.lobby');
    expect(selectRowStatusKey('live', 'rush')).toBe('status.live');
  });
});
