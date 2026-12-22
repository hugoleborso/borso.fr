import { describe, expect, it } from 'vitest';
import { IllegalStateError } from '../illegal-state.core';
import {
  findBuilding,
  findRoad,
  isSeatAtTable,
  listSeatsAfter,
  nextSeatAfter,
  refuseBuildingTurn,
  refuseTurnAction,
  requireBuildWindow,
  requireSeat,
  requireSetup,
  requireTurn,
  updateSeat,
} from './game-access.core';
import { makeLobby, makeMainPhase, withBuilding, withRoads } from './game-fixture.test-utils';

// @FollowsBlueprint test-pure-unit
describe('reading a game', () => {
  it('requires a seat that sits at the table', () => {
    const lobby = makeLobby();
    expect(requireSeat(lobby, 3).seat).toBe(3);
    expect(() => requireSeat(lobby, 4)).toThrow(new IllegalStateError('No seat 4 at this table'));
  });

  it('requires a running turn, setup and build window', () => {
    const lobby = makeLobby();
    expect(() => requireTurn(lobby)).toThrow(new IllegalStateError('No turn is running'));
    expect(() => requireSetup(lobby)).toThrow(new IllegalStateError('No setup is running'));
    expect(() => requireBuildWindow(makeMainPhase())).toThrow(
      new IllegalStateError('No build window is open'),
    );
    const window = { seat: 1, remaining: [2] };
    const open = {
      ...makeMainPhase(1),
      turn: { seat: 1, number: 1, hasRolled: true, buildWindow: window },
    };
    expect(requireBuildWindow(open)).toBe(window);
    const setup = { order: [0], step: 0, awaiting: 'settlement' as const, lastBuilding: null };
    expect(requireSetup({ setup })).toBe(setup);
  });

  it('knows which seats sit at the table', () => {
    const lobby = makeLobby();
    expect([0, 3, -1, 4, 1.5].map((seat) => isSeatAtTable(lobby, seat))).toEqual([
      true,
      true,
      false,
      false,
      false,
    ]);
  });

  it('changes one seat and leaves the others', () => {
    const changed = updateSeat(makeLobby(), 2, (current) => ({ ...current, playedKnights: 3 }));
    expect(changed.seats.map((current) => current.playedKnights)).toEqual([0, 0, 3, 0]);
  });

  it('finds a building or road by its spot, or nothing', () => {
    const built = withRoads(withBuilding(makeLobby(), 1, 30), 1, [37]);
    expect(findBuilding(built, 30)).toEqual({ vertex: 30, seat: 1, kind: 'settlement' });
    expect(findBuilding(built, 29)).toBeNull();
    expect(findRoad(built, 37)).toEqual({ edge: 37, seat: 1 });
    expect(findRoad(built, 38)).toBeNull();
  });

  it('goes round the table clockwise', () => {
    const lobby = makeLobby();
    expect([nextSeatAfter(lobby, 1), nextSeatAfter(lobby, 3)]).toEqual([2, 0]);
    expect(listSeatsAfter(lobby, 2)).toEqual([3, 0, 1]);
  });
});

describe('refusing an action out of turn', () => {
  it('refuses in the wrong phase, then out of turn', () => {
    const main = makeMainPhase(1);
    expect(refuseTurnAction(makeLobby(), 1, ['main'])).toBe('wrong-phase');
    expect(refuseTurnAction(main, 2, ['main'])).toBe('not-your-turn');
    expect(refuseTurnAction(main, 1, ['main'])).toBeNull();
  });

  it('lets only the seats still waiting build in a build window', () => {
    const window = { seat: 1, remaining: [2, 3] };
    const open = {
      ...makeMainPhase(1),
      phase: 'build-window' as const,
      turn: { seat: 1, number: 1, hasRolled: true, buildWindow: window },
    };
    expect([1, 2, 3].map((seat) => refuseBuildingTurn(open, seat))).toEqual([
      'not-your-turn',
      null,
      null,
    ]);
    expect(refuseBuildingTurn(makeMainPhase(1), 2)).toBe('not-your-turn');
    expect(refuseBuildingTurn(makeMainPhase(1), 1)).toBeNull();
  });
});
