import { describe, expect, it } from 'vitest';
import { ROW_MODE_KEY, selectRowStateKey, selectRowStatusKey } from './history-keys.core';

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

describe('the state a history row says aloud', () => {
  it('names a game still open by its state', () => {
    expect(selectRowStateKey('lobby', null, null)).toBe('row.state.lobby');
    expect(selectRowStateKey('live', null, null)).toBe('row.state.live');
  });

  it('names a finished game by who won, and by the reader’s points when the reader won', () => {
    expect(selectRowStateKey('finished', 0, 10)).toBe('row.state.won');
    expect(selectRowStateKey('finished', 1, null)).toBe('row.state.lost');
    expect(selectRowStateKey('finished', null, null)).toBe('row.state.noWinner');
  });

  it('names the mode in the words of the spoken row', () => {
    expect(ROW_MODE_KEY).toStrictEqual({ classic: 'row.mode.classic', rush: 'row.mode.rush' });
  });
});
