import type { VertexId } from '@domain/board/board.types';
import { LONGEST_ROAD_MINIMUM } from '@domain/rules/award.core';
import { POINTS_PER_AWARD } from '@domain/rules/victory.core';
import { findIslandOfVertex } from '@domain/sea/island.core';
import { ISLAND_BONUS_POINTS } from '@domain/sea/sea-access.core';
import type { SeatView } from '@domain/views/seat-view.types';
import type { BotPosition } from './bot-position.types';
import { measureRoadLength } from './greedy-value.core';

function addPoints(position: BotPosition, points: number): BotPosition {
  return { ...position, victoryPoints: position.victoryPoints + points };
}

// @FollowsBlueprint core-decision
export function addLongestRoadPoints(view: SeatView, position: BotPosition): BotPosition {
  if (view.awards.longestRoad === position.seat) return position;
  const rivals = view.seats
    .filter((current) => current.seat !== position.seat)
    .map((current) => current.roadLength);
  const isTaken = measureRoadLength(position) > Math.max(LONGEST_ROAD_MINIMUM - 1, ...rivals);
  return isTaken ? addPoints(position, POINTS_PER_AWARD) : position;
}

export function addIslandPoints(
  view: SeatView,
  position: BotPosition,
  corner: VertexId,
): BotPosition {
  if (view.sea === null) return position;
  const island = findIslandOfVertex(view.board, corner);
  const isSettled = view.buildings.some(
    (building) =>
      building.seat === position.seat && findIslandOfVertex(view.board, building.vertex) === island,
  );
  return isSettled ? position : addPoints(position, ISLAND_BONUS_POINTS);
}
