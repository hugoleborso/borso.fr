import { describe, expect, it } from 'vitest';
import type { Action, ActionRecord, Actor, RandomOutcome, ServerEvent } from '../action.types';
import type { HandCardCounts, VertexId } from '../board/board.types';
import {
  makeCitiesMain,
  makeCitiesRollPhase,
  makeDefender,
  withCities,
  withCitiesSeat,
  withDefenders,
  withImprovement,
} from '../cities/cities-fixture.test-utils';
import {
  getDiceFor,
  getProducingSpot,
  makeRushWith,
} from '../combinations/combination-fixture.test-utils';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, TakeoverReason } from '../game-state.types';
import { reduceAll } from '../reduce.core';
import {
  getEdgeBetween,
  listPathEdges,
  makeMainPhase,
  makeRecord,
  makeSettings,
  withBuilding,
  withDevelopmentCards,
  withHand,
  withRoads,
} from '../rules/game-fixture.test-utils';
import { listHarvest } from '../rules/production.core';
import {
  listCoastalVertices,
  listSeaEdgesAt,
  listTilesOf,
  listVerticesOfTile,
  MAIN_ISLAND,
  makeSeaMain,
} from '../sea/sea-fixture.test-utils';
import { buildAbsenceSummary, foldAbsence } from './absence-summary.core';
import type { AbsenceSummary } from './live-message.types';

const OWN: SeatIndex = 1;
const NEXT: SeatIndex = 2;
const WOOD_TEN_CORNER = 1;
const CLOCK: Actor = { kind: 'clock' };

type Move = readonly [Actor, Action | ServerEvent, (RandomOutcome | null)?];

const own = (action: Action, outcome?: RandomOutcome): Move => [
  { kind: 'bot', seat: OWN },
  action,
  outcome,
];
const played = (seat: SeatIndex, action: Action, outcome?: RandomOutcome): Move => [
  { kind: 'seat', seat },
  action,
  outcome,
];
const rollShared = (interval: number): Move => [
  CLOCK,
  { type: 'rush-rolled', interval },
  { dice: [1, 1] },
];
const takeOver = (seat: SeatIndex, reason: TakeoverReason = 'absent'): Move => [
  CLOCK,
  { type: 'seat-taken-over', seat, reason },
];

function writeRecords(initial: GameState, moves: readonly Move[]): ActionRecord[] {
  let state = initial;
  return moves.map(([actor, action, outcome = null]) => {
    const record = makeRecord(state, actor, action, outcome);
    state = reduceAll(state, [record]);
    return record;
  });
}

function sumUp(initial: GameState, moves: readonly Move[]): AbsenceSummary | null {
  return foldAbsence(() => initial, writeRecords(initial, moves), OWN);
}

function atRollOf(seat: SeatIndex, state: GameState): GameState {
  return {
    ...state,
    phase: 'roll',
    turn: { seat, number: 2, hasRolled: false, buildWindow: null },
  };
}

function getQuietDice(state: GameState): RandomOutcome {
  const total = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12].find(
    (candidate) => listHarvest(state, candidate).length === 0,
  );
  if (total === undefined) throw new Error('Every total gives a card here');
  return { dice: getDiceFor(total) };
}

const BASE = makeMainPhase(OWN);
const FOREST = getProducingSpot(BASE, 'wood');
const AT_FOREST = withBuilding(BASE, OWN, FOREST.vertex);
const FOREST_ROLL = { dice: getDiceFor(FOREST.total) };
const NOTHING: AbsenceSummary = {
  reason: 'absent',
  turns: 0,
  dice: null,
  received: {},
  stolen: {},
  built: [],
  points: { before: 0, after: 0 },
};

function cornerBeside(state: GameState, vertex: VertexId): VertexId {
  return state.board.vertices[vertex]?.neighbours[0] ?? 0;
}

// @FollowsBlueprint test-pure-unit
describe('foldAbsence', () => {
  it('tells the dice of the only turn, the cards it gave and why a bot played', () => {
    const summary = sumUp(atRollOf(OWN, AT_FOREST), [
      takeOver(OWN, 'turn-timer'),
      own({ type: 'roll' }, FOREST_ROLL),
    ]);
    expect(summary).toEqual({
      ...NOTHING,
      reason: 'turn-timer',
      turns: 1,
      dice: FOREST_ROLL.dice,
      received: { wood: 1 },
      points: { before: 1, after: 1 },
    });
  });

  it('counts no turn before the seat rolls, and still the cards the others’ rolls gave it', () => {
    const summary = sumUp(atRollOf(NEXT, AT_FOREST), [
      takeOver(OWN),
      played(NEXT, { type: 'roll' }, FOREST_ROLL),
    ]);
    expect(summary).toMatchObject({ turns: 0, dice: null, received: { wood: 1 } });
  });

  it('sums up several turns: cards received, stolen, pieces built and the points', () => {
    const hand: HandCardCounts = { wood: 1, brick: 1, wheat: 2, ore: 3 };
    const initial = withDevelopmentCards(atRollOf(OWN, withHand(AT_FOREST, OWN, hand)), NEXT, {
      monopoly: 1,
    });
    const quiet = getQuietDice(initial);
    const passQuietly = (seat: SeatIndex) => [
      played(seat, { type: 'roll' }, quiet),
      played(seat, { type: 'end-turn' }),
    ];
    const summary = sumUp(initial, [
      takeOver(OWN),
      own({ type: 'roll' }, FOREST_ROLL),
      own({
        type: 'place-road',
        edge: getEdgeBetween(initial, FOREST.vertex, cornerBeside(initial, FOREST.vertex)),
      }),
      own({ type: 'place-city', vertex: FOREST.vertex }),
      own({ type: 'end-turn' }),
      played(NEXT, {
        type: 'play-development-card',
        card: { kind: 'monopoly', resource: 'wood' },
      }),
      ...passQuietly(NEXT),
      ...passQuietly(3),
      ...passQuietly(0),
      own({ type: 'roll' }, FOREST_ROLL),
    ]);
    expect(summary).toEqual({
      reason: 'absent',
      turns: 2,
      dice: null,
      received: { wood: 3 },
      stolen: { wood: 1 },
      built: [
        { piece: 'road', count: 1 },
        { piece: 'city', count: 1 },
      ],
      points: { before: 1, after: 2 },
    });
  });

  it('counts neither the cards a trade gave away nor those it brought', () => {
    const initial = withHand(withHand(makeMainPhase(NEXT), OWN, { wood: 1 }), NEXT, { ore: 1 });
    const offer: Action = {
      type: 'offer-trade',
      give: { ore: 1 },
      receive: { wood: 1 },
      recipients: [OWN],
    };
    const offering = [takeOver(OWN), played(NEXT, offer)];
    const id = reduceAll(initial, writeRecords(initial, offering)).trades[0]?.id ?? 0;
    const summary = sumUp(initial, [
      ...offering,
      own({ type: 'answer-trade', offer: id, answer: { kind: 'accept' } }),
      played(NEXT, { type: 'confirm-trade', offer: id, partner: OWN }),
    ]);
    expect(summary).toEqual(NOTHING);
  });

  it('counts the hidden points of the seat, which it knows', () => {
    const initial = withDevelopmentCards(makeMainPhase(NEXT), OWN, { 'victory-point': 1 });
    expect(sumUp(initial, [takeOver(OWN)])?.points).toEqual({ before: 1, after: 1 });
  });

  it('starts at the latest takeover, and says nothing once the seat is taken back', () => {
    const resumed: Move = [CLOCK, { type: 'seat-resumed', seat: OWN }];
    const first = [takeOver(OWN), own({ type: 'roll' }, FOREST_ROLL)];
    const initial = atRollOf(OWN, AT_FOREST);
    expect(sumUp(initial, [...first, resumed])).toBeNull();
    expect(sumUp(initial, [...first, resumed, takeOver(OWN, 'turn-timer')])).toMatchObject({
      reason: 'turn-timer',
      turns: 0,
      received: {},
    });
    expect(sumUp(initial, [...first, takeOver(3), resumed, takeOver(OWN)])?.turns).toBe(0);
    expect(sumUp(initial, [takeOver(3)])).toBeNull();
    expect(sumUp(initial, [])).toBeNull();
  });

  it('keeps a theft whole when the same card comes back later', () => {
    const holding = withHand(AT_FOREST, OWN, { wood: 1 });
    const initial = withDevelopmentCards(atRollOf(NEXT, holding), NEXT, { monopoly: 1 });
    const summary = sumUp(initial, [
      takeOver(OWN),
      played(NEXT, {
        type: 'play-development-card',
        card: { kind: 'monopoly', resource: 'wood' },
      }),
      played(NEXT, { type: 'roll' }, FOREST_ROLL),
    ]);
    expect(summary).toMatchObject({ stolen: { wood: 1 }, received: { wood: 1 } });
  });

  it('goes on when the server closes the build window of the seat', () => {
    const initial = makeMainPhase(OWN, { seatCount: 6 });
    const closed: Move = [CLOCK, { type: 'build-window-closed', seat: OWN }];
    expect(sumUp(initial, [takeOver(OWN), own({ type: 'end-turn' }), closed])).toEqual(NOTHING);
  });

  it('counts every shared roll of a rush as a turn', () => {
    const initial = makeRushWith([]);
    const start = initial.rush.interval;
    expect(sumUp(initial, [takeOver(OWN), rollShared(start)])).toMatchObject({
      turns: 1,
      dice: [1, 1],
    });
    expect(sumUp(initial, [takeOver(OWN), rollShared(start), rollShared(start + 1)])).toMatchObject(
      {
        turns: 2,
        dice: null,
      },
    );
  });
});

describe('foldAbsence with the expansions', () => {
  it('counts a ship, and the cards chosen on a gold field as received', () => {
    const sea = makeSeaMain(OWN);
    const coast = listCoastalVertices(sea, MAIN_ISLAND).find(
      (vertex) => listSeaEdgesAt(sea, vertex).length > 0,
    );
    const port = coast ?? 0;
    const sailing = withHand(withBuilding(sea, OWN, port), OWN, { wood: 1, wool: 1 });
    const edge = listSeaEdgesAt(sea, port)[0] ?? 0;
    expect(sumUp(sailing, [takeOver(OWN), own({ type: 'place-ship', edge })])?.built).toEqual([
      { piece: 'ship', count: 1 },
    ]);
    const gold = listTilesOf(sea, 'gold')[0] ?? 0;
    const beside = withBuilding(sea, OWN, listVerticesOfTile(sea, gold)[0] ?? 0);
    const choosing: GameState = {
      ...beside,
      phase: 'awaiting-decisions',
      pending: [{ kind: 'choose-gold', seat: OWN, count: 2 }],
    };
    const chosen = own({ type: 'choose-gold', resources: { ore: 1, wheat: 1 } });
    expect(sumUp(choosing, [takeOver(OWN), chosen])?.received).toEqual({ ore: 1, wheat: 1 });
  });

  it('counts the city wall, the knight and the improvement of a cities game', () => {
    const city = withBuilding(makeCitiesMain(OWN), OWN, WOOD_TEN_CORNER, 'city');
    const roads = withRoads(city, OWN, listPathEdges(city, [WOOD_TEN_CORNER, 2, 3]));
    const rich = withHand(roads, OWN, { brick: 2, wool: 1, ore: 1, paper: 1, cloth: 1, coin: 1 });
    const summary = sumUp(rich, [
      takeOver(OWN),
      own({ type: 'build-city-wall', vertex: WOOD_TEN_CORNER }),
      own({ type: 'build-defender', vertex: 3 }),
      own({ type: 'improve-city', track: 'science' }),
    ]);
    expect(summary?.built).toEqual([
      { piece: 'city-wall', count: 1 },
      { piece: 'defender', count: 1 },
      { piece: 'improvement', count: 1 },
    ]);
  });

  it('counts a wall a progress card built', () => {
    const city = withBuilding(makeCitiesMain(OWN), OWN, WOOD_TEN_CORNER, 'city');
    const holding = withCitiesSeat(city, OWN, { progressCards: { 'free-city-wall': 1 } });
    const card = { kind: 'free-city-wall', vertex: WOOD_TEN_CORNER } as const;
    expect(
      sumUp(holding, [takeOver(OWN), own({ type: 'play-progress-card', card })])?.built,
    ).toEqual([{ piece: 'city-wall', count: 1 }]);
  });

  it('counts no knight built when a chased one lands again', () => {
    const main = makeCitiesMain(0);
    const roads = withRoads(main, 0, listPathEdges(main, [0, 1, 2, 14, 15]));
    const refuge = main.board.vertices[14]?.neighbours.find(
      (vertex) => vertex !== 2 && vertex !== 15,
    );
    const landing = refuge ?? 0;
    const theirs = withRoads(roads, OWN, [getEdgeBetween(main, 14, landing)]);
    const knights = withDefenders(theirs, [
      makeDefender(0, 2, { isActive: true, level: 'strong' }),
      makeDefender(OWN, 14),
    ]);
    const summary = sumUp(knights, [
      takeOver(OWN),
      played(0, { type: 'displace-defender', from: 2, to: 14 }),
      own({ type: 'relocate-defender', to: landing }),
    ]);
    expect(summary?.built).toEqual([]);
  });

  it('counts the cards a roll gives once the pillaged city is chosen, and builds nothing', () => {
    const cities = withBuilding(
      withBuilding(makeCitiesRollPhase(OWN), OWN, WOOD_TEN_CORNER, 'city'),
      OWN,
      7,
      'city',
    );
    const landing = withCities(cities, { barbarianPosition: 6 });
    const summary = sumUp(landing, [
      takeOver(OWN),
      own({ type: 'roll' }, { dice: [6, 4], eventDie: 'barbarians' }),
      own({ type: 'choose-pillaged-city', vertex: 7 }),
    ]);
    expect(summary).toMatchObject({ turns: 1, received: { wood: 2, paper: 1 }, built: [] });
    expect(summary?.points).toEqual({ before: 4, after: 3 });
  });

  it.each([
    ['choose-progress-reward', { type: 'choose-progress-reward', track: 'science' }],
    ['discard-progress-card', { type: 'discard-progress-card', card: 'spy' }],
  ] as const)('counts the cards a roll gives once %s is answered', (kind, answer) => {
    const city = withBuilding(makeCitiesMain(0), OWN, WOOD_TEN_CORNER, 'city');
    const holding = withCitiesSeat(city, OWN, { progressCards: { spy: 1 } });
    const deciding: GameState = {
      ...holding,
      phase: 'awaiting-decisions',
      pending: [{ kind, seat: OWN }],
      diceHistory: [{ revision: 0, dice: [6, 4], eventDie: 'barbarians', roller: 0 }],
    };
    const drawn = { progressCards: [{ seat: OWN, card: 'double-ore' }] } as const;
    expect(sumUp(deciding, [takeOver(OWN), own(answer, drawn)])).toMatchObject({
      turns: 0,
      dice: null,
      received: { wood: 1, paper: 1 },
    });
  });

  it('counts the resource an aqueduct gives on a roll that gave nothing', () => {
    const science = withImprovement(makeCitiesRollPhase(0), OWN, 'science', 3);
    const summary = sumUp(science, [
      takeOver(OWN),
      played(0, { type: 'roll' }, { dice: [6, 4], eventDie: 'barbarians' }),
      own({ type: 'choose-aqueduct-resource', resource: 'ore' }),
    ]);
    expect(summary?.received).toEqual({ ore: 1 });
  });
});

describe('buildAbsenceSummary', () => {
  const settings = makeSettings();
  const log = {
    settings,
    records: writeRecords(reduceAll({ ...BASE, phase: 'lobby', turn: null }, []), [
      [
        CLOCK,
        { type: 'game-started', roster: BASE.seats.map(() => ({ kind: 'human' as const })) },
        { firstSeat: 0 },
      ],
      takeOver(OWN),
    ]),
  };

  it('sums up the absence for the seat a bot holds, from the start of the game', () => {
    expect(buildAbsenceSummary(log, { kind: 'seat', seat: OWN })).toEqual(NOTHING);
  });

  it('says nothing to another seat, a spectator or a replay reader', () => {
    expect(buildAbsenceSummary(log, { kind: 'seat', seat: NEXT })).toBeNull();
    expect(buildAbsenceSummary(log, { kind: 'spectator' })).toBeNull();
    expect(buildAbsenceSummary(log, { kind: 'replay' })).toBeNull();
  });
});
