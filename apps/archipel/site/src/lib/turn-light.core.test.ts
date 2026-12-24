import type { PlayerColour } from '@domain/game-settings.types';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { describe, expect, it } from 'vitest';
import { makeFixtureView } from './game-cache.test-utils';
import { lightTurn, selectTurnSeat } from './turn-light.core';

const COLOURS: readonly PlayerColour[] = ['red', 'blue', 'orange', 'white'];
const PLAYED = { phase: 'main', setup: null } as const;

function turnOf(seat: 0 | 1) {
  return { seat, number: 3, hasRolled: true, buildWindow: null };
}

// @FollowsBlueprint test-pure-unit
describe('lightTurn', () => {
  it('takes the colour of the seat whose turn it is, and tells the own turn apart', () => {
    const blue = paintPlayerColour('blue');
    expect(lightTurn(makeFixtureView({ ...PLAYED, turn: turnOf(1) }), COLOURS)).toEqual({
      seat: 1,
      fill: blue.fill,
      edge: blue.edge,
      isOwn: false,
    });
    expect(lightTurn(makeFixtureView({ ...PLAYED, turn: turnOf(0) }), COLOURS)?.isOwn).toBe(true);
  });

  it('follows the seat placing during the setup', () => {
    expect(selectTurnSeat(makeFixtureView())).toBe(0);
  });

  it('stays dark in a rush, once the game is over and in a replay', () => {
    const turn = turnOf(1);
    expect(lightTurn(makeFixtureView({ ...PLAYED, phase: 'rush-live', turn: null }), COLOURS)).toBe(
      null,
    );
    expect(lightTurn(makeFixtureView({ ...PLAYED, phase: 'finished', turn }), COLOURS)).toBeNull();
    const replay = makeFixtureView({ ...PLAYED, turn }, { kind: 'replay' });
    expect(lightTurn({ ...replay, viewer: { kind: 'replay' } }, COLOURS)).toBeNull();
  });
});
