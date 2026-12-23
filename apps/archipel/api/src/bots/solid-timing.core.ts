import type { Action } from '@domain/action.types';
import { RESOURCES, type Resource } from '@domain/board/board.types';
import { requireTile, requireVertex } from '@domain/board/board-graph.core';
import { readNumberToken, readTerrain } from '@domain/board/coast.core';
import { LONGEST_ROAD_MINIMUM } from '@domain/rules/award.core';
import { ROAD_BUILDING_ROADS } from '@domain/rules/development-card.core';
import type { SeatView } from '@domain/views/seat-view.types';
import { readPosition } from './bot-position.core';
import { listLegalOfType, readOwnSeat } from './bot-view.core';
import { canTakeLargestArmy, isBlocked } from './casual-bot.core';
import { measureRoadLength } from './greedy-value.core';

export const MONOPOLY_FRESH_MINIMUM = 3;

const PRODUCING_LEVEL = { settlement: 1, city: 2 } as const;

function measureRivalRoad(view: SeatView): number {
  const position = readPosition(view);
  return Math.max(
    0,
    ...view.seats
      .filter((current) => current.seat !== position.seat)
      .map((current) => measureRoadLength({ ...position, seat: current.seat })),
  );
}

// @FollowsBlueprint core-decision
export function isRoadRaceOn(view: SeatView): boolean {
  const own = measureRoadLength(readPosition(view));
  const rival = measureRivalRoad(view);
  if (view.awards.longestRoad === readOwnSeat(view)) return rival + 1 >= own;
  return own + ROAD_BUILDING_ROADS > Math.max(rival, LONGEST_ROAD_MINIMUM - 1);
}

export function countFreshCards(view: SeatView, resource: Resource): number {
  const lastRoll = view.diceHistory.at(-1);
  if (lastRoll === undefined) return 0;
  const total = lastRoll.dice[0] + lastRoll.dice[1];
  const seat = readOwnSeat(view);
  return view.buildings
    .filter((building) => building.seat !== seat)
    .reduce(
      (count, building) =>
        count +
        requireVertex(view.board, building.vertex).tiles.filter((tileId) => {
          const face = requireTile(view.board, tileId).face;
          return (
            tileId !== view.blocker &&
            readNumberToken(face) === total &&
            readTerrain(face) === resource
          );
        }).length *
          PRODUCING_LEVEL[building.kind],
      0,
    );
}

type CardPlay = Extract<Action, { type: 'play-development-card' }>;

function chooseMonopoly(view: SeatView, plays: readonly CardPlay[]): Action | undefined {
  const best = RESOURCES.reduce((kept, resource) =>
    countFreshCards(view, resource) > countFreshCards(view, kept) ? resource : kept,
  );
  if (countFreshCards(view, best) < MONOPOLY_FRESH_MINIMUM) return undefined;
  return plays.find(
    (action) =>
      // Stryker disable next-line ConditionalExpression: equivalent mutant, since only a monopoly card names a single resource
      action.card.kind === 'monopoly' && action.card.resource === best,
  );
}

export function chooseTimedCard(view: SeatView): Action | null {
  const plays = listLegalOfType(view, 'play-development-card');
  const knight = plays.find((action) => action.card.kind === 'knight');
  if (knight !== undefined && (isBlocked(view) || canTakeLargestArmy(view, readOwnSeat(view))))
    return knight;
  const roads = plays.find((action) => action.card.kind === 'road-building');
  if (roads !== undefined && isRoadRaceOn(view)) return roads;
  return chooseMonopoly(view, plays) ?? null;
}
