import { describe, expect, it } from 'vitest';
import {
  FIXTURE_CODE,
  FIXTURE_TABLE,
  makeFixtureCache,
  makeFixtureView,
} from './game-cache.test-utils';
import { selectResumableGame } from './home-screen.core';

const TURN = { seat: 0, number: 5, hasRolled: false, buildWindow: null };

// @FollowsBlueprint test-pure-unit
describe('selectResumableGame', () => {
  it('offers nothing without a game, after its end or to a spectator', () => {
    expect(selectResumableGame(undefined)).toBeNull();
    expect(selectResumableGame(makeFixtureCache({ status: 'finished' }))).toBeNull();
    expect(
      selectResumableGame(makeFixtureCache({ view: makeFixtureView({}, { kind: 'spectator' }) })),
    ).toBeNull();
  });

  it('offers a lobby with the colours seated so far', () => {
    expect(
      selectResumableGame(makeFixtureCache({ status: 'lobby', table: FIXTURE_TABLE.slice(0, 2) })),
    ).toEqual({
      code: FIXTURE_CODE,
      status: 'lobby',
      mode: 'classic',
      colours: ['red', 'blue'],
      points: 0,
      pointTarget: 10,
      isOwnTurn: false,
    });
  });

  it('tells a live game whose turn it is', () => {
    const live = makeFixtureCache({
      view: makeFixtureView({ phase: 'main', setup: null, turn: TURN }),
    });
    expect(selectResumableGame(live)).toMatchObject({
      status: 'live',
      colours: ['red', 'blue', 'orange', 'white'],
      isOwnTurn: true,
    });
    const other = makeFixtureCache({
      view: makeFixtureView({ phase: 'main', setup: null, turn: { ...TURN, seat: 1 } }),
    });
    expect(selectResumableGame(other)?.isOwnTurn).toBe(false);
  });
});

describe('selectResumableGame colours', () => {
  it('shows the colours seated so far in a lobby and every seat in a live game', () => {
    const lobby = makeFixtureCache({ status: 'lobby', table: FIXTURE_TABLE.slice(0, 2) });
    expect(selectResumableGame(lobby)?.colours).toEqual(['red', 'blue']);
    const live = makeFixtureCache({ table: FIXTURE_TABLE.slice(0, 2) });
    expect(selectResumableGame(live)?.colours).toHaveLength(4);
  });
});
