import type { SeatView } from '@domain/views/seat-view.types';
import { describe, expect, it } from 'vitest';
import { type ActionRowState, selectActionRowPlace, selectBuildAccess } from './build-access.core';
import { makeFixtureView } from './game-cache.test-utils';

const CLOSED = { button: null, isInOwnSeat: false, isPanelOpen: false };

function viewDuring(seat: 0 | 1, change: Partial<SeatView> = {}): SeatView {
  const turn = { seat, number: 4, hasRolled: true, buildWindow: null };
  return makeFixtureView({ phase: 'main', setup: null, turn, ...change });
}

function rowOf(change: Partial<ActionRowState> = {}): ActionRowState {
  return { mode: 'build', log: null, chosenBuild: null, isPanelAsked: false, ...change };
}

// @FollowsBlueprint test-pure-unit
describe('selectBuildAccess', () => {
  it.each([null, 'round'] as const)('writes « Construire » beside a log drawn as %s', (log) => {
    expect(selectBuildAccess(viewDuring(0), rowOf({ log }))).toStrictEqual({
      button: 'worded',
      isInOwnSeat: false,
      isPanelOpen: false,
    });
  });

  it('starts a plan from the own seat while the latest line fills the row', () => {
    expect(selectBuildAccess(viewDuring(1), rowOf({ log: 'wide' }))).toStrictEqual({
      button: null,
      isInOwnSeat: true,
      isPanelOpen: false,
    });
  });

  it('draws a round button beside the latest line while a plan is being placed', () => {
    const row = rowOf({ log: 'wide', chosenBuild: 'road' });
    expect(selectBuildAccess(viewDuring(1), row)).toMatchObject({
      button: 'round',
      isInOwnSeat: false,
    });
  });

  it('leaves the row to the sentence of a refusal, even with a plan being placed', () => {
    const row = rowOf({ log: 'refusal', chosenBuild: 'road' });
    expect(selectBuildAccess(viewDuring(1), row)).toMatchObject({
      button: null,
      isInOwnSeat: true,
    });
  });

  it('opens the panel once it is asked for', () => {
    expect(selectBuildAccess(viewDuring(0), rowOf({ isPanelAsked: true })).isPanelOpen).toBe(true);
  });

  it.each(['setup', 'draft'] as const)('builds nothing during %s', (mode) => {
    const row = rowOf({ mode, isPanelAsked: true });
    expect(selectBuildAccess(viewDuring(0), row)).toStrictEqual(CLOSED);
  });

  it('builds nothing for a spectator, nor while the seat owes a decision', () => {
    const row = rowOf({ isPanelAsked: true });
    const watching = makeFixtureView({ phase: 'main', setup: null }, { kind: 'spectator' });
    expect(selectBuildAccess(watching, row)).toStrictEqual(CLOSED);
    const owing = viewDuring(0, {
      phase: 'awaiting-decisions',
      pending: [{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }],
    });
    expect(selectBuildAccess(owing, row)).toStrictEqual(CLOSED);
  });
});

describe('selectActionRowPlace', () => {
  it('goes under the board on a phone, and beside the hand of a player on a wide table', () => {
    expect(selectActionRowPlace(false, false)).toBe('under-the-board');
    expect(selectActionRowPlace(false, true)).toBe('under-the-board');
    expect(selectActionRowPlace(true, false)).toBe('beside-the-hand');
    expect(selectActionRowPlace(true, true)).toBeNull();
  });
});
