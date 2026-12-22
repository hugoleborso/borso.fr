import { describe, expect, it } from 'vitest';
import type { Board, Edge, Tile, TileFace, Vertex } from './board.types';
import {
  isCoastalEdge,
  isCoastalVertex,
  isLandTile,
  isSeaTile,
  readNumberToken,
  readTerrain,
} from './coast.core';

const LAND = 0;
const OTHER_LAND = 1;
const SEA = 2;
const OTHER_SEA = 3;
const HIDDEN = 4;
const OTHER_HIDDEN = 5;

function tileOf(id: number, face: TileFace): Tile {
  return { id, coordinate: { column: id, row: 0 }, face };
}

const TILES: readonly Tile[] = [
  tileOf(LAND, { kind: 'revealed', terrain: 'brick', numberToken: 4 }),
  tileOf(OTHER_LAND, { kind: 'revealed', terrain: 'desert', numberToken: null }),
  tileOf(SEA, { kind: 'revealed', terrain: 'sea', numberToken: null }),
  tileOf(OTHER_SEA, { kind: 'revealed', terrain: 'sea', numberToken: null }),
  tileOf(HIDDEN, { kind: 'hidden' }),
  tileOf(OTHER_HIDDEN, { kind: 'hidden' }),
];

function boardWithVertex(tiles: readonly number[]): Pick<Board, 'tiles' | 'vertices'> {
  const vertex: Vertex = { id: 0, tiles, edges: [], neighbours: [] };
  return { tiles: TILES, vertices: [vertex] };
}

function boardWithEdge(tiles: readonly number[]): Pick<Board, 'tiles' | 'edges'> {
  const edge: Edge = { id: 0, vertices: [0, 1], tiles };
  return { tiles: TILES, edges: [edge] };
}

// @FollowsBlueprint test-pure-unit
describe('isLandTile and isSeaTile', () => {
  it('tell a revealed land tile from the sea, and call a hidden tile neither', () => {
    expect(TILES.map(isLandTile)).toStrictEqual([true, true, false, false, false, false]);
    expect(TILES.map(isSeaTile)).toStrictEqual([false, false, true, true, false, false]);
  });
});

describe('readTerrain', () => {
  it('reads the terrain of a revealed face and nothing of a hidden one', () => {
    expect(readTerrain({ kind: 'revealed', terrain: 'ore', numberToken: 3 })).toBe('ore');
    expect(readTerrain({ kind: 'hidden' })).toBeNull();
  });
});

describe('readNumberToken', () => {
  it('reads the token of a revealed face and nothing of a hidden one', () => {
    expect(readNumberToken({ kind: 'revealed', terrain: 'ore', numberToken: 3 })).toBe(3);
    expect(readNumberToken({ kind: 'revealed', terrain: 'desert', numberToken: null })).toBeNull();
    expect(readNumberToken({ kind: 'hidden' })).toBeNull();
  });
});

describe('isCoastalVertex', () => {
  it('calls a corner between land and sea coastal', () => {
    expect(isCoastalVertex(boardWithVertex([LAND, OTHER_LAND, SEA]), 0)).toBe(true);
    expect(isCoastalVertex(boardWithVertex([LAND, SEA, OTHER_SEA]), 0)).toBe(true);
  });

  it('calls a land corner at the edge of the board coastal', () => {
    expect(isCoastalVertex(boardWithVertex([LAND, OTHER_LAND]), 0)).toBe(true);
  });

  it('calls neither an inland corner nor an open-sea corner coastal', () => {
    expect(isCoastalVertex(boardWithVertex([LAND, OTHER_LAND, OTHER_LAND]), 0)).toBe(false);
    expect(isCoastalVertex(boardWithVertex([SEA, OTHER_SEA]), 0)).toBe(false);
  });

  it('does not call a corner coastal while the tiles beside it are hidden', () => {
    expect(isCoastalVertex(boardWithVertex([LAND, HIDDEN, OTHER_HIDDEN]), 0)).toBe(false);
  });
});

describe('isCoastalEdge', () => {
  it('calls a side between land and sea, or at the edge of the board, coastal', () => {
    expect(isCoastalEdge(boardWithEdge([LAND, SEA]), 0)).toBe(true);
    expect(isCoastalEdge(boardWithEdge([LAND]), 0)).toBe(true);
  });

  it('calls an inland side, a sea side and a side beside a hidden tile not coastal', () => {
    expect(isCoastalEdge(boardWithEdge([LAND, OTHER_LAND]), 0)).toBe(false);
    expect(isCoastalEdge(boardWithEdge([SEA, OTHER_SEA]), 0)).toBe(false);
    expect(isCoastalEdge(boardWithEdge([LAND, HIDDEN]), 0)).toBe(false);
  });
});
