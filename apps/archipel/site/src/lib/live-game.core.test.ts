import { describe, expect, it } from 'vitest';
import { buildSocketAddress, isLogBehind, isPageShown, shouldWake } from './live-game.core';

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

describe('isPageShown', () => {
  it('is true only while the page is visible', () => {
    expect(isPageShown('visible')).toBe(true);
    expect(isPageShown('hidden')).toBe(false);
  });
});

describe('shouldWake', () => {
  it('wakes for a new plan only', () => {
    expect(shouldWake('3:turn', null)).toBe(true);
    expect(shouldWake('3:turn', '3:turn')).toBe(false);
  });
});

describe('isLogBehind', () => {
  it('is behind while the last record is older than the view', () => {
    expect(isLogBehind(4, 5)).toBe(true);
    expect(isLogBehind(5, 5)).toBe(false);
    expect(isLogBehind(null, 0)).toBe(true);
  });
});
