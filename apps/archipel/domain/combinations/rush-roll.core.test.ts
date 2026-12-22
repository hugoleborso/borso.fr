import { describe, expect, it } from 'vitest';
import type { RandomOutcome } from '../action.types';
import { readNumberToken } from '../board/coast.core';
import { requireTile } from '../board/board-graph.core';
import { makeDefender, withDefenders, withImprovement } from '../cities/cities-fixture.test-utils';
import type { GameState } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import { reduceAll } from '../reduce.core';
import {
  getEdgeBetween,
  makeMainPhase,
  withBuilding,
  withHand,
  withRoads,
} from '../rules/game-fixture.test-utils';
import { countVictoryPoints } from '../rules/victory.core';
import { actAt, refusalAt, rollAt, secondsLater } from '../rush/rush-fixture.test-utils';
import {
  listSeaEdgesAt,
  listTilesOf,
  listVerticesOfTile,
  withShips,
} from '../sea/sea-fixture.test-utils';
import {
  clockRoll,
  getDiceFor,
  getProducingSpot,
  getSeaRoute,
  makeRushWith,
  withBlockerMover,
} from './combination-fixture.test-utils';
import {
  type CombinationGame,
  checkCombinedState,
  playCombinationGame,
} from './combination-game.test-utils';
import { prepareRushRoll } from './rush-roll.core';

const FULL_CLOCK_MILLISECONDS = 30_000;
const SETTLEMENT_COST = { wood: 1, brick: 1, wheat: 1, wool: 1 };

function makeScholars(): GameState {
  return withImprovement(
    withImprovement(withBlockerMover(makeRushWith(['cities']), 2), 0, 'science', 1),
    2,
    'science',
    1,
  );
}

function makeScienceRoll(first: number, second: number): RandomOutcome {
  return {
    dice: [3, 1],
    eventDie: 'science',
    progressCards: [
      { seat: first, card: 'double-wheat' },
      { seat: second, card: 'double-ore' },
    ],
  };
}

// @FollowsBlueprint test-pure-unit
describe('prepareRushRoll', () => {
  it('refuses a classic game, a paused rush and an interval already rolled', () => {
    const live = makeRushWith([]);
    const paused = clockRoll(live, { dice: [3, 4] });
    expect([
      prepareRushRoll(makeMainPhase(0), 0).refusal,
      prepareRushRoll(paused, 1).refusal,
      prepareRushRoll(live, 1).refusal,
      prepareRushRoll(live, 0).refusal,
    ]).toEqual(['wrong-phase', 'wrong-phase', 'wrong-phase', null]);
  });
});

describe('a rush with the city expansion', () => {
  it('rolls the event die on the clock, moves the barbarians and names the roller', () => {
    const rolled = clockRoll(withBlockerMover(makeRushWith(['cities']), 2), {
      dice: [2, 3],
      eventDie: 'barbarians',
    });
    expect([rolled.phase, rolled.cities?.barbarianPosition, rolled.diceHistory]).toEqual([
      'rush-live',
      1,
      [{ revision: 1, dice: [2, 3], eventDie: 'barbarians', roller: 2 }],
    ]);
  });

  it('rolls the dice a seat chose with a progress card, then forgets them', () => {
    const live = makeRushWith(['cities']);
    const holder: GameState = {
      ...live,
      cities:
        live.cities === null
          ? null
          : {
              ...live.cities,
              seats: live.cities.seats.map((seat) =>
                seat.seat === 1 ? { ...seat, progressCards: { 'choose-dice': 1 } } : seat,
              ),
            },
    };
    const chosen = actAt(holder, 1, {
      type: 'play-progress-card',
      card: { kind: 'choose-dice', dice: [6, 5] },
    });
    const rolled = clockRoll(chosen, { dice: [6, 5], eventDie: 'barbarians' });
    expect([rolled.diceHistory.at(-1)?.dice, rolled.cities?.chosenDice]).toEqual([[6, 5], null]);
  });

  it('forgets the cheap trades of a progress card at the next roll', () => {
    const live = makeRushWith(['cities']);
    const cheap: GameState = {
      ...live,
      cities:
        live.cities === null
          ? null
          : {
              ...live.cities,
              seats: live.cities.seats.map((seat) => ({ ...seat, cheapTradeCard: 'wool' })),
            },
    };
    const rolled = clockRoll(cheap, { dice: [6, 5], eventDie: 'barbarians' });
    expect(rolled.cities?.seats.map((seat) => seat.cheapTradeCard)).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  it('deals progress cards from the seat holding the blocker right, and throws on any other order', () => {
    const scholars = makeScholars();
    const rolled = clockRoll(scholars, makeScienceRoll(2, 0));
    expect([
      rolled.cities?.seats[2]?.progressCards,
      rolled.cities?.seats[0]?.progressCards,
    ]).toEqual([{ 'double-wheat': 1 }, { 'double-ore': 1 }]);
    expect(() => clockRoll(scholars, makeScienceRoll(0, 2))).toThrow(IllegalStateError);
    expect(() => clockRoll(scholars, { dice: [3, 1] })).toThrow(IllegalStateError);
  });

  it('pauses the clock for the city the barbarians take, then produces and restarts it whole', () => {
    const live = makeRushWith(['cities']);
    const spot = getProducingSpot(live, 'wheat');
    const near = withBuilding(live, 1, spot.vertex, 'city');
    const besieged: GameState = {
      ...near,
      cities: near.cities === null ? null : { ...near.cities, barbarianPosition: 6 },
    };
    const attacked = clockRoll(besieged, { dice: getDiceFor(spot.total), eventDie: 'barbarians' });
    expect([
      attacked.phase,
      attacked.rush?.clock,
      attacked.pending,
      attacked.seats[1]?.hand,
    ]).toEqual([
      'rush-paused',
      { kind: 'paused', reason: 'roll-decisions', remainingMilliseconds: FULL_CLOCK_MILLISECONDS },
      [{ kind: 'choose-pillaged-city', seat: 1, cities: [spot.vertex] }],
      {},
    ]);
    expect(refusalAt(attacked, 0, { type: 'improve-city', track: 'science' })).toBe('wrong-phase');
    const chosen = actAt(
      attacked,
      1,
      { type: 'choose-pillaged-city', vertex: spot.vertex },
      secondsLater(40),
    );
    expect([chosen.phase, chosen.rush?.clock, chosen.seats[1]?.hand]).toEqual([
      'rush-live',
      { kind: 'running', nextRollAt: secondsLater(70) },
      { wheat: 1 },
    ]);
  });

  it('pauses the clock for an aqueduct choice and restarts it whole once made', () => {
    const scientist = withImprovement(makeRushWith(['cities']), 0, 'science', 3);
    const rolled = clockRoll(scientist, { dice: [6, 6], eventDie: 'trade', progressCards: [] });
    expect([rolled.rush?.clock, rolled.pending]).toEqual([
      { kind: 'paused', reason: 'roll-decisions', remainingMilliseconds: FULL_CLOCK_MILLISECONDS },
      [{ kind: 'choose-aqueduct-resource', seat: 0 }],
    ]);
    const chosen = actAt(
      rolled,
      0,
      { type: 'choose-aqueduct-resource', resource: 'wood' },
      secondsLater(35),
    );
    expect([chosen.phase, chosen.rush?.clock, chosen.seats[0]?.hand]).toEqual([
      'rush-live',
      { kind: 'running', nextRollAt: secondsLater(65) },
      { wood: 1 },
    ]);
  });

  it('crowns a seat a clock roll takes to the target with a victory point card', () => {
    const politician = withImprovement(
      withBuilding(makeRushWith(['cities'], { pointTarget: 2 }), 1, 0),
      1,
      'politics',
      1,
    );
    const rolled = clockRoll(politician, {
      dice: [2, 1],
      eventDie: 'politics',
      progressCards: [{ seat: 1, card: 'politics-victory-point' }],
    });
    expect([rolled.phase, rolled.winner, countVictoryPoints(rolled, 1)]).toEqual([
      'finished',
      1,
      2,
    ]);
  });

  it('pauses for a defender chasing the blocker and resumes with the time that was left', () => {
    const live = makeRushWith(['cities']);
    const [beside = 0] = listVerticesOfTile(live, live.blocker);
    const guarded = withDefenders(live, [makeDefender(0, beside, { isActive: true })]);
    const wheat = getProducingSpot(live, 'wheat');
    const chased = actAt(guarded, 0, { type: 'chase-blocker', defender: beside }, secondsLater(10));
    expect([chased.phase, chased.rush?.clock, chased.pending]).toEqual([
      'rush-paused',
      { kind: 'paused', reason: 'defender', remainingMilliseconds: 20_000 },
      [{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }],
    ]);
    const moved = actAt(
      chased,
      0,
      { type: 'move-blocker', blocker: 'blocker', tile: wheat.tile },
      secondsLater(12),
    );
    expect([moved.phase, moved.rush?.clock, moved.rush?.nextBlockerMover]).toEqual([
      'rush-live',
      { kind: 'running', nextRollAt: secondsLater(32) },
      0,
    ]);
  });

  it('lets a defender act once between two rolls', () => {
    const live = makeRushWith(['cities']);
    const spot = getProducingSpot(live, 'wheat');
    const [from = 0, to = 0] = listVerticesOfTile(live, spot.tile);
    const ready = withHand(
      withDefenders(withRoads(live, 0, [getEdgeBetween(live, from, to)]), [
        makeDefender(0, from, { isActive: true }),
      ]),
      0,
      { wheat: 1 },
    );
    const moved = actAt(ready, 0, { type: 'move-defender', from, to });
    const activated = actAt(moved, 0, { type: 'activate-defender', vertex: to });
    const back = { type: 'move-defender', from: to, to: from } as const;
    expect(refusalAt(activated, 0, back)).toBe('defender-already-acted');
    expect(
      refusalAt(clockRoll(activated, { dice: [2, 3], eventDie: 'barbarians' }), 0, back),
    ).toBeNull();
  });
});

describe('a rush with the sea expansion', () => {
  it('pauses the clock for a gold field choice, and the next roll waits for it', () => {
    const live = makeRushWith(['sea']);
    const [gold = 0] = listTilesOf(live, 'gold');
    const [corner = 0] = listVerticesOfTile(live, gold);
    const total = readNumberToken(requireTile(live.board, gold).face) ?? 0;
    const rolled = clockRoll(withBuilding(live, 1, corner), { dice: getDiceFor(total) });
    const decision = rolled.pending[0];
    expect([rolled.phase, rolled.rush?.clock, decision?.kind, decision?.seat]).toEqual([
      'rush-paused',
      { kind: 'paused', reason: 'roll-decisions', remainingMilliseconds: FULL_CLOCK_MILLISECONDS },
      'choose-gold',
      1,
    ]);
    expect(prepareRushRoll(rolled, 1).refusal).toBe('wrong-phase');
    const count = decision?.kind === 'choose-gold' ? decision.count : 0;
    const chosen = actAt(
      rolled,
      1,
      { type: 'choose-gold', resources: { ore: count } },
      secondsLater(33),
    );
    expect([chosen.phase, chosen.rush?.clock, chosen.seats[1]?.hand]).toEqual([
      'rush-live',
      { kind: 'running', nextRollAt: secondsLater(63) },
      { ore: count },
    ]);
  });

  it('moves a ship once between two rolls, and again after the next roll', () => {
    const live = makeRushWith(['sea']);
    const route = getSeaRoute(live);
    const [first = 0] = route.edges;
    const other = listSeaEdgesAt(live, route.coast).find((edge) => edge !== first) ?? first;
    const afloat = withShips(withBuilding(live, 0, route.coast), 0, [first]);
    const moved = actAt(afloat, 0, { type: 'move-ship', from: first, to: other });
    const back = { type: 'move-ship', from: other, to: first } as const;
    expect(refusalAt(moved, 0, back)).toBe('ship-not-movable');
    expect(refusalAt(rollAt(moved, [2, 3], secondsLater(30)), 0, back)).toBeNull();
  });

  it('lets the seat holding the blocker right move the pirate on a seven, then resumes', () => {
    const live = makeRushWith(['sea']);
    const seaTile = live.board.tiles.find(
      (tile) => tile.face.kind === 'revealed' && tile.face.terrain === 'sea',
    );
    const seven = clockRoll(live, { dice: [3, 4] });
    expect(seven.pending).toEqual([
      { kind: 'move-blocker', seat: 0, blockers: ['blocker', 'pirate'] },
    ]);
    const moved = actAt(
      seven,
      0,
      { type: 'move-blocker', blocker: 'pirate', tile: seaTile?.id ?? 0 },
      secondsLater(35),
    );
    expect([moved.phase, moved.sea?.pirate, moved.rush?.nextBlockerMover]).toEqual([
      'rush-live',
      seaTile?.id,
      1,
    ]);
  });

  it('crowns a seat at once when an island bonus takes it to the target', () => {
    const live = makeRushWith(['sea']);
    const route = getSeaRoute(live);
    const sailing = withHand(
      withShips(withBuilding(live, 0, route.coast), 0, route.edges),
      0,
      SETTLEMENT_COST,
    );
    const landing = { type: 'place-settlement', vertex: route.landfall } as const;
    const points = countVictoryPoints(actAt(sailing, 0, landing), 0);
    const target = { ...sailing, settings: { ...sailing.settings, pointTarget: points } };
    const landed = actAt(target, 0, landing);
    expect([landed.phase, landed.winner, landed.sea?.islandBonuses.length]).toEqual([
      'finished',
      0,
      1,
    ]);
  });
});

function listPauses(game: CombinationGame): string[] {
  return game.seen.flatMap((state) =>
    state.rush?.clock.kind === 'paused' ? [state.rush.clock.reason] : [],
  );
}

function listActionTypes(game: CombinationGame): string[] {
  return game.records.map((record) => record.action.type);
}

function expectWonAndReplayed(game: CombinationGame): void {
  const winner = game.final.winner ?? -1;
  expect(countVictoryPoints(game.final, winner)).toBeGreaterThanOrEqual(
    game.final.settings.pointTarget,
  );
  expect(reduceAll(game.initial, game.records)).toEqual(game.final);
}

describe('a whole rush game with an expansion', () => {
  it('plays a rush with the sea expansion to a winner and replays it to the same state', () => {
    const game = playCombinationGame({
      settings: { mode: 'rush', expansions: ['sea'], mapLayout: 'generated', mapSeed: 'combo-3' },
      seed: 3,
      inspect: checkCombinedState,
    });
    expectWonAndReplayed(game);
    expect(listActionTypes(game)).toEqual(
      expect.arrayContaining(['place-ship', 'move-ship', 'choose-gold', 'rush-rolled']),
    );
    expect(listPauses(game)).toContain('roll-decisions');
  });

  it('plays a rush with the city expansion to a winner and replays it to the same state', () => {
    const game = playCombinationGame({
      settings: { mode: 'rush', expansions: ['cities'], pointTarget: 13, mapSeed: 'combo-7' },
      seed: 7,
      inspect: checkCombinedState,
    });
    expectWonAndReplayed(game);
    expect(game.final.cities?.barbarianAttacks).toBeGreaterThan(0);
    expect(game.final.diceHistory.every((roll) => roll.eventDie !== null)).toBe(true);
    expect(game.records.some((record) => (record.outcome?.progressCards?.length ?? 0) > 0)).toBe(
      true,
    );
    expect(listActionTypes(game)).toContain('choose-pillaged-city');
    expect(listPauses(game)).toContain('roll-decisions');
  });

  it('plays a rush with both expansions to a winner and replays it to the same state', () => {
    const game = playCombinationGame({
      settings: {
        mode: 'rush',
        expansions: ['sea', 'cities'],
        pointTarget: 13,
        mapLayout: 'generated',
        mapSeed: 'combo-3',
      },
      seed: 3,
      inspect: checkCombinedState,
    });
    expectWonAndReplayed(game);
    expect(listActionTypes(game)).toEqual(expect.arrayContaining(['place-ship', 'choose-gold']));
    expect(game.final.diceHistory.every((roll) => roll.eventDie !== null)).toBe(true);
    expect(listPauses(game)).toContain('roll-decisions');
  });
});
