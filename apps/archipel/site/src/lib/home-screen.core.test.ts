import { describe, expect, it } from 'vitest';
import { FIXTURE_CODE, makeFixtureCache, makeFixtureView } from './game-cache.test-utils';
import { selectResumableGame } from './home-screen.core';

const TURN = { seat: 0, number: 5, hasRolled: false, buildWindow: null };

function playedBy(seat: number) {
  return makeFixtureCache({
    view: makeFixtureView({ phase: 'main', setup: null, turn: { ...TURN, seat } }),
  });
}

// @FollowsBlueprint test-pure-unit
describe('selectResumableGame', () => {
  it('offers nothing without a game, after its end or to a spectator', () => {
    expect(selectResumableGame(undefined)).toBeNull();
    expect(selectResumableGame(makeFixtureCache({ status: 'finished' }))).toBeNull();
    expect(
      selectResumableGame(makeFixtureCache({ view: makeFixtureView({}, { kind: 'spectator' }) })),
    ).toBeNull();
  });

  it('leads back to an open lobby, whoever sits there', () => {
    expect(selectResumableGame(makeFixtureCache({ status: 'lobby' }))).toStrictEqual({
      code: FIXTURE_CODE,
      labelKey: 'resume.lobby',
    });
  });

  it('tells a live game whose turn it is', () => {
    expect(selectResumableGame(playedBy(0))).toStrictEqual({
      code: FIXTURE_CODE,
      labelKey: 'resume.ownTurn',
    });
    expect(selectResumableGame(playedBy(1))?.labelKey).toBe('resume.game');
  });
});
