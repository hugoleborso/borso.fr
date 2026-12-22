import { describe, expect, it } from 'vitest';
import { selectBestHarvestSpots } from '../board/harvest-score.core';
import type { CitiesState } from '../cities/cities.types';
import type { GameState, SeatController } from '../game-state.types';
import {
  act,
  changeSeat,
  happen,
  makeLobby,
  makeMainPhase,
  withBuilding,
  withDevelopmentCards,
  withHand,
} from '../rules/game-fixture.test-utils';
import { listLegalActions } from '../rules/legal-actions.core';
import type { SeaState } from '../sea/sea.types';
import { buildSeatView } from './seat-view.core';

const ROSTER: SeatController[] = [
  { kind: 'human' },
  { kind: 'human' },
  { kind: 'human' },
  { kind: 'human' },
];

const SEA: SeaState = {
  ships: [{ edge: 4, seat: 1 }],
  pirate: 3,
  hiddenTiles: { terrains: { wood: 2, gold: 1 }, numberTokens: [5, 6, 9] },
  islandBonuses: [{ seat: 1, island: 2 }],
};

const CITIES: CitiesState = {
  barbarianPosition: 2,
  barbarianAttacks: 1,
  seats: [
    {
      seat: 0,
      improvements: { science: 1, trade: 0, politics: 0 },
      progressCards: { 'cheap-trades': 1, 'double-ore': 2 },
      progressVictoryPoints: 1,
      defenderOfTheRealmPoints: 0,
      cheapTradeCard: null,
    },
    {
      seat: 1,
      improvements: { science: 0, trade: 2, politics: 0 },
      progressCards: { sabotage: 1 },
      progressVictoryPoints: 0,
      defenderOfTheRealmPoints: 1,
      cheapTradeCard: 'cloth',
    },
  ],
  defenders: [],
  cityWalls: [12],
  metropolises: [],
  merchant: null,
  chosenDice: null,
  progressDecks: {
    science: { 'choose-dice': 2, 'free-roads': 1 },
    trade: { 'resource-levy': 4 },
    politics: {},
  },
};

function makeBusyTable(): GameState {
  const built = withBuilding(withBuilding(makeMainPhase(0), 0, 30), 1, 12, 'city');
  const dealt = withHand(withHand(built, 0, { wood: 2, ore: 1 }), 1, { wheat: 3, coin: 1 });
  const carded = withDevelopmentCards(withDevelopmentCards(dealt, 0, { knight: 1 }), 1, {
    'victory-point': 2,
    monopoly: 1,
  });
  return changeSeat(carded, 0, {
    thisTurn: {
      hasPlayedDevelopmentCard: false,
      developmentCardsBought: { knight: 1 },
      hasMovedShip: false,
      shipsPlaced: [],
    },
  });
}

// @FollowsBlueprint test-pure-unit
describe('buildSeatView', () => {
  it('shows a seat its own cards and only counts of the others', () => {
    const view = buildSeatView(makeBusyTable(), { kind: 'seat', seat: 0 });
    expect(view.ownHand).toEqual({
      hand: { wood: 2, ore: 1 },
      developmentCards: { knight: 1 },
      developmentCardsBoughtThisTurn: { knight: 1 },
      peek: null,
      progressCards: null,
    });
    expect(view.seats[1]).toEqual({
      seat: 1,
      controller: { kind: 'human' },
      handCount: 4,
      developmentCardCount: 3,
      playedKnights: 0,
      roadLength: 0,
      supply: { settlements: 5, cities: 4, roads: 15, ships: 0 },
      publicVictoryPoints: 2,
    });
    expect(JSON.stringify(view)).not.toContain('"wheat":3');
    const otherView = buildSeatView(makeBusyTable(), { kind: 'seat', seat: 1 });
    expect(otherView.ownHand?.hand).toEqual({ wheat: 3, coin: 1 });
    expect(JSON.stringify(otherView)).not.toContain('"wood":2');
  });

  it('shows each seat the length of its longest road', () => {
    const state = makeBusyTable();
    const firstEdges = state.board.vertices[0]?.edges ?? [];
    const roads = firstEdges.slice(0, 2).map((edge) => ({ edge, seat: 1 }));
    const view = buildSeatView({ ...state, roads }, { kind: 'spectator' });
    expect(view.seats.map((current) => current.roadLength)).toEqual([0, 2, 0, 0]);
  });

  it('never counts hidden victory point cards in a seat public points', () => {
    const view = buildSeatView(makeBusyTable(), { kind: 'seat', seat: 1 });
    expect(view.seats.map((current) => current.publicVictoryPoints)).toEqual([1, 2, 0, 0]);
  });

  it('reveals hidden victory point cards in every seat points once the game is finished', () => {
    const view = buildSeatView({ ...makeBusyTable(), phase: 'finished' }, { kind: 'spectator' });
    expect(view.seats.map((current) => current.publicVictoryPoints)).toEqual([1, 4, 0, 0]);
  });

  it('shows a spectator and a replay reader counts only, with nothing to play', () => {
    for (const viewer of [{ kind: 'spectator' }, { kind: 'replay' }] as const) {
      const view = buildSeatView(makeBusyTable(), viewer);
      expect([view.ownHand, view.legalActions, view.harvestHints]).toEqual([null, [], []]);
      expect(JSON.stringify(view)).not.toMatch(/"hand"|"developmentCards":\{|"thisTurn"/);
    }
  });

  it('gives a seat the actions the rules allow it, and copies the public state as it is', () => {
    const state = makeBusyTable();
    const view = buildSeatView(state, { kind: 'seat', seat: 0 }, [0, 2]);
    expect(view.legalActions).toEqual(listLegalActions(state, 0));
    expect(view.legalActions.length).toBeGreaterThan(0);
    expect(view).toMatchObject({
      viewer: { kind: 'seat', seat: 0 },
      revision: state.revision,
      phase: state.phase,
      settings: state.settings,
      board: state.board,
      buildings: state.buildings,
      roads: state.roads,
      blocker: state.blocker,
      setup: state.setup,
      turn: state.turn,
      rush: state.rush,
      bank: state.bank,
      awards: state.awards,
      trades: state.trades,
      pending: state.pending,
      deadlines: state.deadlines,
      diceHistory: state.diceHistory,
      winner: state.winner,
      connectedSeats: [0, 2],
      sea: null,
      cities: null,
    });
    expect(buildSeatView(state, { kind: 'spectator' }).connectedSeats).toEqual([]);
  });

  it('shows the decks and the balanced dice as counts only', () => {
    const balanced = makeMainPhase(0, { dice: 'balanced' });
    const view = buildSeatView(balanced, { kind: 'spectator' });
    expect(view.deckCounts).toStrictEqual({
      developmentCards: 25,
      balancedDice: 36,
      progressCards: null,
      hiddenTiles: null,
    });
    expect(
      buildSeatView(makeMainPhase(0), { kind: 'spectator' }).deckCounts.balancedDice,
    ).toBeNull();
    expect(JSON.stringify(view)).not.toContain('"decks"');
  });

  it('shows the hidden sea tiles as a count and the rest of the sea as it is', () => {
    const view = buildSeatView({ ...makeMainPhase(0), sea: SEA }, { kind: 'spectator' });
    expect([view.sea, view.deckCounts.hiddenTiles]).toStrictEqual([
      { ships: SEA.ships, pirate: 3, islandBonuses: SEA.islandBonuses },
      3,
    ]);
    expect(JSON.stringify(view)).not.toContain('numberTokens');
  });

  it('shows progress cards to their holder and as counts to everyone else', () => {
    const state = { ...makeMainPhase(0), cities: CITIES };
    const own = buildSeatView(state, { kind: 'seat', seat: 0 });
    expect(own.ownHand?.progressCards).toEqual({ 'cheap-trades': 1, 'double-ore': 2 });
    expect(buildSeatView(state, { kind: 'seat', seat: 2 }).ownHand?.progressCards).toBeNull();
    const spectator = buildSeatView(state, { kind: 'spectator' });
    expect(spectator.deckCounts.progressCards).toStrictEqual({ science: 3, trade: 4, politics: 0 });
    expect(spectator.cities).toStrictEqual({
      barbarianPosition: 2,
      barbarianStrength: 0,
      barbarianAttacks: 1,
      defenders: [],
      cityWalls: [12],
      metropolises: [],
      merchant: null,
      chosenDice: null,
      seats: [
        {
          seat: 0,
          improvements: { science: 1, trade: 0, politics: 0 },
          progressCardCount: 3,
          progressVictoryPoints: 1,
          defenderOfTheRealmPoints: 0,
          cheapTradeCard: null,
          activeStrength: 0,
        },
        {
          seat: 1,
          improvements: { science: 0, trade: 2, politics: 0 },
          progressCardCount: 1,
          progressVictoryPoints: 0,
          defenderOfTheRealmPoints: 1,
          cheapTradeCard: 'cloth',
          activeStrength: 0,
        },
      ],
    });
    expect(JSON.stringify(spectator)).not.toMatch(
      /"cheap-trades"|"sabotage"|"choose-dice"|"progressDecks"/,
    );
  });

  it('shows a seat the hand or the progress cards a progress card lets it pick from, and no one else', () => {
    const state: GameState = {
      ...withHand(makeMainPhase(0), 1, { ore: 2 }),
      cities: CITIES,
      phase: 'awaiting-decisions',
      pending: [
        { kind: 'take-cards', seat: 0, from: 1, count: 1 },
        { kind: 'take-progress-card', seat: 2, from: 1 },
        { kind: 'give-cards', seat: 3, to: 0, count: 1 },
      ],
    };
    const peekOf = (seat: number) => buildSeatView(state, { kind: 'seat', seat }).ownHand?.peek;
    expect([peekOf(0), peekOf(1), peekOf(2), peekOf(3)]).toStrictEqual([
      { kind: 'hand', seat: 1, cards: { ore: 2 } },
      null,
      { kind: 'progress-cards', seat: 1, cards: { sabotage: 1 } },
      null,
    ]);
    expect(JSON.stringify(buildSeatView(state, { kind: 'spectator' }))).not.toContain('"peek"');
  });

  it('shows the barbarian strength and the active defender strength of every seat', () => {
    const defended: CitiesState = {
      ...CITIES,
      defenders: [
        { vertex: 3, seat: 0, level: 'strong', isActive: true, hasActedThisTurn: false },
        { vertex: 9, seat: 0, level: 'basic', isActive: false, hasActedThisTurn: false },
        { vertex: 20, seat: 1, level: 'mighty', isActive: true, hasActedThisTurn: false },
      ],
    };
    const state: GameState = {
      ...makeMainPhase(0),
      buildings: [
        { vertex: 1, seat: 0, kind: 'city' },
        { vertex: 7, seat: 1, kind: 'city' },
        { vertex: 30, seat: 1, kind: 'settlement' },
      ],
      cities: defended,
    };
    const cities = buildSeatView(state, { kind: 'spectator' }).cities;
    expect(cities?.barbarianStrength).toBe(2);
    expect(cities?.seats.map((entry) => entry.activeStrength)).toEqual([2, 3]);
  });

  it('scores every legal starting corner for the seat placing a settlement, the best three marked', () => {
    const setup = happen(makeLobby(), { type: 'game-started', roster: ROSTER }, { firstSeat: 0 });
    const hints = buildSeatView(setup, { kind: 'seat', seat: 0 }).harvestHints;
    expect(hints).toHaveLength(54);
    expect(hints.find((hint) => hint.vertex === 30)).toEqual({
      vertex: 30,
      score: 13,
      isBest: true,
    });
    expect(hints.find((hint) => hint.vertex === 0)).toEqual({ vertex: 0, score: 8, isBest: false });
    const best = hints.filter((hint) => hint.isBest).map((hint) => hint.vertex);
    expect(best).toEqual(
      selectBestHarvestSpots(
        setup.board,
        hints.map((hint) => hint.vertex),
      ).toSorted((left, right) => left - right),
    );
    expect(best).toHaveLength(3);
    const second = act(act(setup, 0, { type: 'place-settlement', vertex: 30 }), 0, {
      type: 'place-road',
      edge: 37,
    });
    expect(
      buildSeatView(second, { kind: 'seat', seat: 1 }).harvestHints.map((hint) => hint.vertex),
    ).not.toContain(29);
  });

  it('gives no harvest hints to a seat waiting, to a seat placing a road, or after setup', () => {
    const setup = happen(makeLobby(), { type: 'game-started', roster: ROSTER }, { firstSeat: 0 });
    expect(buildSeatView(setup, { kind: 'seat', seat: 1 }).harvestHints).toEqual([]);
    const settled = act(setup, 0, { type: 'place-settlement', vertex: 30 });
    expect(buildSeatView(settled, { kind: 'seat', seat: 0 }).harvestHints).toEqual([]);
    expect(buildSeatView(makeMainPhase(0), { kind: 'seat', seat: 0 }).harvestHints).toEqual([]);
  });

  it('gives the same view of the same state to the same reader on every call', () => {
    const state = { ...makeBusyTable(), sea: SEA, cities: CITIES };
    expect(buildSeatView(state, { kind: 'seat', seat: 1 }, [1])).toStrictEqual(
      buildSeatView(state, { kind: 'seat', seat: 1 }, [1]),
    );
  });
});
