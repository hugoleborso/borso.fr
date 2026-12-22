import { describe, expect, it } from 'vitest';
import { act, changeSeat, makeMainPhase, MOMENT, refusalOf } from './game-fixture.test-utils';
import { startTurn } from './turn-flow.core';

const OFFER = {
  id: 1,
  from: 0,
  give: { wood: 1 },
  receive: { ore: 1 },
  recipients: [1],
  answers: [],
  expiresAt: null,
};

// @FollowsBlueprint test-pure-unit
describe('startTurn', () => {
  it('waits for the roll and forgets every seat turn flags and unused free roads', () => {
    const played = changeSeat(makeMainPhase(0), 0, {
      freeRoads: 1,
      thisTurn: {
        hasPlayedDevelopmentCard: true,
        developmentCardsBought: { knight: 1 },
        hasMovedShip: true,
        shipsPlaced: [3],
      },
    });
    const started = startTurn(played, 1, 2, MOMENT);
    expect([
      started.phase,
      started.turn,
      started.seats[0]?.freeRoads,
      started.seats[0]?.thisTurn,
    ]).toEqual([
      'roll',
      { seat: 1, number: 2, hasRolled: false, buildWindow: null },
      0,
      {
        hasPlayedDevelopmentCard: false,
        developmentCardsBought: {},
        hasMovedShip: false,
        shipsPlaced: [],
      },
    ]);
  });
});

describe('end-turn', () => {
  it('passes the dice clockwise and closes every open offer', () => {
    const ended = act({ ...makeMainPhase(3), trades: [OFFER] }, 3, { type: 'end-turn' });
    expect([ended.turn, ended.trades, ended.phase]).toEqual([
      { seat: 0, number: 2, hasRolled: false, buildWindow: null },
      [],
      'roll',
    ]);
  });

  it('is refused before the roll and out of turn', () => {
    expect(refusalOf({ ...makeMainPhase(0), phase: 'roll' }, 0, { type: 'end-turn' })).toBe(
      'wrong-phase',
    );
    expect(refusalOf(makeMainPhase(0), 1, { type: 'end-turn' })).toBe('not-your-turn');
  });

  it('opens a build window for every other seat at a table of five or more', () => {
    const ended = act({ ...makeMainPhase(3, { seatCount: 5 }), trades: [OFFER] }, 3, {
      type: 'end-turn',
    });
    expect([ended.phase, ended.turn, ended.trades, ended.deadlines]).toEqual([
      'build-window',
      { seat: 3, number: 1, hasRolled: true, buildWindow: { seat: 3, remaining: [4, 0, 1, 2] } },
      [],
      [{ kind: 'build-window', seat: 3, at: '2026-12-20T10:00:20.000Z' }],
    ]);
  });
});
