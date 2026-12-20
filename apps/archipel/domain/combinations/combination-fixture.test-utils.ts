import type { RandomOutcome } from '../action.types';
import type { EdgeId, Terrain, TileId, VertexId } from '../board/board.types';
import { readNumberToken, readTerrain } from '../board/coast.core';
import type { DicePair } from '../dice.types';
import type { GameSettings } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { reduceRecord } from '../reduce.core';
import { listPathEdges } from '../rules/game-fixture.test-utils';
import {
  makeRecordAt,
  makeRushGame,
  RUSH_CLOCK,
  secondsLater,
} from '../rush/rush-fixture.test-utils';
import type { RushGame } from '../rush/rush-clock.core';
import { findIslandOfVertex } from '../sea/island.core';
import {
  getSeaPath,
  listCoastalVertices,
  listVerticesOfTile,
  MAIN_ISLAND,
} from '../sea/sea-fixture.test-utils';

export const CITIES_TARGET = 13;

// @FollowsBlueprint test-fixtures-object-mother
export function makeRushWith(
  expansions: GameSettings['expansions'],
  overrides: Partial<GameSettings> = {},
): RushGame {
  const pointTarget = expansions.includes('cities') ? CITIES_TARGET : 10;
  return makeRushGame({ expansions, pointTarget, ...overrides });
}

export function withBlockerMover(state: RushGame, seat: number): RushGame {
  return { ...state, rush: { ...state.rush, nextBlockerMover: seat } };
}

export function clockRoll(
  state: GameState,
  outcome: RandomOutcome,
  occurredAt: string = secondsLater(RUSH_CLOCK),
): GameState {
  const interval = state.rush?.interval ?? 0;
  const record = makeRecordAt(
    state,
    { kind: 'clock' },
    { type: 'rush-rolled', interval },
    occurredAt,
    outcome,
  );
  const reduced = reduceRecord(state, record);
  if (reduced.kind === 'refused') throw new Error(`Refused the clock roll: ${reduced.refusal}`);
  return reduced.state;
}

export interface ProducingSpot {
  readonly tile: TileId;
  readonly total: number;
  readonly vertex: VertexId;
}

export function getProducingSpot(state: GameState, terrain: Terrain): ProducingSpot {
  const tile = state.board.tiles.find(
    (candidate) =>
      readTerrain(candidate.face) === terrain &&
      readNumberToken(candidate.face) !== null &&
      candidate.id !== state.blocker,
  );
  if (tile === undefined) throw new Error(`No producing ${terrain} tile on this map`);
  const [vertex] = listVerticesOfTile(state, tile.id);
  if (vertex === undefined) throw new Error(`Tile ${tile.id} has no vertex`);
  return { tile: tile.id, total: readNumberToken(tile.face) ?? 0, vertex };
}

const DICE_FOR_TOTAL: Readonly<Record<number, DicePair>> = {
  2: [1, 1],
  3: [2, 1],
  4: [3, 1],
  5: [4, 1],
  6: [5, 1],
  8: [6, 2],
  9: [6, 3],
  10: [6, 4],
  11: [6, 5],
  12: [6, 6],
};

export function getDiceFor(total: number): DicePair {
  const dice = DICE_FOR_TOTAL[total];
  if (dice === undefined) throw new Error(`No dice pair for a total of ${total} here`);
  return dice;
}

export interface SeaRoute {
  readonly coast: VertexId;
  readonly edges: readonly EdgeId[];
  readonly landfall: VertexId;
}

export function getSeaRoute(state: GameState): SeaRoute {
  const coast = listCoastalVertices(state, MAIN_ISLAND)[0] ?? 0;
  const path = getSeaPath(state, coast, (vertex) => {
    const island = findIslandOfVertex(state.board, vertex);
    const isDry = (state.board.vertices[vertex]?.tiles ?? []).every(
      (tile) => state.board.tiles[tile]?.face.kind === 'revealed',
    );
    return island !== null && island !== MAIN_ISLAND && isDry;
  });
  return { coast, edges: listPathEdges(state, path), landfall: path.at(-1) ?? coast };
}
