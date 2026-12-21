import { describe, expect, it } from 'vitest';
import type { Action } from '../action.types';
import type { GameState, SeatController } from '../game-state.types';
import {
  act,
  changeSeat,
  happen,
  listPathEdges,
  makeLobby,
  makeMainPhase,
  withBuilding,
  withDevelopmentCards,
  withHand,
  withRoads,
} from './game-fixture.test-utils';
import { makeRushGame } from '../rush/rush-fixture.test-utils';
import { listLegalActions } from './legal-actions.core';

const ROSTER: SeatController[] = [
  { kind: 'human' },
  { kind: 'human' },
  { kind: 'human' },
  { kind: 'human' },
];

function listTypes(actions: readonly Action[]): string[] {
  return [...new Set(actions.map((action) => action.type))];
}

// @FollowsBlueprint test-pure-unit
describe('listLegalActions', () => {
  it('lists bank trades of commodities only once the city expansion is on', () => {
    const bankTrades = (state: GameState): Action[] =>
      listLegalActions(withHand(state, 0, { coin: 4, wood: 4 }), 0).filter(
        (action) => action.type === 'trade-with-bank',
      );
    const coinForPaper: Action = {
      type: 'trade-with-bank',
      give: { coin: 4 },
      receive: { paper: 1 },
    };
    const woodForCloth: Action = {
      type: 'trade-with-bank',
      give: { wood: 4 },
      receive: { cloth: 1 },
    };
    const cities = bankTrades(makeMainPhase(0, { expansions: ['cities'] }));
    expect([cities.length, cities]).toEqual([
      14,
      expect.arrayContaining([coinForPaper, woodForCloth]),
    ]);
    expect(bankTrades(makeMainPhase(0)).length).toBe(4);
  });

  it('lists the vote that ends a rush interval to every seat, and never outside a rush', () => {
    expect(listTypes(listLegalActions(makeRushGame(), 1))).toContain('vote-done');
    expect(listTypes(listLegalActions(makeMainPhase(0), 0))).not.toContain('vote-done');
  });

  it('lists nothing in the lobby', () => {
    expect(listLegalActions(makeLobby(), 0)).toEqual([]);
  });

  it('lists every free corner to the seat placing its first settlement, and nothing to the others', () => {
    const setup = happen(makeLobby(), { type: 'game-started', roster: ROSTER }, { firstSeat: 0 });
    const legal = listLegalActions(setup, 0);
    expect([listTypes(legal), legal.length]).toEqual([['place-settlement'], 54]);
    expect(listLegalActions(setup, 1)).toEqual([]);
    const settled = act(setup, 0, { type: 'place-settlement', vertex: 30 });
    expect(listLegalActions(settled, 0)).toEqual(
      listPathEdges(settled, [30, 29])
        .concat(listPathEdges(settled, [30, 25]), listPathEdges(settled, [30, 38]))
        .toSorted((left, right) => left - right)
        .map((edge) => ({ type: 'place-road', edge })),
    );
  });

  it('lists the roll, and a knight held since an earlier turn, before the roll', () => {
    const main = withDevelopmentCards(makeMainPhase(0), 0, { knight: 1, 'victory-point': 1 });
    const waiting: GameState = {
      ...main,
      phase: 'roll',
      turn: { seat: 0, number: 2, hasRolled: false, buildWindow: null },
    };
    expect(listLegalActions(waiting, 0)).toEqual([
      { type: 'roll' },
      { type: 'play-development-card', card: { kind: 'knight' } },
    ]);
  });

  it('lists the builds, purchases and bank trades the seat can afford in its main phase', () => {
    const home = withRoads(
      withBuilding(makeMainPhase(0), 0, 30),
      0,
      listPathEdges(makeMainPhase(0), [30, 25, 15]),
    );
    const rich = withHand(home, 0, { wood: 4, brick: 1, wheat: 3, wool: 1, ore: 3 });
    const legal = listLegalActions(rich, 0);
    expect(listTypes(legal)).toEqual([
      'end-turn',
      'buy-development-card',
      'place-settlement',
      'place-road',
      'place-city',
      'trade-with-bank',
    ]);
    expect(legal.filter((action) => action.type === 'place-settlement')).toEqual([
      { type: 'place-settlement', vertex: 15 },
    ]);
    expect(legal.filter((action) => action.type === 'trade-with-bank')).toHaveLength(4);
  });

  it('lists the blocker moves and then the steals a seven asks for', () => {
    const waiting: GameState = {
      ...withHand(withBuilding(makeMainPhase(0), 2, 1), 2, { ore: 1 }),
      phase: 'roll',
      turn: { seat: 0, number: 1, hasRolled: false, buildWindow: null },
    };
    const seven = act(waiting, 0, { type: 'roll' }, { dice: [3, 4] });
    const moves = listLegalActions(seven, 0);
    expect([listTypes(moves), moves.length]).toEqual([['move-blocker'], 18]);
    expect(listLegalActions(seven, 2)).toEqual([]);
    const moved = act(seven, 0, { type: 'move-blocker', blocker: 'blocker', tile: 5 });
    expect(listLegalActions(moved, 0)).toEqual([{ type: 'steal', victim: 2 }]);
  });

  it('lists the answers to an offer for its recipients, and confirm and withdraw for its maker', () => {
    const ready = withHand(withHand(makeMainPhase(0), 0, { wood: 2 }), 1, { ore: 1 });
    const offered = act(ready, 0, {
      type: 'offer-trade',
      give: { wood: 1 },
      receive: { ore: 1 },
      recipients: [1, 2],
    });
    expect(listLegalActions(offered, 1)).toEqual([
      { type: 'answer-trade', offer: 1, answer: { kind: 'accept' } },
      { type: 'answer-trade', offer: 1, answer: { kind: 'refuse' } },
    ]);
    expect(listLegalActions(offered, 2)).toEqual([
      { type: 'answer-trade', offer: 1, answer: { kind: 'refuse' } },
    ]);
    const accepted = act(offered, 1, {
      type: 'answer-trade',
      offer: 1,
      answer: { kind: 'accept' },
    });
    expect(
      listLegalActions(accepted, 0).filter((action) => action.type.endsWith('-trade')),
    ).toEqual([
      { type: 'withdraw-trade', offer: 1 },
      { type: 'confirm-trade', offer: 1, partner: 1 },
    ]);
  });

  it('lists every year of plenty pair once and a monopoly per resource', () => {
    const held = changeSeat(
      withDevelopmentCards(makeMainPhase(0), 0, { 'year-of-plenty': 1, monopoly: 1 }),
      0,
      {},
    );
    const plays = listLegalActions(held, 0).filter(
      (action) => action.type === 'play-development-card',
    );
    expect(plays).toHaveLength(20);
    expect(plays).toContainEqual({
      type: 'play-development-card',
      card: { kind: 'year-of-plenty', resources: ['wood', 'ore'] },
    });
    expect(plays).toContainEqual({
      type: 'play-development-card',
      card: { kind: 'year-of-plenty', resources: ['ore', 'ore'] },
    });
    expect(plays).not.toContainEqual({
      type: 'play-development-card',
      card: { kind: 'year-of-plenty', resources: ['ore', 'wood'] },
    });
  });

  it('lists a road building card and the pass of a build window', () => {
    const roads = withDevelopmentCards(makeMainPhase(0), 0, { 'road-building': 1 });
    expect(listLegalActions(roads, 0)).toContainEqual({
      type: 'play-development-card',
      card: { kind: 'road-building' },
    });
    const window = act(makeMainPhase(0, { seatCount: 5 }), 0, { type: 'end-turn' });
    expect(listLegalActions(window, 1)).toEqual([{ type: 'pass-build-window' }]);
  });
});
