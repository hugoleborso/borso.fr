import type { Action } from '@domain/action.types';
import { RESOURCES, type Resource, type TileId } from '@domain/board/board.types';
import { requireTile, requireVertex } from '@domain/board/board-graph.core';
import { readTerrain } from '@domain/board/coast.core';
import { countPips } from '@domain/board/harvest-score.core';
import type { BotStyle, SeatIndex } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { readLeader, scoreOption, selectHighestScore } from './bot-decision.core';
import { readOwnSeat, readPublicState } from './bot-view.core';

export const LEADER_THREAT = 2;
export const NEAR_TARGET_THREAT = 3;
export const POINTS_FROM_TARGET_NEAR = 2;
export const OWN_TILE_LOSS = 3;

const PRODUCING_LEVEL = { settlement: 1, city: 2 } as const;

function readPoints(view: SeatView, seat: SeatIndex): number {
  return readPublicState(view, seat).publicVictoryPoints;
}

// @FollowsBlueprint core-decision
export function measureThreat(view: SeatView, seat: SeatIndex): number {
  const isLeader = seat === readLeader(view);
  const isNear = readPoints(view, seat) + POINTS_FROM_TARGET_NEAR >= view.settings.pointTarget;
  return 1 + (isLeader ? LEADER_THREAT : 0) + (isNear ? NEAR_TARGET_THREAT : 0);
}

export function isFeedingTheLeader(view: SeatView, seat: SeatIndex): boolean {
  const own = readPoints(view, readOwnSeat(view));
  return seat === readLeader(view) && readPoints(view, seat) > own;
}

function readResource(view: SeatView, tile: TileId): Resource | undefined {
  const terrain = readTerrain(requireTile(view.board, tile).face);
  return RESOURCES.find((resource) => resource === terrain);
}

export function measureScarcity(view: SeatView, resource: Resource): number {
  const pipsOf = (wanted: Resource): number =>
    view.board.tiles
      .filter((tile) => readResource(view, tile.id) === wanted)
      .reduce((total, tile) => total + countPips(tile.face), 0);
  const average =
    RESOURCES.reduce((total, current) => total + pipsOf(current), 0) / RESOURCES.length;
  return average / Math.max(1, pipsOf(resource));
}

export function scoreBlockerTarget(view: SeatView, tile: TileId): number {
  const seat = readOwnSeat(view);
  const resource = readResource(view, tile);
  const scarcity = resource === undefined ? 0 : measureScarcity(view, resource);
  const pips = countPips(requireTile(view.board, tile).face);
  return view.buildings
    .filter((building) => requireVertex(view.board, building.vertex).tiles.includes(tile))
    .reduce((score, building) => {
      const blocked = PRODUCING_LEVEL[building.kind] * pips;
      if (building.seat === seat) return score - OWN_TILE_LOSS * blocked;
      return score + blocked * scarcity * measureThreat(view, building.seat);
    }, 0);
}

export function scoreStealVictim(view: SeatView, victim: SeatIndex): number {
  const handCount = readPublicState(view, victim).handCount;
  return handCount === 0 ? 0 : measureThreat(view, victim) * (1 + handCount);
}

function scoreSolidOption(view: SeatView, option: Action, style: BotStyle): number {
  switch (option.type) {
    case 'move-blocker':
      return option.blocker === 'blocker'
        ? scoreBlockerTarget(view, option.tile)
        : scoreOption(view, option, style);
    case 'steal':
      return scoreStealVictim(view, option.victim);
    default:
      return scoreOption(view, option, style);
  }
}

export function chooseSolidOption(
  view: SeatView,
  options: readonly Action[],
  style: BotStyle,
): Action | undefined {
  return selectHighestScore(options, (option) => scoreSolidOption(view, option, style));
}
