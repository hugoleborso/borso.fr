import { describe, expect, it } from 'vitest';
import { FIXTURE_TABLE } from './game-cache.test-utils';
import {
  planWake,
  selectWakeRank,
  WAKE_STAGGER_MILLISECONDS,
  type WakeInput,
  waitBeforeWake,
} from './deadline-wake.core';

const EARLY = '2026-12-20T10:00:00.000Z';
const LATE = '2026-12-20T10:01:00.000Z';

const INPUT: WakeInput = {
  revision: 7,
  deadlines: [
    { kind: 'turn-timer', seat: 1, at: LATE },
    { kind: 'bot-due', seat: 2, at: EARLY },
  ],
  viewer: { kind: 'seat', seat: 3 },
  connectedSeats: [3, 2, 0],
  table: FIXTURE_TABLE,
};

// @FollowsBlueprint test-pure-unit
describe('selectWakeRank', () => {
  it('ranks the viewer among the connected people, bots left out', () => {
    expect(selectWakeRank(INPUT)).toBe(1);
    expect(selectWakeRank({ ...INPUT, viewer: { kind: 'seat', seat: 0 } })).toBe(0);
  });

  it('puts a spectator or an absent seat after every connected person', () => {
    expect(selectWakeRank({ ...INPUT, viewer: { kind: 'spectator' } })).toBe(2);
    expect(selectWakeRank({ ...INPUT, viewer: { kind: 'seat', seat: 1 } })).toBe(2);
  });
});

describe('planWake', () => {
  it('wakes the server at the earliest deadline, staggered by rank', () => {
    expect(planWake(INPUT)).toEqual({
      key: `7:bot-due:${EARLY}`,
      revision: 7,
      at: Date.parse(EARLY) + WAKE_STAGGER_MILLISECONDS,
    });
  });

  it('plans nothing without a deadline', () => {
    expect(planWake({ ...INPUT, deadlines: [] })).toBeNull();
  });
});

describe('waitBeforeWake', () => {
  it('waits until the plan, never less than nothing', () => {
    const plan = { key: 'k', revision: 1, at: Date.parse(LATE) };
    expect(waitBeforeWake(plan, Date.parse(EARLY))).toBe(60_000);
    expect(waitBeforeWake(plan, Date.parse(LATE) + 5)).toBe(0);
  });
});
