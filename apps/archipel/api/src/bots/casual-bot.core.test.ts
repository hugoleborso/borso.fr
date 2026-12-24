import { describe, expect, it, vi } from 'vitest';
import type { Action } from '@domain/action.types';
import type { GameState } from '@domain/game-state.types';
import {
  changeSeat,
  makeMainPhase,
  withBuilding,
  withDevelopmentCards,
  withHand,
  withRoads,
} from '@domain/rules/game-fixture.test-utils';
import { scoreHarvest } from '@domain/board/harvest-score.core';
import { makeSeaMain, withShips } from '@domain/sea/sea-fixture.test-utils';
import { makeRushGame } from '@domain/rush/rush-fixture.test-utils';
import { drawFrom, inSetup, viewOf } from './bot-game.test-utils';
import { chooseOptionByValue, readLeader } from './bot-decision.core';
import {
  GOOD_CORNER_SHARE,
  MISSED_MOVE_CHANCE,
  chooseCasualMove,
  chooseCasualOption,
  chooseGreedyMove,
} from './casual-bot.core';

const NO_NOISE = (): number => 0;
const WHEAT_SIX = 23;
const ORE_FIVE = 26;

function rollPhase(state: GameState, seat: number): GameState {
  return {
    ...state,
    phase: 'roll',
    turn: { seat, number: 3, hasRolled: false, buildWindow: null },
  };
}

function takeGold(resource: 'wheat' | 'ore'): Action {
  return { type: 'choose-gold', resources: { [resource]: 2 } };
}

function takeOre(): Action {
  return { type: 'choose-gold', resources: { ore: 1 } };
}

// @FollowsBlueprint test-pure-unit
describe('chooseGreedyMove', () => {
  it('lays a setup road even when no road raises its position', () => {
    const settled = [30, 51, 1].reduce(
      (placed, corner, index) => withBuilding(placed, index + 1, corner),
      withRoads(withBuilding(withBuilding(inSetup(makeMainPhase(0)), 0, 43), 0, 41), 0, [56]),
    );
    const placed: GameState = {
      ...settled,
      setup: { order: [1, 2, 3, 0, 0, 3, 2, 1], step: 4, awaiting: 'road', lastBuilding: 41 },
    };
    const roads = viewOf(placed, 0).legalActions;
    expect(roads.every((action) => action.type === 'place-road')).toBe(true);
    expect(roads).toContainEqual(chooseGreedyMove(viewOf(placed, 0), 'cautious', NO_NOISE));
  });

  it('builds a city rather than a settlement when it can afford one of them', () => {
    const table = withRoads(withBuilding(makeMainPhase(0), 0, 30), 0, [49, 50]);
    const ready = withHand(table, 0, { wheat: 2, ore: 3, wood: 1, brick: 1, wool: 1 });
    expect(chooseGreedyMove(viewOf(ready, 0), 'builder', NO_NOISE)).toEqual({
      type: 'place-city',
      vertex: 30,
    });
  });

  it('trades with the bank when the trade unlocks its city', () => {
    const ready = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wheat: 2, ore: 2, wood: 4 });
    expect(chooseGreedyMove(viewOf(ready, 0), 'builder', NO_NOISE)).toEqual({
      type: 'trade-with-bank',
      give: { wood: 4 },
      receive: { ore: 1 },
    });
  });

  it('ends its turn when no move is worth more than the position', () => {
    const idle = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wood: 1 });
    expect(chooseGreedyMove(viewOf(idle, 0), 'merchant', NO_NOISE)).toEqual({ type: 'end-turn' });
  });

  it('plays a knight before rolling when the blocker sits on its tile', () => {
    const holding = withDevelopmentCards(withBuilding(makeMainPhase(0), 0, 30), 0, { knight: 1 });
    const blocked = rollPhase({ ...holding, blocker: WHEAT_SIX }, 0);
    expect(chooseGreedyMove(viewOf(blocked, 0), 'merchant', NO_NOISE)).toEqual({
      type: 'play-development-card',
      card: { kind: 'knight' },
    });
    expect(chooseGreedyMove(viewOf(rollPhase(holding, 0), 0), 'merchant', NO_NOISE)).toEqual({
      type: 'roll',
    });
  });

  it('plays the knight among its cards only for a blocker on one of its own buildings', () => {
    const cards = { 'road-building': 1, knight: 1 };
    const spread = withBuilding(withBuilding(makeMainPhase(0), 0, 30), 0, 0);
    const blocked = rollPhase({ ...withDevelopmentCards(spread, 0, cards), blocker: WHEAT_SIX }, 0);
    expect(chooseGreedyMove(viewOf(blocked, 0), 'merchant', NO_NOISE)).toEqual({
      type: 'play-development-card',
      card: { kind: 'knight' },
    });
    const theirs = withBuilding(withBuilding(makeMainPhase(0), 1, 30), 0, 0);
    const notMine = rollPhase({ ...withDevelopmentCards(theirs, 0, cards), blocker: WHEAT_SIX }, 0);
    expect(chooseGreedyMove(viewOf(notMine, 0), 'merchant', NO_NOISE)).toEqual({ type: 'roll' });
  });

  it('ignores a blocker on its desert corner', () => {
    const holding = withDevelopmentCards(withBuilding(makeMainPhase(0), 0, 25), 0, { knight: 1 });
    expect(chooseGreedyMove(viewOf(rollPhase(holding, 0), 0), 'merchant', NO_NOISE)).toEqual({
      type: 'roll',
    });
  });

  it('fixes the dice before rolling when a total harvests its buildings twice', () => {
    const view = viewOf(rollPhase(withBuilding(makeMainPhase(0), 0, 30, 'city'), 0), 0);
    const chosen: Action = {
      type: 'play-progress-card',
      card: { kind: 'choose-dice', dice: [3, 3] },
    };
    expect(
      chooseGreedyMove({ ...view, legalActions: [{ type: 'roll' }, chosen] }, 'merchant', NO_NOISE),
    ).toEqual(chosen);
  });

  it('plays a knight before rolling when it takes the largest army', () => {
    const holding = changeSeat(withDevelopmentCards(makeMainPhase(0), 0, { knight: 1 }), 0, {
      playedKnights: 2,
    });
    const army = rollPhase(holding, 0);
    expect(chooseGreedyMove(viewOf(army, 0), 'merchant', NO_NOISE)).toEqual({
      type: 'play-development-card',
      card: { kind: 'knight' },
    });
    const held = changeSeat({ ...army, awards: { ...army.awards, largestArmy: 1 } }, 1, {
      playedKnights: 3,
    });
    expect(chooseGreedyMove(viewOf(held, 0), 'merchant', NO_NOISE)).toEqual({ type: 'roll' });
    const owned = { ...army, awards: { ...army.awards, largestArmy: 0 } };
    expect(chooseGreedyMove(viewOf(owned, 0), 'merchant', NO_NOISE)).toEqual({ type: 'roll' });
    const early = changeSeat(army, 0, { playedKnights: 1 });
    expect(chooseGreedyMove(viewOf(early, 0), 'merchant', NO_NOISE)).toEqual({ type: 'roll' });
    const beaten = changeSeat({ ...army, awards: { ...army.awards, largestArmy: 1 } }, 1, {
      playedKnights: 2,
    });
    expect(chooseGreedyMove(viewOf(beaten, 0), 'merchant', NO_NOISE)).toEqual({
      type: 'play-development-card',
      card: { kind: 'knight' },
    });
  });

  it('chooses nothing in a roll phase that is not its own', () => {
    expect(
      chooseGreedyMove(viewOf(rollPhase(makeMainPhase(0), 0), 1), 'merchant', NO_NOISE),
    ).toBeNull();
  });

  it('votes done in a live rush when nothing is worth building, then rests', () => {
    const rush = makeRushGame();
    expect(chooseGreedyMove(viewOf(rush, 1), 'merchant', NO_NOISE)).toEqual({ type: 'vote-done' });
    const voted = { ...rush, rush: { ...rush.rush, votedDone: [1] } };
    expect(chooseGreedyMove(viewOf(voted, 1), 'merchant', NO_NOISE)).toBeNull();
  });

  it('breaks a tie between equal moves with the draw, and keeps the first without one', () => {
    const view = {
      ...viewOf(makeMainPhase(0), 0),
      legalActions: [takeGold('wheat'), takeGold('ore')],
    };
    expect(chooseGreedyMove(view, 'merchant', NO_NOISE)).toEqual(takeGold('wheat'));
    expect(chooseGreedyMove(view, 'merchant', drawFrom([0, 0.9]))).toEqual(takeGold('ore'));
  });

  it('ends its turn rather than play a move the position does not value', () => {
    const idle = viewOf(withHand(makeMainPhase(0), 0, {}), 0);
    const listed: Action[] = [{ type: 'steal', victim: 1 }, ...idle.legalActions];
    expect(chooseGreedyMove({ ...idle, legalActions: listed }, 'merchant', NO_NOISE)).toEqual({
      type: 'end-turn',
    });
    expect(chooseGreedyMove({ ...idle, legalActions: [] }, 'merchant', NO_NOISE)).toBeNull();
  });
});

const NO_MISS = (): number => 0.99;

describe('chooseCasualMove', () => {
  it('sets its first corners on one of the good ones, not always on the best', () => {
    const view = viewOf(inSetup(makeMainPhase(0)), 0);
    const harvests = view.legalActions.flatMap((action) =>
      action.type === 'place-settlement' ? [scoreHarvest(view.board, action.vertex)] : [],
    );
    const best = Math.max(...harvests);
    const chosen = Array.from({ length: 50 }, (_, index) =>
      chooseCasualMove(view, 'merchant', () => index / 50),
    ).map((action) =>
      action?.type === 'place-settlement' ? scoreHarvest(view.board, action.vertex) : 0,
    );
    expect(Math.max(...chosen)).toBe(best);
    expect(Math.min(...chosen)).toBe(
      Math.min(...harvests.filter((harvest) => harvest >= GOOD_CORNER_SHARE * best)),
    );
    expect(new Set(chosen).size).toBeGreaterThan(1);
  });

  it('counts a corner just above the good share as a good one', () => {
    const view = viewOf(inSetup(makeMainPhase(0)), 0);
    const corners = view.legalActions.flatMap((action) =>
      action.type === 'place-settlement'
        ? [{ action, harvest: scoreHarvest(view.board, action.vertex) }]
        : [],
    );
    const listed = [10, 7].flatMap((harvest) =>
      corners.filter((corner) => corner.harvest === harvest).slice(0, 1),
    );
    const legalActions = listed.map((corner) => corner.action);
    expect(legalActions).toHaveLength(2);
    expect(chooseCasualMove({ ...view, legalActions }, 'merchant', NO_MISS)).toEqual(
      legalActions[1],
    );
  });

  it('draws among every corner when none of them harvests anything', () => {
    const view = viewOf(inSetup(makeMainPhase(0)), 0);
    const tiles = view.board.tiles.map((tile) => ({
      ...tile,
      face: { kind: 'revealed', terrain: 'desert', numberToken: null } as const,
    }));
    const barren = { ...view, board: { ...view.board, tiles } };
    expect(chooseCasualMove(barren, 'merchant', NO_MISS)).toEqual(view.legalActions.at(-1));
  });

  it('lays its setup road where it is worth most', () => {
    const placed: GameState = {
      ...withBuilding(inSetup(makeMainPhase(0)), 0, 43),
      setup: { order: [0, 1, 1, 0], step: 0, awaiting: 'road', lastBuilding: 43 },
    };
    const view = viewOf(placed, 0);
    expect(chooseCasualMove(view, 'merchant', NO_NOISE)).toEqual(
      chooseGreedyMove(view, 'merchant', NO_NOISE),
    );
  });

  const table = withRoads(withBuilding(makeMainPhase(0), 0, 30), 0, [49, 50]);
  const twoBuilds = withHand(table, 0, { wheat: 2, ore: 3, wood: 1, brick: 1, wool: 1 });

  it('misses its best move from time to time for its second idea', () => {
    const view = viewOf(twoBuilds, 0);
    const choose = (first: number) =>
      chooseCasualMove(view, 'builder', drawFrom([first, ...view.legalActions.map(() => 0)]));
    expect(choose(MISSED_MOVE_CHANCE)).toEqual({ type: 'place-city', vertex: 30 });
    expect(choose(MISSED_MOVE_CHANCE - 0.01)?.type).toBe('place-settlement');
  });

  it('never misses the move that wins the game', () => {
    const { settings } = twoBuilds;
    const lastPoint = { ...twoBuilds, settings: { ...settings, pointTarget: 2 } };
    expect(chooseCasualMove(viewOf(lastPoint, 0), 'builder', NO_NOISE)?.type).toBe('place-city');
  });

  it('plays its best move when it has no second idea worth more than its position', () => {
    const only = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wheat: 2, ore: 3 });
    expect(chooseCasualMove(viewOf(only, 0), 'builder', NO_NOISE)).toEqual({
      type: 'place-city',
      vertex: 30,
    });
    const alone = { ...viewOf(only, 0), legalActions: [{ type: 'end-turn' } as const] };
    expect(chooseCasualMove(alone, 'builder', NO_NOISE)).toEqual({ type: 'end-turn' });
    expect(chooseCasualMove({ ...alone, legalActions: [] }, 'builder', NO_NOISE)).toBeNull();
  });

  it('never misses its roll, and spends no draw on it', () => {
    const holding = withDevelopmentCards(withBuilding(makeMainPhase(0), 0, 30), 0, { knight: 1 });
    const draw = vi.fn(NO_NOISE);
    expect(chooseCasualMove(viewOf(rollPhase(holding, 0), 0), 'merchant', draw)).toEqual({
      type: 'roll',
    });
    expect(draw).not.toHaveBeenCalled();
  });
});

function chooseAt(state: GameState, options: readonly Action[]): Action | undefined {
  return chooseCasualOption(viewOf(state, 0), options, 'merchant');
}

describe('chooseCasualOption', () => {
  it('moves the blocker where it stops the most, whoever leads, and never onto its own tile', () => {
    const table = withHand(
      withBuilding(withBuilding(withBuilding(makeMainPhase(0), 1, 30), 2, 41), 3, 33),
      3,
      { wood: 2 },
    );
    const moves: Action[] = [WHEAT_SIX, ORE_FIVE].map((tile) => ({
      type: 'move-blocker',
      blocker: 'blocker',
      tile,
    }));
    const beside = table.board.vertices.find(
      ({ tiles }) => tiles.includes(WHEAT_SIX) && !tiles.includes(ORE_FIVE),
    );
    const own = withBuilding(table, 0, beside?.id ?? 0, 'city');
    expect(readLeader(viewOf(table, 0))).toBe(3);
    expect(chooseOptionByValue(viewOf(table, 0), moves, 'merchant')).toEqual(moves[1]);
    expect(chooseAt(table, moves)).toEqual(moves[0]);
    expect(chooseAt(own, moves)).toEqual(moves[1]);
  });

  it('steals from the fullest hand rather than from the leader', () => {
    const table = withHand(withBuilding(makeMainPhase(0), 1, 30), 2, { wood: 3 });
    const steals: Action[] = [1, 2].map((victim) => ({ type: 'steal', victim }));
    expect(chooseOptionByValue(viewOf(table, 0), steals, 'merchant')).toEqual(steals[0]);
    expect(chooseAt(table, steals)).toEqual(steals[1]);
  });

  it('sends the pirate and answers every other decision as it values them', () => {
    const sea = withShips(withShips(makeSeaMain(0), 1, [3]), 0, [9]);
    const pirates: Action[] = [9, 3].map((edge) => ({
      type: 'move-blocker',
      blocker: 'pirate',
      tile: sea.board.edges[edge]?.tiles[0] ?? 0,
    }));
    expect(chooseAt(sea, pirates)).toEqual(pirates[1]);
    const ready = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wheat: 2, ore: 2 });
    expect(chooseAt(ready, [{ type: 'choose-gold', resources: { wood: 1 } }, takeOre()])).toEqual(
      takeOre(),
    );
  });
});
