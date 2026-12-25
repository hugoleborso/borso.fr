import { describe, expect, it } from 'vitest';
import type { RandomDraw } from '@borso/shared/random/seeded-generator';
import type { Action, ActionType } from '@domain/action.types';
import {
  makeCitiesMain,
  makeDefender,
  withDefenders,
  withImprovement,
} from '@domain/cities/cities-fixture.test-utils';
import type { BotStyle } from '@domain/game-settings.types';
import type { GameState, SetupState } from '@domain/game-state.types';
import {
  act,
  changeSeat,
  listPathEdges,
  makeMainPhase,
  withBuilding,
  withDevelopmentCards,
  withHand,
  withRoads,
} from '@domain/rules/game-fixture.test-utils';
import { makeRushGame } from '@domain/rush/rush-fixture.test-utils';
import { listTilesToReveal } from '@domain/sea/hidden-tile.core';
import { makeSeaMain } from '@domain/sea/sea-fixture.test-utils';
import type { SeatView } from '@domain/views/seat-view.types';
import { inSetup, viewOf } from './bot-game.test-utils';
import { projectAction, readPosition } from './bot-position.core';
import { STYLE_WEIGHTS } from './bot-styles.core';
import { chooseGreedyMove } from './casual-bot.core';
import {
  EXPERT_NODE_BUDGET,
  EXPERT_RUSH_NODE_BUDGET,
  WIN_VALUE,
  chooseExpertMove,
  readNodeBudget,
  searchOwnTurn,
  selectFrontier,
} from './expert-search.core';
import { scoreGreedyValue } from './greedy-value.core';
import { chooseSolidMove } from './solid-bot.core';
import { chooseTimedCard } from './solid-timing.core';
import { countMostPointsInATurn } from './turn-gain.core';

const NO_NOISE = (): number => 0;
const OWN_PATH: readonly number[] = [30, 29, 19, 18, 8, 7];
const RIVAL_PATH: readonly number[] = [43, 34, 33, 24, 23, 22];
const MOST_TURN_MOVES = 6;
const COASTAL_CORNER = 28;
const REVEALING_EDGE = 34;
const COASTAL_EDGE = 39;
const WHEAT_SIX = 23;
const WHEAT_FIVE = 24;
const BOXED_EDGES: ReadonlySet<number> = new Set([53, 54, 58]);

type Chooser = (view: SeatView, style: BotStyle, draw: RandomDraw) => Action | null;

function makeRoadRace(): GameState {
  const cities = [30, 12, 50, 38].reduce(
    (placed, corner) => withBuilding(placed, 0, corner, 'city'),
    makeMainPhase(0),
  );
  const roads = withRoads(cities, 0, listPathEdges(cities, OWN_PATH.slice(0, 5)));
  const rival = withRoads(withBuilding(roads, 1, 43), 1, listPathEdges(roads, RIVAL_PATH));
  const held = { ...rival, awards: { ...rival.awards, longestRoad: 1 } };
  return withHand(held, 0, { wood: 2, brick: 2, wheat: 1, wool: 1 });
}

function playOwnTurn(state: GameState, choose: Chooser): GameState {
  return Array.from({ length: MOST_TURN_MOVES }).reduce<GameState>((current) => {
    if (current.turn?.seat !== 0 || current.phase !== 'main') return current;
    const action = choose(viewOf(current, 0), 'merchant', NO_NOISE);
    return action === null ? current : act(current, 0, action);
  }, state);
}

function line(move: ActionType, value: number, state: unknown = 'open') {
  return { state, move, value };
}

// @FollowsBlueprint test-pure-unit
describe('searchOwnTurn', () => {
  it('finds the two roads that take the longest road and win this turn', () => {
    const race = makeRoadRace();
    expect(searchOwnTurn(viewOf(race, 0), 'merchant', EXPERT_NODE_BUDGET).value).toBe(WIN_VALUE);
    expect(playOwnTurn(race, chooseExpertMove).winner).toBe(0);
    expect(playOwnTurn(race, chooseSolidMove).winner).toBeNull();
    expect(playOwnTurn(race, chooseGreedyMove).winner).toBeNull();
  });

  it('buys a card for the victory points the unseen deck may hold', () => {
    const cities = [30, 12, 50, 38].reduce(
      (placed, corner) => withBuilding(placed, 0, corner, 'city'),
      makeMainPhase(0),
    );
    const near = withHand(withBuilding(cities, 0, 43), 0, { wheat: 1, wool: 1, ore: 1 });
    const bestLine = searchOwnTurn(viewOf(near, 0), 'merchant', EXPERT_NODE_BUDGET);
    expect(bestLine.first).toEqual({ type: 'buy-development-card' });
    expect(bestLine.value).toBeGreaterThan((WIN_VALUE * 5) / 25);
    expect(bestLine.nodes).toBe(5);
  });

  it('values a ship that reveals a hidden tile by its projection alone', () => {
    const coast = withHand(withBuilding(makeSeaMain(0), 0, COASTAL_CORNER), 0, {
      wood: 1,
      wool: 1,
    });
    const view = viewOf(coast, 0);
    const reveal = view.legalActions.filter(
      (action) => action.type === 'place-ship' && listTilesToReveal(coast, action).length > 0,
    );
    const weights = STYLE_WEIGHTS.cautious;
    const ship: Action = { type: 'place-ship', edge: REVEALING_EDGE };
    expect(reveal).toEqual([ship]);
    const bestLine = searchOwnTurn(
      { ...view, legalActions: reveal },
      'cautious',
      EXPERT_NODE_BUDGET,
    );
    expect(bestLine.first).toEqual(ship);
    expect(bestLine.nodes).toBe(1);
    expect(bestLine.value).toBeCloseTo(
      scoreGreedyValue(projectAction(view, readPosition(view), ship, weights), weights),
    );
  });

  it('values a knight by its projection, since the blocker move it opens lies past the line', () => {
    const holding = withDevelopmentCards(
      withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wood: 1 }),
      0,
      { knight: 1 },
    );
    const view = viewOf(holding, 0);
    const knight: Action = { type: 'play-development-card', card: { kind: 'knight' } };
    expect(view.legalActions).toContainEqual(knight);
    const weights = STYLE_WEIGHTS.merchant;
    const bestLine = searchOwnTurn(
      { ...view, legalActions: [knight] },
      'merchant',
      EXPERT_NODE_BUDGET,
    );
    expect(bestLine).toEqual({
      first: knight,
      value: scoreGreedyValue(projectAction(view, readPosition(view), knight, weights), weights),
      nodes: 1,
    });
  });

  it('draws only the card kinds the unseen deck can still hold', () => {
    const cities = [30, 12, 50, 38].reduce(
      (placed, corner) => withBuilding(placed, 0, corner, 'city'),
      makeMainPhase(0),
    );
    const near = withDevelopmentCards(
      withHand(withBuilding(cities, 0, 43), 0, { wheat: 1, wool: 1, ore: 1 }),
      0,
      { monopoly: 2 },
    );
    const view = viewOf(near, 0);
    const buy: Action = { type: 'buy-development-card' };
    const bestLine = searchOwnTurn(
      { ...view, legalActions: [buy] },
      'merchant',
      EXPERT_NODE_BUDGET,
    );
    expect(bestLine.nodes).toBe(4);
    expect(bestLine.value).toBeLessThan(WIN_VALUE);
  });

  it('trades for a city the rules list only once the trade is made', () => {
    const short = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wheat: 2, ore: 2, wood: 4 });
    const view = viewOf(short, 0);
    expect(view.legalActions.some((action) => action.type === 'place-city')).toBe(false);
    expect(searchOwnTurn(view, 'builder', EXPERT_NODE_BUDGET).first).toEqual({
      type: 'trade-with-bank',
      give: { wood: 4 },
      receive: { ore: 1 },
    });
  });

  it('stops at its node budget and skips a move its rebuilt state refuses', () => {
    const view = viewOf(makeRoadRace(), 0);
    expect(searchOwnTurn(view, 'merchant', 1).nodes).toBe(1);
    expect(searchOwnTurn(view, 'merchant', 0)).toEqual({
      first: null,
      value: searchOwnTurn({ ...view, legalActions: [] }, 'merchant', 0).value,
      nodes: 0,
    });
    const refused: Action = { type: 'place-city', vertex: 43 };
    expect(searchOwnTurn({ ...view, legalActions: [refused] }, 'merchant', 9).first).toBeNull();
  });

  it('keeps its position over a free road worth exactly as much', () => {
    const boxed = [30, 51, 1].reduce(
      (placed, corner, index) => withBuilding(placed, index + 1, corner),
      withRoads(withBuilding(withBuilding(makeMainPhase(0), 0, 43), 0, 41), 0, [56]),
    );
    const free = withHand(changeSeat(boxed, 0, { freeRoads: 1 }), 0, {});
    const view = viewOf(free, 0);
    const boxedRoads = view.legalActions.filter(
      (action) => action.type === 'place-road' && BOXED_EDGES.has(action.edge),
    );
    expect(boxedRoads).toHaveLength(BOXED_EDGES.size);
    const bestLine = searchOwnTurn({ ...view, legalActions: boxedRoads }, 'cautious', 1);
    expect(bestLine.first).toBeNull();
    expect(bestLine.nodes).toBe(1);
  });

  it('sees no gain in a turn with nothing to build', () => {
    const idle = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wood: 1 });
    expect(searchOwnTurn(viewOf(idle, 0), 'merchant', EXPERT_NODE_BUDGET).first).toBeNull();
  });
});

describe('selectFrontier', () => {
  it('keeps the best open line of each move, best first, within the beam', () => {
    expect(
      selectFrontier([
        line('place-road', 3),
        line('place-road', 5),
        line('place-city', 9, null),
        line('trade-with-bank', 4),
        line('place-settlement', 1),
        line('buy-development-card', 2),
        line('place-ship', 0),
      ]),
    ).toEqual([
      line('place-road', 5),
      line('trade-with-bank', 4),
      line('buy-development-card', 2),
      line('place-settlement', 1),
    ]);
  });
});

describe('readNodeBudget', () => {
  it('thinks with a smaller node budget in a live rush', () => {
    const near = { pointTarget: 1 };
    const turn = withHand(makeMainPhase(0, near), 0, { wood: 3 });
    const rush = withHand(makeRushGame(near), 1, { wood: 3 });
    expect(readNodeBudget(viewOf(turn, 0))).toBe(EXPERT_NODE_BUDGET);
    expect(readNodeBudget(viewOf(rush, 1))).toBe(EXPERT_RUSH_NODE_BUDGET);
    expect(EXPERT_RUSH_NODE_BUDGET).toBeLessThan(EXPERT_NODE_BUDGET);
  });

  it('searches nothing while no line of the turn can reach the target', () => {
    const turn = withHand(makeMainPhase(0, { pointTarget: 2 }), 0, { wood: 3 });
    expect(readNodeBudget(viewOf(turn, 0))).toBe(0);
  });

  it('searches a turn that can bring five points', () => {
    const table = {
      ...makeCitiesMain(0),
      settings: { ...makeCitiesMain(0).settings, pointTarget: 8 },
    };
    const built = withBuilding(withBuilding(table, 0, 30, 'city'), 0, 19);
    const lined = withRoads(built, 0, listPathEdges(built, OWN_PATH.slice(0, 5)));
    const ready = withHand(withImprovement(lined, 0, 'science', 3), 0, {
      wood: 1,
      brick: 1,
      wheat: 2,
      ore: 3,
      paper: 4,
    });
    const view = viewOf(ready, 0);
    expect(searchOwnTurn(view, 'merchant', readNodeBudget(view)).value).toBe(WIN_VALUE);
  });
});

describe('chooseExpertMove', () => {
  it('ends its turn when no line gains, and chooses nothing with no move listed', () => {
    const idle = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wood: 1 });
    expect(chooseExpertMove(viewOf(idle, 0), 'merchant', NO_NOISE)).toEqual({ type: 'end-turn' });
    const empty = { ...viewOf(idle, 0), legalActions: [] };
    expect(chooseExpertMove(empty, 'merchant', NO_NOISE)).toBeNull();
  });

  it('plays the Confirmé move over a better line that wins nothing this turn', () => {
    const coast = withHand(withBuilding(makeSeaMain(0), 0, COASTAL_CORNER), 0, {
      wood: 2,
      wool: 2,
      brick: 1,
    });
    const view = viewOf(coast, 0);
    const search = searchOwnTurn(view, 'builder', EXPERT_NODE_BUDGET);
    const solid = chooseSolidMove(view, 'builder', NO_NOISE);
    expect(search.first).toEqual({ type: 'place-ship', edge: COASTAL_EDGE });
    expect(search.value).toBeLessThan(WIN_VALUE);
    expect(solid).toEqual({ type: 'place-road', edge: COASTAL_EDGE });
    expect(chooseExpertMove(view, 'builder', NO_NOISE)).toEqual(solid);
    const pointTarget = 1 + countMostPointsInATurn(view, 0, 5);
    const close = { ...view, settings: { ...view.settings, pointTarget } };
    expect(readNodeBudget(close)).toBe(EXPERT_NODE_BUDGET);
    expect(chooseExpertMove(close, 'builder', NO_NOISE)).toEqual(solid);
  });

  it('starts a line that wins the turn before it plays its timed card', () => {
    const race = withDevelopmentCards({ ...makeRoadRace(), blocker: WHEAT_SIX }, 0, { knight: 1 });
    const view = viewOf(race, 0);
    expect(chooseTimedCard(view)).toEqual({
      type: 'play-development-card',
      card: { kind: 'knight' },
    });
    expect(chooseExpertMove(view, 'merchant', NO_NOISE)?.type).toBe('place-road');
    expect(playOwnTurn(race, chooseExpertMove).winner).toBe(0);
  });

  it('plays its timed card when no line wins the turn', () => {
    const blocked = withDevelopmentCards(
      withHand({ ...withBuilding(makeMainPhase(0), 0, 30), blocker: WHEAT_SIX }, 0, {
        wheat: 2,
        ore: 3,
      }),
      0,
      { knight: 1 },
    );
    expect(chooseExpertMove(viewOf(blocked, 0), 'builder', NO_NOISE)).toEqual({
      type: 'play-development-card',
      card: { kind: 'knight' },
    });
  });

  it('opens on the resources it lacks where a Confirmé adds up the harvest', () => {
    const table = withBuilding(withBuilding(inSetup(makeMainPhase(0)), 1, 30), 0, 43);
    const second = viewOf(table, 0);
    expect(chooseExpertMove(second, 'merchant', NO_NOISE)).toEqual({
      type: 'place-settlement',
      vertex: 2,
    });
    expect(chooseSolidMove(second, 'merchant', NO_NOISE)).toEqual({
      type: 'place-settlement',
      vertex: 41,
    });
  });

  it('points its setup road where an Amateur does not', () => {
    const setup: SetupState = { order: [0, 1, 1, 0], step: 0, awaiting: 'road', lastBuilding: 2 };
    const table = { ...withBuilding(inSetup(makeMainPhase(0)), 0, 2), setup };
    const road = chooseExpertMove(viewOf(table, 0), 'merchant', NO_NOISE);
    expect(road).toEqual({ type: 'place-road', edge: listPathEdges(table, [2, 14])[0] });
    expect(chooseGreedyMove(viewOf(table, 0), 'merchant', NO_NOISE)).not.toEqual(road);
  });

  it('chases the blocker off its own tile with an active defender', () => {
    const table = withDefenders(withBuilding(makeCitiesMain(0), 0, 30), [
      makeDefender(0, 29, { isActive: true }),
    ]);
    const view = viewOf({ ...table, blocker: WHEAT_FIVE }, 0);
    const chase: Action = { type: 'chase-blocker', defender: 29 };
    expect(view.legalActions).toContainEqual(chase);
    expect(chooseExpertMove(view, 'merchant', NO_NOISE)).toEqual(chase);
  });

  it('rolls and decides as a Confirmé outside its building phases', () => {
    const holding = withDevelopmentCards(makeMainPhase(0), 0, { knight: 1 });
    const rolling: GameState = {
      ...holding,
      phase: 'roll',
      turn: { seat: 0, number: 3, hasRolled: false, buildWindow: null },
    };
    expect(chooseExpertMove(viewOf(rolling, 0), 'merchant', NO_NOISE)).toEqual({ type: 'roll' });
  });
});
