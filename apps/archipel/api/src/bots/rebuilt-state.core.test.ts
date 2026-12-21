import { describe, expect, it } from 'vitest';
import { makeCitiesMain, withCitiesSeat } from '@domain/cities/cities-fixture.test-utils';
import type { GameSettings } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import { reduceAll } from '@domain/reduce.core';
import { requireSeat } from '@domain/rules/game-access.core';
import {
  changeSeat,
  makeMainPhase,
  withBuilding,
  withDevelopmentCards,
  withHand,
} from '@domain/rules/game-fixture.test-utils';
import { countCards } from '@domain/rules/hand.core';
import { listLegalActions } from '@domain/rules/legal-actions.core';
import { makeSeaMain, withShips } from '@domain/sea/sea-fixture.test-utils';
import { inSetup, makeBotSettings, playBotGame, viewOf } from './bot-game.test-utils';
import { readPosition } from './bot-position.core';
import { readOwnHand } from './bot-view.core';
import { readPositionOfState, rebuildState, viewStateAs } from './rebuilt-state.core';

const SETUP_CORNER = 43;
const RIVAL_SHIP = 60;

function listStatesOf(settings: Partial<GameSettings>, seed: number): GameState[] {
  const game = playBotGame({
    settings: makeBotSettings({ ...settings, mapSeed: `rebuilt-${seed}` }),
    profiles: [{ level: 'casual', style: 'merchant' }],
    seed,
    recordBudget: 220,
  });
  return game.records.reduce<GameState[]>(
    (seen, record) => [...seen, reduceAll(seen.at(-1) ?? game.initial, [record])],
    [],
  );
}

function turnSeat(state: GameState): number {
  return state.turn?.seat ?? 0;
}

// @FollowsBlueprint test-pure-unit
describe('rebuildState', () => {
  it.each([
    { label: 'classic', settings: {}, seed: 3 },
    { label: 'sea', settings: { expansions: ['sea'] as const }, seed: 4 },
    { label: 'cities', settings: { expansions: ['cities'] as const }, seed: 5 },
  ])('lists the moves its view lists, in $label', ({ settings, seed }) => {
    const checked = listStatesOf(settings, seed).filter((state) => state.phase === 'main');
    expect(checked.length).toBeGreaterThan(5);
    for (const state of checked) {
      const view = viewOf(state, turnSeat(state));
      expect(listLegalActions(rebuildState(view), turnSeat(state))).toEqual(view.legalActions);
    }
  });

  it('keeps its own cards and the card count of every other seat', () => {
    const state = withHand(withHand(makeMainPhase(0), 0, { ore: 2 }), 1, { wood: 3, paper: 1 });
    const rebuilt = rebuildState(viewOf(state, 0));
    expect(requireSeat(rebuilt, 0).hand).toEqual({ ore: 2 });
    expect(countCards(requireSeat(rebuilt, 1).hand)).toBe(4);
    expect(requireSeat(rebuilt, 1).developmentCards).toEqual({});
  });

  it('reads the ships placed this turn from the ship moves the rules list', () => {
    const sailing = withHand(
      withShips(withShips(withBuilding(makeSeaMain(0), 0, 29), 0, [36]), 1, [RIVAL_SHIP]),
      0,
      {},
    );
    const view = viewOf(sailing, 0);
    expect(view.legalActions).toContainEqual({ type: 'move-ship', from: 36, to: 35 });
    const rebuilt = rebuildState(view);
    expect(requireSeat(rebuilt, 0).thisTurn.shipsPlaced).toEqual([]);
    expect(listLegalActions(rebuilt, 0)).toEqual(view.legalActions);
    const own = requireSeat(sailing, 0);
    const placed = changeSeat(sailing, 0, { thisTurn: { ...own.thisTurn, shipsPlaced: [36] } });
    expect(requireSeat(rebuildState(viewOf(placed, 0)), 0).thisTurn.shipsPlaced).toEqual([36]);
    const classic = rebuildState(viewOf(makeMainPhase(0), 0));
    expect(requireSeat(classic, 0).thisTurn.shipsPlaced).toEqual([]);
  });

  it('reads a card played this turn from a held card the rules no longer list', () => {
    const holding = withDevelopmentCards(makeMainPhase(0), 0, { knight: 1 });
    expect(requireSeat(rebuildState(viewOf(holding, 0)), 0).thisTurn.hasPlayedDevelopmentCard).toBe(
      false,
    );
    const played = changeSeat(holding, 0, {
      thisTurn: { ...requireSeat(holding, 0).thisTurn, hasPlayedDevelopmentCard: true },
    });
    expect(requireSeat(rebuildState(viewOf(played, 0)), 0).thisTurn.hasPlayedDevelopmentCard).toBe(
      true,
    );
    const bought = changeSeat(holding, 0, {
      thisTurn: { ...requireSeat(holding, 0).thisTurn, developmentCardsBought: { knight: 1 } },
    });
    const boughtSeat = requireSeat(rebuildState(viewOf(bought, 0)), 0);
    expect(boughtSeat.thisTurn.hasPlayedDevelopmentCard).toBe(false);
    expect(boughtSeat.thisTurn.developmentCardsBought).toEqual({ knight: 1 });
    const onlyPoints = withDevelopmentCards(makeMainPhase(0), 0, { 'victory-point': 1 });
    expect(
      requireSeat(rebuildState(viewOf(onlyPoints, 0)), 0).thisTurn.hasPlayedDevelopmentCard,
    ).toBe(false);
  });

  it('reads a free road from a road the rules list without its cost in hand', () => {
    const settled = listStatesOf({}, 3).find(
      (state) => state.phase === 'main' && viewOf(state, turnSeat(state)).legalActions.length > 1,
    );
    const base = settled ?? makeMainPhase(0);
    const seat = turnSeat(base);
    const free = withHand(changeSeat(base, seat, { freeRoads: 2 }), seat, {});
    expect(requireSeat(rebuildState(viewOf(free, seat)), seat).freeRoads).toBe(1);
    const paid = withHand(base, seat, { wood: 1, brick: 1 });
    expect(requireSeat(rebuildState(viewOf(paid, seat)), seat).freeRoads).toBe(0);
    const setup: GameState = {
      ...withBuilding(inSetup(makeMainPhase(0)), 0, SETUP_CORNER),
      setup: { order: [0, 1, 1, 0], step: 0, awaiting: 'road', lastBuilding: SETUP_CORNER },
    };
    expect(requireSeat(rebuildState(viewOf(setup, 0)), 0).freeRoads).toBe(0);
    const none = withHand(base, seat, {});
    expect(requireSeat(rebuildState(viewOf(none, seat)), seat).freeRoads).toBe(0);
  });

  it('keeps only its own progress cards and empties what the view hides', () => {
    const cities = withCitiesSeat(
      withCitiesSeat(makeCitiesMain(0), 0, { progressCards: { 'double-ore': 1 } }),
      1,
      { progressCards: { spy: 1 } },
    );
    const rebuilt = rebuildState(viewOf(cities, 0));
    expect(rebuilt.cities?.seats.map((entry) => entry.progressCards)).toEqual([
      { 'double-ore': 1 },
      {},
      {},
      {},
    ]);
    expect(rebuilt.cities?.progressDecks).toEqual({ science: {}, trade: {}, politics: {} });
    const view = viewOf(cities, 0);
    const unread = { ...view, ownHand: { ...readOwnHand(view), progressCards: null } };
    expect(rebuildState(unread).cities?.seats[0]?.progressCards).toEqual({});
    expect(rebuildState(viewOf(makeSeaMain(0), 0)).sea?.hiddenTiles).toEqual({
      terrains: {},
      numberTokens: [],
    });
    expect(rebuildState(viewOf(makeMainPhase(0), 0)).sea).toBeNull();
  });
});

describe('viewStateAs', () => {
  it('shows the seat its own progress cards and no legal move', () => {
    const cities = withCitiesSeat(
      withCitiesSeat(makeCitiesMain(0), 0, { progressCards: { 'double-ore': 1 } }),
      1,
      { progressCards: { spy: 1 } },
    );
    const seen = viewStateAs(cities, 1);
    expect(seen.viewer).toEqual({ kind: 'seat', seat: 1 });
    expect(readOwnHand(seen).progressCards).toEqual({ spy: 1 });
    expect(seen.legalActions).toEqual([]);
    expect(readOwnHand(viewStateAs(makeMainPhase(0), 0)).progressCards).toBeNull();
  });
});

describe('readPositionOfState', () => {
  it('reads the position its seat view reads', () => {
    const cities = withCitiesSeat(makeCitiesMain(0), 0, { progressCards: { 'double-ore': 1 } });
    for (const state of [withHand(makeMainPhase(0), 0, { ore: 2 }), cities]) {
      expect(readPositionOfState(state, 0)).toEqual(readPosition(viewOf(state, 0)));
    }
  });
});
