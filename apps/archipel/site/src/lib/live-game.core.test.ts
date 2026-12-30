import { describe, expect, it } from 'vitest';
import { buildSocketAddress, isLogBehind, shouldCatchUp, shouldReconnect } from './live-game.core';

// @FollowsBlueprint test-pure-unit
describe('buildSocketAddress', () => {
  it('adds the code and the seat token', () => {
    expect(buildSocketAddress('wss://socket.example/live', 'KX7PQ', 'secret')).toBe(
      'wss://socket.example/live?code=KX7PQ&token=secret',
    );
  });

  it('leaves the token out for a spectator', () => {
    expect(buildSocketAddress('wss://socket.example/live', 'KX7PQ', null)).toBe(
      'wss://socket.example/live?code=KX7PQ',
    );
  });
});

describe('shouldReconnect', () => {
  const DROPPED = { isGameLeft: false, isPageParked: false, isLatest: true };

  it('opens a new socket after the latest one dropped', () => {
    expect(shouldReconnect(DROPPED)).toBe(true);
    expect(shouldReconnect({ ...DROPPED, isLatest: false })).toBe(false);
  });

  it('stays closed once the game is left or the page is parked', () => {
    expect(shouldReconnect({ ...DROPPED, isGameLeft: true })).toBe(false);
    expect(shouldReconnect({ ...DROPPED, isPageParked: true })).toBe(false);
  });
});

describe('shouldCatchUp', () => {
  it('catches up only while the page is visible and not parked', () => {
    expect(shouldCatchUp(false, 'visible')).toBe(true);
    expect(shouldCatchUp(false, 'hidden')).toBe(false);
    expect(shouldCatchUp(true, 'visible')).toBe(false);
  });
});

describe('isLogBehind', () => {
  it('is behind while the last record is older than the view', () => {
    expect(isLogBehind(4, 5)).toBe(true);
    expect(isLogBehind(5, 5)).toBe(false);
    expect(isLogBehind(null, 0)).toBe(true);
  });
});
