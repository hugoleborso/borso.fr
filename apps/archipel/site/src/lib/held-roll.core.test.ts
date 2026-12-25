import { describe, expect, it } from 'vitest';
import { makeFixtureCache } from './game-cache.test-utils';
import { holdRoll, isRollTumbling, settleGame } from './held-roll.core';
import type { GameCache } from './game-cache.core';

function rolledAt(revision: number, change: Partial<GameCache> = {}): GameCache {
  const cache = makeFixtureCache(change);
  const roll = { roller: 1, dice: [3, 4], eventDie: null, revision } as const;
  return { ...cache, view: { ...cache.view, diceHistory: [roll] } };
}

// @FollowsBlueprint test-pure-unit
describe('isRollTumbling', () => {
  it('is true from a new roll of the same game until it is settled', () => {
    const before = settleGame(makeFixtureCache());
    const first = settleGame(rolledAt(4));
    expect(before.roll).toBeNull();
    expect(isRollTumbling(first, before)).toBe(true);
    expect(isRollTumbling(settleGame(rolledAt(9)), first)).toBe(true);
    expect(isRollTumbling(first, first)).toBe(false);
    expect(isRollTumbling(before, first)).toBe(false);
    expect(isRollTumbling(settleGame(rolledAt(4, { code: 'AB2CD' })), before)).toBe(false);
  });
});

describe('holdRoll', () => {
  it('keeps the log, the cards and the bank of before, and the rest of the game live', () => {
    const fixture = makeFixtureCache();
    const seats = fixture.view.seats.map((seat, index) => ({ ...seat, handCount: index + 1 }));
    const before = { ...fixture, view: { ...fixture.view, seats } };
    const { view } = before;
    const now: GameCache = {
      ...rolledAt(4),
      status: 'finished',
      log: [],
      harvest: { revision: 4, gains: [] },
      view: {
        ...rolledAt(4).view,
        revision: 4,
        phase: 'main',
        bank: { wood: 1 },
        ownHand: null,
        seats: view.seats.map((seat) => ({ ...seat, handCount: 7, publicVictoryPoints: 5 })),
      },
    };
    const held = holdRoll(now, before);
    expect(held.log).toBe(before.log);
    expect(held.harvest).toBe(before.harvest);
    expect(held.view.bank).toBe(view.bank);
    expect(held.view.ownHand).toBe(view.ownHand);
    expect(held.view.seats.map((seat) => seat.handCount)).toEqual([1, 2, 3, 4]);
    expect(held.view.seats[0]?.publicVictoryPoints).toBe(5);
    expect([held.status, held.view.phase, held.view.revision]).toEqual(['finished', 'main', 4]);
    const joined = holdRoll(now, { ...before, view: { ...view, seats: [] } });
    expect(joined.view.seats[0]?.handCount).toBe(7);
  });
});
