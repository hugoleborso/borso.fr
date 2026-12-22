import { describe, expect, it } from 'vitest';
import type { Expansion, SeatCount } from '../game-settings.types';
import { type Board, TERRAINS, type Tile } from './board.types';
import { requireTile } from './board-graph.core';
import { type BoardRequest, generateBoard, STANDARD_MAP_SEED } from './board-generation.core';
import { isCoastalVertex, isLandTile, isSeaTile } from './coast.core';
import { scoreHarvest } from './harvest-score.core';
import { areNeighbours } from './hex-grid.core';
import { expandCounts, MAP_RECIPES, selectMapSize } from './map-recipe.core';
import { isRedNumberToken, NUMBER_TOKENS } from './number-token-deal.core';

const SEAT_COUNTS: readonly SeatCount[] = [2, 3, 4, 5, 6];
const EXPANSION_SETS: readonly (readonly Expansion[])[] = [[], ['sea', 'cities']];
const SAMPLE_MAPS: readonly Pick<BoardRequest, 'mapLayout' | 'mapSeed'>[] = [
  { mapLayout: 'standard', mapSeed: 'island-night' },
  { mapLayout: 'generated', mapSeed: 'friday' },
  { mapLayout: 'generated', mapSeed: '42' },
];

function requestFor(overrides: Partial<BoardRequest> = {}): BoardRequest {
  return {
    seatCount: 4,
    expansions: [],
    mapLayout: 'generated',
    mapSeed: 'island-night',
    ...overrides,
  };
}

function generateSampleBoards(): { request: BoardRequest; board: Board }[] {
  return SEAT_COUNTS.flatMap((seatCount) =>
    EXPANSION_SETS.flatMap((expansions) =>
      SAMPLE_MAPS.map((sample) => {
        const request = { seatCount, expansions, ...sample };
        return { request, board: generateBoard(request) };
      }),
    ),
  );
}

function describeFace(tile: Tile): string {
  return tile.face.kind === 'hidden' ? 'hidden' : `${tile.face.terrain} ${tile.face.numberToken}`;
}

function listTerrains(board: Board): string[] {
  return board.tiles.flatMap((tile) => (tile.face.kind === 'revealed' ? [tile.face.terrain] : []));
}

function listNumberTokens(board: Board): number[] {
  return board.tiles
    .flatMap((tile) =>
      tile.face.kind === 'revealed' && tile.face.numberToken !== null
        ? [tile.face.numberToken]
        : [],
    )
    .toSorted((left, right) => left - right);
}

// @FollowsBlueprint test-pure-unit
describe('generateBoard on the standard four-seat map', () => {
  const board = generateBoard(requestFor({ mapLayout: 'standard' }));

  it('lays the same island in every game, row by row', () => {
    expect(board.tiles.filter(isLandTile).map(describeFace)).toStrictEqual([
      'brick 8',
      'wood 10',
      'wool 8',
      'ore 4',
      'wood 9',
      'brick 11',
      'wood 3',
      'desert null',
      'brick 9',
      'wool 2',
      'wool 12',
      'wood 3',
      'wheat 6',
      'wheat 5',
      'wheat 6',
      'ore 5',
      'ore 11',
      'wheat 10',
      'wool 4',
    ]);
  });

  it('opens the same nine ports round the coast', () => {
    expect(board.ports).toStrictEqual([
      { tile: 9, vertices: [28, 16], trade: { kind: 'resource', resource: 'brick' } },
      { tile: 4, vertices: [3, 4], trade: { kind: 'resource', resource: 'wood' } },
      { tile: 1, vertices: [0, 9], trade: { kind: 'generic' } },
      { tile: 8, vertices: [10, 11], trade: { kind: 'resource', resource: 'wool' } },
      { tile: 14, vertices: [23, 35], trade: { kind: 'resource', resource: 'ore' } },
      { tile: 27, vertices: [37, 45], trade: { kind: 'generic' } },
      { tile: 35, vertices: [53, 50], trade: { kind: 'resource', resource: 'wheat' } },
      { tile: 34, vertices: [47, 48], trade: { kind: 'generic' } },
      { tile: 28, vertices: [39, 40], trade: { kind: 'generic' } },
    ]);
  });

  it('scores 13 on its richest corner, where a brick 9 meets a wheat 6 and a wheat 5', () => {
    expect(
      board.vertices[30]?.tiles.map((tile) => describeFace(requireTile(board, tile))),
    ).toStrictEqual(['brick 9', 'wheat 6', 'wheat 5']);
    expect(scoreHarvest(board, 30)).toBe(13);
  });

  it('ignores the game seed, so every standard game shares it', () => {
    expect(generateBoard(requestFor({ mapLayout: 'standard', mapSeed: 'another' }))).toStrictEqual(
      board,
    );
    expect(
      generateBoard(requestFor({ mapLayout: 'generated', mapSeed: STANDARD_MAP_SEED })),
    ).toStrictEqual(board);
  });
});

describe('generateBoard counts', () => {
  it.each([
    [4, [], 37, 54, 72, 9],
    [6, [], 52, 80, 109, 11],
    [4, ['sea'], 61, 150, 210, 9],
    [6, ['sea'], 80, 192, 271, 11],
  ] as const)(
    'gives %i seats with expansions [%s] %i tiles, %i vertices, %i edges and %i ports',
    (seatCount, expansions, tiles, vertices, edges, ports) => {
      const board = generateBoard(requestFor({ seatCount, expansions }));
      expect(board.tiles).toHaveLength(tiles);
      expect(board.vertices).toHaveLength(vertices);
      expect(board.edges).toHaveLength(edges);
      expect(board.ports).toHaveLength(ports);
    },
  );

  it('keeps the land of the recipe and frames it with sea in a classic game', () => {
    const board = generateBoard(requestFor({ seatCount: 5 }));
    const recipe = MAP_RECIPES.large;
    expect(
      listTerrains(board)
        .filter((terrain) => terrain !== 'sea')
        .toSorted(),
    ).toStrictEqual(expandCounts(recipe.terrains, TERRAINS).toSorted());
    expect(listTerrains(board).filter((terrain) => terrain === 'sea')).toHaveLength(22);
  });

  it('scatters islands, hidden tiles and open sea beyond the frame with the sea expansion', () => {
    const board = generateBoard(requestFor({ expansions: ['sea'] }));
    const recipe = MAP_RECIPES.base;
    expect(board.tiles.filter((tile) => tile.face.kind === 'hidden')).toHaveLength(6);
    expect(listTerrains(board).filter((terrain) => terrain === 'gold')).toHaveLength(2);
    expect(listTerrains(board).filter((terrain) => terrain === 'sea')).toHaveLength(
      18 + 24 - 7 - 6,
    );
    expect(listNumberTokens(board)).toStrictEqual(
      [
        ...expandCounts(recipe.numberTokens, NUMBER_TOKENS),
        ...expandCounts(recipe.outerIslands.numberTokens, NUMBER_TOKENS),
      ].toSorted((left, right) => left - right),
    );
  });
});

describe('generateBoard seeds', () => {
  it('gives the same board for the same seed', () => {
    expect(generateBoard(requestFor())).toStrictEqual(generateBoard(requestFor()));
  });

  it('gives different boards for different seeds', () => {
    const first = generateBoard(requestFor({ mapSeed: 'friday' }));
    const second = generateBoard(requestFor({ mapSeed: 'saturday' }));
    expect(first.tiles.map(describeFace)).not.toStrictEqual(second.tiles.map(describeFace));
  });
});

describe('generateBoard properties, on every table size, expansion set, layout and sample seed', () => {
  it('numbers tiles, vertices and edges by their position in the board', () => {
    for (const { board } of generateSampleBoards()) {
      expect(board.tiles.map((tile) => tile.id)).toStrictEqual(
        board.tiles.map((_, index) => index),
      );
      expect(board.vertices.map((vertex) => vertex.id)).toStrictEqual(
        board.vertices.map((_, index) => index),
      );
      expect(board.edges.map((edge) => edge.id)).toStrictEqual(
        board.edges.map((_, index) => index),
      );
    }
  });

  it('gives every vertex two or three edges, and every edge two distinct ends that list it back', () => {
    for (const { board } of generateSampleBoards()) {
      for (const vertex of board.vertices) {
        expect([2, 3]).toContain(vertex.edges.length);
        expect(vertex.neighbours).toHaveLength(vertex.edges.length);
      }
      for (const edge of board.edges) {
        const [first, second] = edge.vertices;
        expect(first).not.toBe(second);
        expect(board.vertices[first]?.edges).toContain(edge.id);
        expect(board.vertices[second]?.neighbours).toContain(first);
      }
    }
  });

  it('keeps the plane whole, with vertices minus edges plus tiles of the drawn area equal to one', () => {
    for (const { request, board } of generateSampleBoards()) {
      const drawn = request.expansions.includes('sea')
        ? board.tiles
        : board.tiles.filter(isLandTile);
      expect(board.vertices.length - board.edges.length + drawn.length).toBe(1);
    }
  });

  it('draws no vertex or edge in open sea in a classic game', () => {
    const classicBoards = generateSampleBoards().filter(
      ({ request }) => !request.expansions.includes('sea'),
    );
    expect(classicBoards).toHaveLength(15);
    for (const { board } of classicBoards) {
      for (const vertex of board.vertices) {
        expect(vertex.tiles.some((tile) => isLandTile(requireTile(board, tile)))).toBe(true);
      }
      for (const edge of board.edges) {
        expect(edge.tiles.some((tile) => isLandTile(requireTile(board, tile)))).toBe(true);
      }
    }
  });

  it('never sets a 6 beside an 8, nor two of either side by side', () => {
    for (const { board } of generateSampleBoards()) {
      const redTiles = board.tiles.filter(
        (tile) =>
          tile.face.kind === 'revealed' &&
          tile.face.numberToken !== null &&
          isRedNumberToken(tile.face.numberToken),
      );
      for (const tile of redTiles) {
        expect(redTiles.some((other) => areNeighbours(tile.coordinate, other.coordinate))).toBe(
          false,
        );
      }
    }
  });

  it('gives a token to every producing tile and none to a desert or the sea', () => {
    for (const { board } of generateSampleBoards()) {
      for (const tile of board.tiles) {
        if (tile.face.kind === 'hidden') continue;
        const isProducing = !['desert', 'sea'].includes(tile.face.terrain);
        expect(tile.face.numberToken !== null).toBe(isProducing);
      }
    }
  });

  it('opens each port on a sea tile, serving two coastal vertices beside it, and no vertex twice', () => {
    for (const { request, board } of generateSampleBoards()) {
      expect(board.ports).toHaveLength(
        MAP_RECIPES[selectMapSize(request.seatCount)].portTrades.length,
      );
      for (const port of board.ports) {
        expect(isSeaTile(requireTile(board, port.tile))).toBe(true);
        for (const vertex of port.vertices) {
          expect(isCoastalVertex(board, vertex)).toBe(true);
          expect(board.vertices[vertex]?.tiles).toContain(port.tile);
        }
      }
      const served = board.ports.flatMap((port) => port.vertices);
      expect(new Set(served).size).toBe(served.length);
    }
  });
});
