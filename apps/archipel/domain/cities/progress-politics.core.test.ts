import { describe, expect, it } from 'vitest';
import type { Action } from '../action.types';
import type { GameState } from '../game-state.types';
import { listLegalActions } from '../rules/legal-actions.core';
import {
  act,
  getEdgeBetween,
  listPathEdges,
  refusalOf,
  withBuilding,
  withHand,
  withRoads,
} from '../rules/game-fixture.test-utils';
import {
  CUT_CORNER,
  makeCitiesMain,
  makeDefender,
  SIX_ROAD_PATH,
  withCitiesSeat,
  withDefenders,
  withPath,
} from './cities-fixture.test-utils';
import type { ProgressCardCounts, ProgressCardPlay } from './cities.types';

function hold(state: GameState, cards: ProgressCardCounts): GameState {
  return withCitiesSeat(state, 0, { progressCards: cards });
}

function play(card: ProgressCardPlay): Action {
  return { type: 'play-progress-card', card };
}

function makeTable(cards: ProgressCardCounts): GameState {
  const built = withBuilding(withBuilding(makeCitiesMain(0), 0, 1), 1, 30, 'city');
  return hold(withBuilding(built, 2, 15), cards);
}

// @FollowsBlueprint test-pure-unit
describe('the politics progress cards', () => {
  it('makes another seat remove a defender of its choice, and refuses a seat with none', () => {
    const table = withDefenders(makeTable({ 'desert-defender': 1 }), [
      makeDefender(1, 30),
      makeDefender(0, 1),
    ]);
    const asked = act(table, 0, play({ kind: 'desert-defender', victim: 1 }));
    expect([asked.phase, asked.pending]).toEqual([
      'awaiting-decisions',
      [{ kind: 'remove-defender', seat: 1, for: 0 }],
    ]);
    expect(
      [2, 0].map((victim) => refusalOf(table, 0, play({ kind: 'desert-defender', victim }))),
    ).toEqual(['invalid-choice', 'invalid-choice']);
  });

  it('removes an open road of any seat, and gives a removed own road back for free', () => {
    const roads = withRoads(
      makeTable({ 'remove-road': 2 }),
      1,
      listPathEdges(makeCitiesMain(), [30, 29]),
    );
    const edge = getEdgeBetween(roads, 30, 29);
    const removed = act(roads, 0, play({ kind: 'remove-road', edge }));
    expect([removed.roads, removed.seats[1]?.supply.roads, removed.seats[1]?.freeRoads]).toEqual([
      [],
      (roads.seats[1]?.supply.roads ?? 0) + 1,
      0,
    ]);
    const own = withRoads(roads, 0, [getEdgeBetween(roads, 1, 2)]);
    const freed = act(own, 0, play({ kind: 'remove-road', edge: getEdgeBetween(own, 1, 2) }));
    expect([freed.seats[0]?.freeRoads, freed.roads, freed.seats[1]?.supply.roads]).toEqual([
      1,
      roads.roads,
      roads.seats[1]?.supply.roads,
    ]);
  });

  it('refuses a missing road and a road held at both ends by its owner', () => {
    const chain = withRoads(
      makeTable({ 'remove-road': 1 }),
      2,
      listPathEdges(makeCitiesMain(), [15, 14, 2]),
    );
    expect(
      [
        getEdgeBetween(chain, 15, 14),
        getEdgeBetween(chain, 14, 2),
        getEdgeBetween(chain, 0, 1),
      ].map((edge) => refusalOf(chain, 0, play({ kind: 'remove-road', edge }))),
    ).toEqual(['invalid-choice', null, 'spot-not-legal']);
  });

  it('displaces an opponent defender on the player network, and its owner moves it', () => {
    const network = withRoads(makeTable({ 'displace-defender': 1 }), 0, [
      getEdgeBetween(makeCitiesMain(), 1, 2),
    ]);
    const table = withDefenders(network, [
      makeDefender(2, 2, { level: 'strong' }),
      makeDefender(0, 1),
      makeDefender(1, 30),
    ]);
    const displaced = act(table, 0, play({ kind: 'displace-defender', defender: 2 }));
    expect(displaced.cities?.defenders.map((defender) => defender.vertex)).toEqual([1, 30]);
    expect(displaced.pending).toEqual([
      { kind: 'relocate-defender', seat: 2, from: 2, level: 'strong' },
    ]);
    expect(refusalOf(displaced, 2, { type: 'relocate-defender', to: 2 })).toBe('spot-not-legal');
    const linked = withRoads(displaced, 2, listPathEdges(displaced, [2, 14, 15]));
    expect(
      listLegalActions(linked, 2).flatMap((action) =>
        action.type === 'relocate-defender' ? [action.to] : [],
      ),
    ).not.toContain(2);
    expect(refusalOf(linked, 2, { type: 'relocate-defender', to: 14 })).toBeNull();
    expect(
      [1, 30, 14].map((defender) =>
        refusalOf(table, 0, play({ kind: 'displace-defender', defender })),
      ),
    ).toEqual(['invalid-choice', 'not-connected-to-network', 'invalid-choice']);
  });

  it('gives the longest road back once the defender that cut it is displaced', () => {
    const table = withDefenders(withPath(makeTable({ 'displace-defender': 1 }), 0, SIX_ROAD_PATH), [
      makeDefender(1, CUT_CORNER),
    ]);
    const displaced = act(table, 0, play({ kind: 'displace-defender', defender: CUT_CORNER }));
    expect(displaced.awards.longestRoad).toBe(0);
  });

  it('makes every seat with as many points and two cards or more discard half its hand', () => {
    const table = withHand(
      withHand(withHand(makeTable({ sabotage: 1 }), 1, { wood: 3, ore: 2 }), 2, { wool: 1 }),
      3,
      { wheat: 4 },
    );
    const sabotaged = act(table, 0, play({ kind: 'sabotage' }));
    expect(sabotaged.pending).toEqual([{ kind: 'discard', seat: 1, count: 2, cause: 'sabotage' }]);
    const discarded = act(sabotaged, 1, { type: 'discard', cards: { wood: 2 } });
    expect([discarded.phase, discarded.blocker, discarded.seats[1]?.hand]).toEqual([
      'main',
      table.blocker,
      { wood: 1, ore: 2 },
    ]);
    expect(refusalOf(withHand(table, 1, {}), 0, play({ kind: 'sabotage' }))).toBe('invalid-choice');
    expect(act(withHand(table, 1, { wood: 2 }), 0, play({ kind: 'sabotage' })).pending).toEqual([
      { kind: 'discard', seat: 1, count: 1, cause: 'sabotage' },
    ]);
  });

  it('looks at another seat progress cards to take one, and refuses a seat with none', () => {
    const table = withCitiesSeat(makeTable({ spy: 1 }), 1, {
      progressCards: { 'cheap-trades': 1 },
    });
    expect(act(table, 0, play({ kind: 'spy', victim: 1 })).pending).toEqual([
      { kind: 'take-progress-card', seat: 0, from: 1 },
    ]);
    expect([2, 0].map((victim) => refusalOf(table, 0, play({ kind: 'spy', victim })))).toEqual([
      'invalid-choice',
      'invalid-choice',
    ]);
  });

  it('asks every seat with more points to give two cards, or what it holds', () => {
    const table = withHand(withHand(makeTable({ 'collect-gifts': 1 }), 1, { ore: 1 }), 2, {
      wood: 5,
    });
    expect(act(table, 0, play({ kind: 'collect-gifts' })).pending).toEqual([
      { kind: 'give-cards', seat: 1, to: 0, count: 1 },
    ]);
    expect(act(withHand(table, 1, { ore: 3 }), 0, play({ kind: 'collect-gifts' })).pending).toEqual(
      [{ kind: 'give-cards', seat: 1, to: 0, count: 2 }],
    );
    expect(refusalOf(withHand(table, 1, {}), 0, play({ kind: 'collect-gifts' }))).toBe(
      'invalid-choice',
    );
  });
});
