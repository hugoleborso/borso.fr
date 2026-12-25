import { describe, expect, it } from 'vitest';
import { scoreHarvest } from '@domain/board/harvest-score.core';
import type { RandomDraw } from '@borso/shared/random/seeded-generator';
import type { Action } from '@domain/action.types';
import type { BotStyle } from '@domain/game-settings.types';
import type { GameState, SetupState } from '@domain/game-state.types';
import {
  act,
  listPathEdges,
  makeMainPhase,
  withBuilding,
  withDevelopmentCards,
  withHand,
  withRoads,
} from '@domain/rules/game-fixture.test-utils';
import { makeSeaMain, withShips } from '@domain/sea/sea-fixture.test-utils';
import { inSetup, viewOf } from './bot-game.test-utils';
import { chooseGreedyMove } from './casual-bot.core';
import { chooseSolidMove } from './solid-bot.core';

const NO_NOISE = (): number => 0;
const WOOD_PORT_CORNER = 3;
const WHEAT_SIX = 23;
const RICH_CORNER = 43;
const WOOD_CORNER = 1;
const WHEAT_CORNER = 41;
const MOST_TURN_MOVES = 6;

type Chooser = (
  view: ReturnType<typeof viewOf>,
  style: BotStyle,
  draw: RandomDraw,
) => Action | null;

function playOwnTurn(state: GameState, choose: Chooser): GameState {
  return Array.from({ length: MOST_TURN_MOVES }).reduce<GameState>((current) => {
    if (current.turn?.seat !== 0 || current.phase !== 'main') return current;
    const action = choose(viewOf(current, 0), 'builder', NO_NOISE);
    if (action === null) return current;
    const outcome =
      action.type === 'buy-development-card' ? { developmentCard: 'knight' as const } : null;
    return act(current, 0, action, outcome);
  }, state);
}

function countCities(state: GameState): number {
  return state.buildings.filter((building) => building.seat === 0 && building.kind === 'city')
    .length;
}

// @FollowsBlueprint test-pure-unit
describe('chooseSolidMove', () => {
  it('makes the two-trade city an Amateur misses', () => {
    const ready = withHand(withBuilding(makeMainPhase(0), 0, WOOD_PORT_CORNER), 0, {
      wheat: 1,
      ore: 2,
      wood: 4,
    });
    expect(chooseSolidMove(viewOf(ready, 0), 'builder', NO_NOISE)).toEqual({
      type: 'trade-with-bank',
      give: { wood: 2 },
      receive: { wheat: 1 },
    });
    expect(countCities(playOwnTurn(ready, chooseSolidMove))).toBe(1);
    expect(countCities(playOwnTurn(ready, chooseGreedyMove))).toBe(0);
  });

  it('builds what it can afford rather than plan around it', () => {
    const ready = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wheat: 2, ore: 3, wood: 4 });
    expect(chooseSolidMove(viewOf(ready, 0), 'builder', NO_NOISE)).toEqual({
      type: 'place-city',
      vertex: 30,
    });
  });

  it('builds the city it can afford over a plan worth less', () => {
    const port = withHand(withBuilding(makeMainPhase(0), 0, WOOD_PORT_CORNER), 0, {
      wheat: 2,
      ore: 3,
      wood: 4,
    });
    expect(chooseSolidMove(viewOf(port, 0), 'merchant', NO_NOISE)).toEqual({
      type: 'place-city',
      vertex: WOOD_PORT_CORNER,
    });
  });

  it('builds the city it can afford over a plan that beats only standing still', () => {
    const roads = withRoads(withBuilding(makeMainPhase(0), 0, 30), 0, [49, 50]);
    const rival = withRoads(roads, 1, listPathEdges(roads, [RICH_CORNER, 34]));
    const both = withHand(rival, 0, { wood: 1, brick: 1, wheat: 3, ore: 7 });
    expect(chooseSolidMove(viewOf(both, 0), 'builder', NO_NOISE)).toEqual({
      type: 'place-city',
      vertex: 30,
    });
  });

  it('chooses nothing when every listed move is worth less than its position', () => {
    const idle = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wool: 4 });
    const losing: Action = { type: 'trade-with-bank', give: { wool: 4 }, receive: { wood: 1 } };
    const view = { ...viewOf(idle, 0), legalActions: [losing] };
    expect(chooseSolidMove(view, 'builder', NO_NOISE)).toBeNull();
  });

  it('plays its timed card before any build', () => {
    const blocked = withDevelopmentCards(
      withHand({ ...withBuilding(makeMainPhase(0), 0, 30), blocker: WHEAT_SIX }, 0, {
        wheat: 2,
        ore: 3,
      }),
      0,
      { knight: 1 },
    );
    expect(chooseSolidMove(viewOf(blocked, 0), 'builder', NO_NOISE)).toEqual({
      type: 'play-development-card',
      card: { kind: 'knight' },
    });
  });

  it('moves a ship toward a spot where an Amateur leaves it', () => {
    const sailing = withHand(withShips(withBuilding(makeSeaMain(0), 0, 29), 0, [36]), 0, {});
    expect(chooseSolidMove(viewOf(sailing, 0), 'merchant', NO_NOISE)).toEqual({
      type: 'move-ship',
      from: 36,
      to: 35,
    });
    expect(chooseGreedyMove(viewOf(sailing, 0), 'merchant', NO_NOISE)).toEqual({
      type: 'end-turn',
    });
  });

  it('ends its turn when nothing is worth more, and chooses nothing with no move listed', () => {
    const idle = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wood: 1 });
    expect(chooseSolidMove(viewOf(idle, 0), 'merchant', NO_NOISE)).toEqual({ type: 'end-turn' });
    expect(
      chooseSolidMove({ ...viewOf(idle, 0), legalActions: [] }, 'merchant', NO_NOISE),
    ).toBeNull();
  });

  it('opens on wheat and ore where an Amateur counts only the pips', () => {
    const opening = viewOf(withBuilding(inSetup(makeMainPhase(0)), 1, 30), 0);
    expect(chooseSolidMove(opening, 'cautious', NO_NOISE)).toEqual({
      type: 'place-settlement',
      vertex: WHEAT_CORNER,
    });
    expect(scoreHarvest(opening.board, WOOD_CORNER)).toBe(
      scoreHarvest(opening.board, WHEAT_CORNER),
    );
  });

  it('takes the longest road rather than settle one more corner', () => {
    const table = makeMainPhase(0);
    const roads = withRoads(
      withBuilding(table, 0, 41),
      0,
      listPathEdges(table, [41, 42, 47, 48, 49]),
    );
    const ready = withHand(roads, 0, { wood: 1, brick: 1, wheat: 1, wool: 1 });
    expect(chooseSolidMove(viewOf(ready, 0), 'merchant', NO_NOISE)?.type).toBe('place-road');
    expect(chooseGreedyMove(viewOf(ready, 0), 'merchant', NO_NOISE)?.type).toBe('place-settlement');
  });

  it('plays the setup road and the roll as an Amateur', () => {
    const setup: SetupState = {
      order: [0, 1, 1, 0],
      step: 0,
      awaiting: 'road',
      lastBuilding: RICH_CORNER,
    };
    const paving = viewOf({ ...withBuilding(inSetup(makeMainPhase(0)), 0, RICH_CORNER), setup }, 0);
    expect(chooseSolidMove(paving, 'merchant', NO_NOISE)).toEqual(
      chooseGreedyMove(paving, 'merchant', NO_NOISE),
    );
    const rolling: GameState = {
      ...makeMainPhase(0),
      phase: 'roll',
      turn: { seat: 0, number: 3, hasRolled: false, buildWindow: null },
    };
    expect(chooseSolidMove(viewOf(rolling, 0), 'merchant', NO_NOISE)).toEqual({ type: 'roll' });
  });
});
