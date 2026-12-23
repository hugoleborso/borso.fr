import type { RandomDraw } from '@borso/shared/random/seeded-generator';
import type { Action } from '@domain/action.types';
import { type Board, type EdgeId, RESOURCES, type VertexId } from '@domain/board/board.types';
import { requireEdge, requireTile, requireVertex } from '@domain/board/board-graph.core';
import { readTerrain } from '@domain/board/coast.core';
import type { SeatView } from '@domain/views/seat-view.types';
import { readPosition } from './bot-position.core';
import { STYLE_WEIGHTS } from './bot-styles.core';
import { readOwnSeat } from './bot-view.core';
import { selectBestMove } from './casual-bot.core';
import { isFreeSpot, scoreSpot } from './greedy-value.core';

export const HARVEST_VARIETY_VALUE = 0.25;
export const PLANNED_VARIETY_VALUE = 2;
export const ROAD_LOOKAHEAD_STEPS = 2;
const FIRST_STEP_DELAY = 0.5;
const OPENING_WEIGHTS = STYLE_WEIGHTS.merchant;

function listOwnCorners(view: SeatView): VertexId[] {
  const seat = readOwnSeat(view);
  return view.buildings
    .filter((building) => building.seat === seat)
    .map((building) => building.vertex);
}

function countDistinctResources(board: Board, corners: readonly VertexId[]): number {
  const terrains = new Set(
    corners
      .flatMap((corner) => requireVertex(board, corner).tiles)
      .map((tile) => readTerrain(requireTile(board, tile).face)),
  );
  return RESOURCES.filter((resource) => terrains.has(resource)).length;
}

// @FollowsBlueprint core-decision
export function scoreCorners(
  board: Board,
  corners: readonly VertexId[],
  varietyValue: number,
): number {
  return corners.reduce(
    (total, corner) => total + scoreSpot(board, corner, OPENING_WEIGHTS),
    varietyValue * countDistinctResources(board, corners),
  );
}

type Placement = Extract<Action, { type: 'place-settlement' }>;
type Link = Extract<Action, { type: 'place-road' | 'place-ship' }>;

function isPlacement(action: Action): action is Placement {
  return action.type === 'place-settlement';
}

function isLink(action: Action): action is Link {
  return action.type === 'place-road' || action.type === 'place-ship';
}

function chooseCorner(view: SeatView, varietyValue: number, draw: RandomDraw): Action | null {
  const own = listOwnCorners(view);
  const best = selectBestMove(
    view.legalActions.filter(isPlacement),
    (placement) => scoreCorners(view.board, [...own, placement.vertex], varietyValue),
    draw,
  );
  return best?.action ?? null;
}

export function chooseHarvestOpening(view: SeatView, draw: RandomDraw): Action | null {
  return chooseCorner(view, HARVEST_VARIETY_VALUE, draw);
}

function listStepsAway(board: Board, reached: readonly VertexId[], steps: number): VertexId[][] {
  if (steps === 0) return [];
  const next = reached.flatMap((corner) => requireVertex(board, corner).neighbours);
  return [next, ...listStepsAway(board, next, steps - 1)];
}

export function scoreRoadAhead(view: SeatView, edge: EdgeId): number {
  const { board } = view;
  const own = listOwnCorners(view);
  const held = scoreCorners(board, own, PLANNED_VARIETY_VALUE);
  const position = readPosition(view);
  const outer = requireEdge(board, edge).vertices.filter((corner) => !own.includes(corner));
  const gains = listStepsAway(board, outer, ROAD_LOOKAHEAD_STEPS).flatMap((corners, index) =>
    corners
      .filter((corner) => isFreeSpot(position, corner))
      .map(
        (corner) =>
          (scoreCorners(board, [...own, corner], PLANNED_VARIETY_VALUE) - held) /
          (index + 1 + FIRST_STEP_DELAY),
      ),
  );
  return Math.max(0, ...gains);
}

export function choosePlannedOpening(view: SeatView, draw: RandomDraw): Action | null {
  const road = selectBestMove(
    view.legalActions.filter(isLink),
    (link) => scoreRoadAhead(view, link.edge),
    draw,
  );
  return road?.action ?? chooseCorner(view, PLANNED_VARIETY_VALUE, draw);
}
