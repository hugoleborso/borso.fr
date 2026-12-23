import { describe, expect, it } from 'vitest';
import type { HexCoordinate, Tile } from './board.types';
import {
  buildBoardGraph,
  requireAt,
  requireEdge,
  requireEntry,
  requireTile,
  requireVertex,
} from './board-graph.core';
import { keyOfCoordinates } from './hex-grid.core';

function buildTiles(coordinates: readonly HexCoordinate[]): Tile[] {
  return coordinates.map((coordinate, id) => ({
    id,
    coordinate,
    face: { kind: 'revealed', terrain: 'wood', numberToken: 5 },
  }));
}

// @FollowsBlueprint test-pure-unit
describe('buildBoardGraph', () => {
  it('numbers the corners and sides of one tile clockwise from its north-east corner', () => {
    const graph = buildBoardGraph(buildTiles([{ column: 0, row: 0 }]), new Set([0]));
    expect(graph.edges.map((edge) => edge.vertices)).toStrictEqual([
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 0],
    ]);
    expect(graph.vertices[0]).toStrictEqual({
      id: 0,
      tiles: [0],
      edges: [0, 5],
      neighbours: [1, 5],
    });
    expect(graph.vertices[1]).toStrictEqual({
      id: 1,
      tiles: [0],
      edges: [0, 1],
      neighbours: [0, 2],
    });
    expect(graph.edges[0]).toStrictEqual({ id: 0, vertices: [0, 1], tiles: [0] });
  });

  it('finds each side again by the two tiles it separates', () => {
    const graph = buildBoardGraph(buildTiles([{ column: 0, row: 0 }]), new Set([0]));
    const eastSide = keyOfCoordinates([
      { column: 0, row: 0 },
      { column: 1, row: 0 },
    ]);
    const westSide = keyOfCoordinates([
      { column: 0, row: 0 },
      { column: -1, row: 0 },
    ]);
    expect(graph.edgeIdBySide.get(eastSide)).toBe(0);
    expect(graph.edgeIdBySide.get(westSide)).toBe(3);
    expect(graph.edgeIdBySide.size).toBe(6);
  });

  it('shares the side and the two corners between two neighbouring tiles', () => {
    const graph = buildBoardGraph(
      buildTiles([
        { column: 0, row: 0 },
        { column: 1, row: 0 },
      ]),
      new Set([0, 1]),
    );
    expect(graph.vertices).toHaveLength(10);
    expect(graph.edges).toHaveLength(11);
    expect(graph.edges[0]).toStrictEqual({ id: 0, vertices: [0, 1], tiles: [0, 1] });
    expect(graph.vertices[0]?.tiles).toStrictEqual([0, 1]);
    expect(graph.vertices[0]?.edges).toHaveLength(3);
  });

  it('draws only the corners and sides of playable tiles, naming every tile that touches them', () => {
    const graph = buildBoardGraph(
      buildTiles([
        { column: 0, row: 0 },
        { column: 1, row: 0 },
      ]),
      new Set([1]),
    );
    expect(graph.vertices).toHaveLength(6);
    expect(graph.edges).toHaveLength(6);
    const sharedSide = graph.edges.find((edge) => edge.tiles.length === 2);
    expect(sharedSide?.tiles).toStrictEqual([0, 1]);
  });

  it('lists the tiles of a corner in ascending identifier order', () => {
    const graph = buildBoardGraph(
      buildTiles([
        { column: 1, row: 0 },
        { column: 1, row: -1 },
        { column: 0, row: 0 },
      ]),
      new Set([2]),
    );
    expect(graph.vertices[0]?.tiles).toStrictEqual([0, 1, 2]);
    expect(graph.edges[0]?.tiles).toStrictEqual([0, 2]);
  });
});

describe('requireAt', () => {
  it('returns the entry at an index the list holds', () => {
    expect(requireAt(['a', 'b'], 1)).toBe('b');
  });

  it('refuses an index past the end', () => {
    expect(() => requireAt(['a'], 1)).toThrow('No board entry at index 1');
  });
});

describe('requireEntry', () => {
  it('returns the value of a key the map holds', () => {
    expect(requireEntry(new Map([['a', 3]]), 'a')).toBe(3);
  });

  it('refuses a key the map lacks', () => {
    expect(() => requireEntry(new Map([['a', 3]]), 'b')).toThrow('No board entry for key b');
  });
});

describe('requireTile, requireVertex and requireEdge', () => {
  it('read a piece of the board by its identifier', () => {
    const tiles = buildTiles([{ column: 0, row: 0 }]);
    const graph = buildBoardGraph(tiles, new Set([0]));
    const board = { tiles, vertices: graph.vertices, edges: graph.edges, ports: [] };
    expect(requireTile(board, 0)).toBe(tiles[0]);
    expect(requireVertex(board, 4)).toBe(graph.vertices[4]);
    expect(requireEdge(board, 5)).toBe(graph.edges[5]);
  });
});
