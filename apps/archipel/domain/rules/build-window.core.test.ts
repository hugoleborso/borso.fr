import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import { closeBuildWindow } from './build-window.core';
import { act, happen, makeMainPhase, MOMENT, refusalOf, withHand } from './game-fixture.test-utils';

function openWindow(): GameState {
  return act(makeMainPhase(2, { seatCount: 6, turnTimerSeconds: 90 }), 2, { type: 'end-turn' });
}

// @FollowsBlueprint test-pure-unit
describe('the build window', () => {
  it('lets a waiting seat build a road but not roll', () => {
    const open = withHand(
      { ...openWindow(), roads: [], buildings: [{ vertex: 30, seat: 3, kind: 'settlement' }] },
      3,
      { wood: 1, brick: 1 },
    );
    expect(refusalOf(open, 3, { type: 'roll' })).toBe('wrong-phase');
    expect(refusalOf(open, 2, { type: 'place-road', edge: 37 })).toBe('not-your-turn');
    expect(act(open, 3, { type: 'place-road', edge: 37 }).roads).toEqual([{ edge: 37, seat: 3 }]);
  });

  it('closes once every waiting seat passed, and starts the next turn', () => {
    const open = openWindow();
    const passed = [3, 4, 5, 0].reduce(
      (state, seat) => act(state, seat, { type: 'pass-build-window' }),
      open,
    );
    expect(passed.turn?.buildWindow).toEqual({ seat: 2, remaining: [1] });
    expect(refusalOf(passed, 3, { type: 'pass-build-window' })).toBe('not-your-turn');
    const closed = act(passed, 1, { type: 'pass-build-window' });
    expect([closed.phase, closed.turn, closed.deadlines]).toEqual([
      'roll',
      { seat: 3, number: 2, hasRolled: false, buildWindow: null },
      [{ kind: 'turn-timer', seat: 3, at: '2026-12-20T10:01:30.000Z' }],
    ]);
  });

  it('closes when the server says its time ran out', () => {
    const closed = happen(openWindow(), { type: 'build-window-closed', seat: 2 });
    expect([closed.phase, closed.turn?.seat]).toEqual(['roll', 3]);
  });

  it('refuses a pass or a close outside its window', () => {
    expect(refusalOf(makeMainPhase(2), 2, { type: 'pass-build-window' })).toBe('wrong-phase');
    expect(() => happen(openWindow(), { type: 'build-window-closed', seat: 1 })).toThrow(
      'wrong-phase',
    );
    expect(() => happen(makeMainPhase(2), { type: 'build-window-closed', seat: 2 })).toThrow(
      'wrong-phase',
    );
  });

  it('starts the turn of the seat after the one whose window closed', () => {
    expect(closeBuildWindow(openWindow(), MOMENT).turn?.seat).toBe(3);
  });
});
