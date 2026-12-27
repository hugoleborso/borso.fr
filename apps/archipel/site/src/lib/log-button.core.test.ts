import { describe, expect, it } from 'vitest';
import { makeFixtureView } from './game-cache.test-utils';
import { selectLogButtonShape } from './log-button.core';
import type { RefusalNote } from './log-entries.core';

const REFUSAL: RefusalNote = { id: 1, seat: 0, refusal: 'spot-taken', spot: null, revision: 3 };
const RUSH = {
  interval: 1,
  clock: { kind: 'running', nextRollAt: '2099-12-21T00:00:00.000Z' },
  votedDone: [],
  nextBlockerMover: 0,
} as const;

const playing = (seat: 0 | 1) =>
  ({
    phase: 'main',
    setup: null,
    turn: { seat, number: 4, hasRolled: true, buildWindow: null },
  }) as const;
const LIVE_RUSH = { phase: 'rush-live', setup: null, turn: null, rush: RUSH } as const;

// @FollowsBlueprint test-pure-unit
describe('selectLogButtonShape', () => {
  it('is round on the own turn and wide on another', () => {
    expect(selectLogButtonShape(makeFixtureView(playing(0)), null)).toBe('round');
    expect(selectLogButtonShape(makeFixtureView(playing(1)), null)).toBe('wide');
  });

  it('is round all along a rush, once its opening placement is over', () => {
    expect(selectLogButtonShape(makeFixtureView(LIVE_RUSH), null)).toBe('round');
    const opening = { ...playing(1), phase: 'setup', rush: RUSH } as const;
    expect(selectLogButtonShape(makeFixtureView(opening), null)).toBe('wide');
  });

  it('shows the sentence of a refusal on any turn and in a rush', () => {
    for (const change of [playing(0), playing(1), LIVE_RUSH]) {
      expect(selectLogButtonShape(makeFixtureView(change), REFUSAL)).toBe('refusal');
    }
  });

  it('stays wide for a spectator, who has no other button', () => {
    for (const change of [playing(0), LIVE_RUSH]) {
      const view = makeFixtureView(change, { kind: 'spectator' });
      expect(selectLogButtonShape(view, null)).toBe('wide');
    }
  });
});
