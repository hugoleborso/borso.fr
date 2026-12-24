import { describe, expect, it } from 'vitest';
import type { Action } from '@domain/action.types';
import { getEdgeBetween, makeMainPhase, withBuilding } from '@domain/rules/game-fixture.test-utils';
import type { GameState, SetupState } from '@domain/game-state.types';
import { chooseGreedyMove } from './casual-bot.core';
import { drawFrom, inSetup, viewOf } from './bot-game.test-utils';
import {
  PLANNED_VARIETY_VALUE,
  chooseHarvestOpening,
  choosePlannedOpening,
  scoreCorners,
  scoreRoadAhead,
} from './opening.core';
import { scoreSpot } from './greedy-value.core';
import { STYLE_WEIGHTS } from './bot-styles.core';

const VARIETY = 3;
const NO_NOISE = (): number => 0;
const RICHEST_CORNER = 30;
const WHEAT_CORNER = 41;
const WOOD_CORNER = 1;
const VARIED_CORNER = 43;
const WOOD_BRICK_CORNER = 2;
const DESERT_CORNER = 27;
const LONE_WHEAT_CORNER = 26;
const WHEAT_AND_ORE_CORNER = 39;

function place(vertex: number): Action {
  return { type: 'place-settlement', vertex };
}

function awaitingRoad(state: GameState, lastBuilding: number): GameState {
  const setup: SetupState = { order: [0, 1, 1, 0], step: 0, awaiting: 'road', lastBuilding };
  return { ...withBuilding(inSetup(state), 0, lastBuilding), setup };
}

// @FollowsBlueprint test-pure-unit
describe('scoreCorners', () => {
  it('adds the weighted harvest of the corners and counts each resource once', () => {
    const { board } = makeMainPhase(0);
    const spot = (corner: number) => scoreSpot(board, corner, STYLE_WEIGHTS.merchant);
    expect(scoreCorners(board, [], VARIETY)).toBe(0);
    expect(scoreCorners(board, [DESERT_CORNER], VARIETY)).toBe(0);
    expect(scoreCorners(board, [LONE_WHEAT_CORNER], VARIETY)).toBeCloseTo(
      spot(LONE_WHEAT_CORNER) + VARIETY,
    );
    expect(scoreCorners(board, [LONE_WHEAT_CORNER, WHEAT_AND_ORE_CORNER], VARIETY)).toBeCloseTo(
      spot(LONE_WHEAT_CORNER) + spot(WHEAT_AND_ORE_CORNER) + 2 * VARIETY,
    );
  });
});

describe('chooseHarvestOpening', () => {
  it('sets a settlement where wheat and ore weigh more than the same pips of wood', () => {
    const taken = withBuilding(inSetup(makeMainPhase(0)), 1, RICHEST_CORNER);
    expect(chooseHarvestOpening(viewOf(taken, 0), NO_NOISE)).toEqual(place(WHEAT_CORNER));
    const both = { ...viewOf(taken, 0), legalActions: [place(WOOD_CORNER), place(WHEAT_CORNER)] };
    expect(chooseHarvestOpening(both, NO_NOISE)).toEqual(place(WHEAT_CORNER));
  });

  it('leaves the setup road to the greedy value', () => {
    const view = viewOf(awaitingRoad(makeMainPhase(0), VARIED_CORNER), 0);
    expect(chooseHarvestOpening(view, NO_NOISE)).toBeNull();
  });

  it('breaks a tie with the draw', () => {
    const view = viewOf(inSetup(makeMainPhase(0)), 0);
    const tied = { ...view, legalActions: [place(WHEAT_CORNER), place(WHEAT_CORNER)] };
    expect(chooseHarvestOpening(tied, drawFrom([0, 0.9]))).toBe(tied.legalActions[1]);
  });
});

describe('choosePlannedOpening', () => {
  it('sets its second settlement on the resources its first one lacks', () => {
    const table = withBuilding(
      withBuilding(inSetup(makeMainPhase(0)), 1, RICHEST_CORNER),
      0,
      VARIED_CORNER,
    );
    expect(choosePlannedOpening(viewOf(table, 0), NO_NOISE)).toEqual(place(WOOD_BRICK_CORNER));
    expect(chooseHarvestOpening(viewOf(table, 0), NO_NOISE)).toEqual(place(WHEAT_CORNER));
  });

  it('counts only its own buildings', () => {
    const table = withBuilding(
      withBuilding(inSetup(makeMainPhase(0)), 1, RICHEST_CORNER),
      2,
      WOOD_BRICK_CORNER,
    );
    expect(choosePlannedOpening(viewOf(table, 0), NO_NOISE)).toEqual(place(VARIED_CORNER));
  });

  it('sends a setup ship as it lays a road', () => {
    const view = viewOf(awaitingRoad(makeMainPhase(0), WOOD_BRICK_CORNER), 0);
    const ships = view.legalActions.flatMap((action): Action[] =>
      action.type === 'place-road' ? [{ type: 'place-ship', edge: action.edge }] : [],
    );
    const edge = getEdgeBetween(makeMainPhase(0), WOOD_BRICK_CORNER, 14);
    expect(choosePlannedOpening({ ...view, legalActions: ships }, NO_NOISE)).toEqual({
      type: 'place-ship',
      edge,
    });
  });

  it('points its setup road at the richest free corner within three roads, not at the nearest', () => {
    const table = awaitingRoad(makeMainPhase(0), WOOD_BRICK_CORNER);
    const view = viewOf(table, 0);
    const [toward, along] = [14, 1].map((next) => getEdgeBetween(table, WOOD_BRICK_CORNER, next));
    expect(choosePlannedOpening(view, NO_NOISE)).toEqual({ type: 'place-road', edge: toward });
    expect(chooseGreedyMove(view, 'merchant', NO_NOISE)).toEqual({
      type: 'place-road',
      edge: along,
    });
  });
});

describe('scoreRoadAhead', () => {
  it('looks only past the far end of the road', () => {
    const table = awaitingRoad(makeMainPhase(0), VARIED_CORNER);
    const gain =
      scoreCorners(table.board, [VARIED_CORNER, 37], PLANNED_VARIETY_VALUE) -
      scoreCorners(table.board, [VARIED_CORNER], PLANNED_VARIETY_VALUE);
    const edge = getEdgeBetween(table, VARIED_CORNER, 46);
    expect(scoreRoadAhead(viewOf(table, 0), edge)).toBeCloseTo(gain / 2.5);
  });

  it('discounts the gain of a corner by the roads still missing', () => {
    const table = awaitingRoad(makeMainPhase(0), WHEAT_CORNER);
    const view = viewOf(table, 0);
    const gain = (corner: number) =>
      scoreCorners(table.board, [WHEAT_CORNER, corner], PLANNED_VARIETY_VALUE) -
      scoreCorners(table.board, [WHEAT_CORNER], PLANNED_VARIETY_VALUE);
    const edge = getEdgeBetween(table, WHEAT_CORNER, 44);
    expect(scoreRoadAhead(view, edge)).toBeCloseTo(gain(VARIED_CORNER) / 1.5);
    const taken = viewOf(withBuilding(table, 1, 46), 0);
    expect(scoreRoadAhead(taken, edge)).toBeCloseTo(
      Math.max(gain(50) / 1.5, gain(53) / 2.5, gain(34) / 2.5),
    );
  });

  it('is worth nothing toward corners no one can settle', () => {
    const table = awaitingRoad(makeMainPhase(0), DESERT_CORNER);
    const closed = [16, 25, 39].reduce((placed, corner) => withBuilding(placed, 1, corner), table);
    expect(scoreRoadAhead(viewOf(closed, 0), getEdgeBetween(table, DESERT_CORNER, 28))).toBe(0);
  });
});
