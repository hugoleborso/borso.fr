// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { GameCache } from './game-cache.core';
import { makeFixtureCache } from './game-cache.test-utils';
import { useHeldRoll } from './held-roll.hook';

const BEFORE = makeFixtureCache();

function rolledAt(revision: number, handCount: number): GameCache {
  const roll = { roller: 1, dice: [3, 4], eventDie: null, revision } as const;
  const seats = BEFORE.view.seats.map((seat) => ({ ...seat, handCount }));
  return { ...BEFORE, view: { ...BEFORE.view, seats, diceHistory: [roll] } };
}

function hold(cache: GameCache) {
  return renderHook(({ game }) => useHeldRoll(game), { initialProps: { game: cache } });
}

function countCards({ view }: GameCache): number | undefined {
  return view.seats[0]?.handCount;
}

// @FollowsBlueprint test-hook-probe
describe('useHeldRoll', () => {
  afterEach(cleanup);

  it('shows a game opened after a roll as it is, with no dice tumbling', () => {
    const opened = rolledAt(4, 6);
    const { result } = hold(opened);
    expect(result.current.shown).toBe(opened);
    expect(result.current.tumbling).toBeNull();
  });

  it('holds the cards of before while a new roll tumbles, until it settles', () => {
    const { result, rerender } = hold(BEFORE);
    const rolled = rolledAt(4, 6);
    rerender({ game: rolled });
    expect(result.current.tumbling).toBe(4);
    expect(countCards(result.current.shown)).toBe(countCards(BEFORE));
    expect(result.current.shown.view.diceHistory).toBe(rolled.view.diceHistory);
    act(() => result.current.settle());
    expect(result.current.tumbling).toBeNull();
    expect(result.current.shown).toBe(rolled);
  });

  it('holds the cards of the last move before the roll, not those the screen opened on', () => {
    const { result, rerender } = hold(BEFORE);
    rerender({ game: { ...rolledAt(4, 3), view: { ...rolledAt(4, 3).view, diceHistory: [] } } });
    expect(result.current.tumbling).toBeNull();
    expect(countCards(result.current.shown)).toBe(3);
    rerender({ game: rolledAt(5, 8) });
    expect(result.current.tumbling).toBe(5);
    expect(countCards(result.current.shown)).toBe(3);
  });

  it('holds the cards of before the first of two rolls when the second lands on a tumble', () => {
    const { result, rerender } = hold(rolledAt(4, 2));
    rerender({ game: rolledAt(5, 6) });
    rerender({ game: rolledAt(6, 9) });
    expect(result.current.tumbling).toBe(6);
    expect(countCards(result.current.shown)).toBe(2);
    act(() => result.current.settle());
    expect(countCards(result.current.shown)).toBe(9);
  });
});
