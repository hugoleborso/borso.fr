import type { Board, Vertex } from '@domain/board/board.types';
import { generateBoard } from '@domain/board/board-generation.core';
import { describe, expect, it } from 'vitest';
import {
  averagePoints,
  HEX_RADIUS,
  isSamePoint,
  listGroundHexCorners,
  listCornerTriples,
  listHexCorners,
  measureDistance,
  normalise,
  placeVertices,
  type Point,
  projectCorner,
  projectTileCentre,
  resolveVertexTriples,
} from './board-geometry.core';
import { projectGround, SEEN_DEPTH, unprojectGround } from './board-tilt.utils';

const PRECISION = 9;

const BOARDS = [
  { name: 'base', seatCount: 4, expansions: [] },
  { name: 'large', seatCount: 6, expansions: [] },
  { name: 'base with sea', seatCount: 4, expansions: ['sea'] },
  { name: 'large with sea', seatCount: 6, expansions: ['sea'] },
] as const;

function makeBoard(seatCount: 4 | 6, expansions: readonly 'sea'[]): Board {
  return generateBoard({ seatCount, expansions, mapLayout: 'generated', mapSeed: 'geometry' });
}

function makeVertex(id: number, tiles: number[], neighbours: number[]): Vertex {
  return { id, tiles, edges: [], neighbours };
}

function measureOnTheGround(start: Point, end: Point): number {
  return measureDistance(unprojectGround(start), unprojectGround(end));
}

const LONE_TILE = {
  id: 0,
  coordinate: { column: 0, row: 0 },
  face: { kind: 'revealed', terrain: 'wood', numberToken: 8 },
} as const;

// @FollowsBlueprint test-pure-unit
describe('listHexCorners', () => {
  it('sees the corners of the ground from the camera, around a centre already seen', () => {
    const ground = listGroundHexCorners({ x: 0, y: 0 }, HEX_RADIUS);
    for (const [index, corner] of listHexCorners({ x: 2, y: 3 }, HEX_RADIUS).entries()) {
      const { x, y } = projectGround(ground[index] ?? { x: 0, y: 0 });
      expect(corner.x).toBeCloseTo(2 + x, PRECISION);
      expect(corner.y).toBeCloseTo(3 + y, PRECISION);
    }
  });
});

describe('projectTileCentre', () => {
  it('shortens the way from one row of tiles to the next, and leaves a row as wide', () => {
    const start = projectTileCentre({ column: 0, row: 0 });
    const next = projectTileCentre({ column: 1, row: 0 });
    const below = projectTileCentre({ column: 0, row: 1 });
    expect(measureDistance(start, next)).toBeCloseTo(1, PRECISION);
    expect(below.y - start.y).toBeCloseTo(HEX_RADIUS * 1.5 * SEEN_DEPTH, PRECISION);
  });
});

describe('listGroundHexCorners', () => {
  it('starts at the top corner and turns clockwise, as a pointy-top hex', () => {
    const [top, upperRight, , bottom] = listGroundHexCorners({ x: 0, y: 0 }, 1);
    expect(top?.x).toBeCloseTo(0, PRECISION);
    expect(top?.y).toBeCloseTo(-1, PRECISION);
    expect(upperRight?.x).toBeCloseTo(Math.sqrt(3) / 2, PRECISION);
    expect(upperRight?.y).toBeCloseTo(-0.5, PRECISION);
    expect(bottom?.y).toBeCloseTo(1, PRECISION);
  });

  it('puts every corner at the radius from the centre', () => {
    for (const corner of listGroundHexCorners({ x: 2, y: 3 }, HEX_RADIUS)) {
      expect(measureDistance({ x: 2, y: 3 }, corner)).toBeCloseTo(HEX_RADIUS, PRECISION);
    }
  });
});

describe('averagePoints and measureDistance', () => {
  it('finds the middle of a set of points', () => {
    expect(
      averagePoints([
        { x: 0, y: 0 },
        { x: 2, y: 4 },
      ]),
    ).toEqual({ x: 1, y: 2 });
  });

  it('measures a straight line', () => {
    expect(measureDistance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });
});

describe('listCornerTriples and projectCorner', () => {
  it('lists the six corners of a hex, each at the hex radius from its centre', () => {
    const triples = listCornerTriples({ column: 0, row: 0 });
    expect(triples).toHaveLength(6);
    for (const triple of triples) {
      expect(measureOnTheGround({ x: 0, y: 0 }, projectCorner(triple))).toBeCloseTo(
        HEX_RADIUS,
        PRECISION,
      );
    }
  });
});

describe('placeVertices', () => {
  it.each(BOARDS)(
    'puts the two ends of every edge one hex side apart on the $name board',
    ({ seatCount, expansions }) => {
      const board = makeBoard(seatCount, expansions);
      const positions = placeVertices(board);
      expect(positions.size).toBe(board.vertices.length);
      for (const edge of board.edges) {
        const [start, end] = edge.vertices.map((vertex) => positions.get(vertex));
        expect(start).toBeDefined();
        expect(end).toBeDefined();
        expect(measureOnTheGround(start ?? { x: 0, y: 0 }, end ?? { x: 0, y: 0 })).toBeCloseTo(
          HEX_RADIUS,
          PRECISION,
        );
      }
    },
  );

  it.each(BOARDS)(
    'gives every vertex of the $name board its own spot',
    ({ seatCount, expansions }) => {
      const positions = [...placeVertices(makeBoard(seatCount, expansions)).values()];
      const spots = new Set(positions.map(({ x, y }) => `${x.toFixed(6)},${y.toFixed(6)}`));
      expect(spots.size).toBe(positions.length);
    },
  );

  it.each(BOARDS)(
    'puts every vertex on a corner of each tile it touches on the $name board',
    ({ seatCount, expansions }) => {
      const board = makeBoard(seatCount, expansions);
      const positions = placeVertices(board);
      for (const vertex of board.vertices) {
        for (const tile of vertex.tiles) {
          const coordinate = board.tiles[tile]?.coordinate ?? { column: 0, row: 0 };
          const centre = projectCorner([coordinate]);
          expect(measureOnTheGround(centre, positions.get(vertex.id) ?? centre)).toBeCloseTo(
            HEX_RADIUS,
            PRECISION,
          );
        }
      }
    },
  );

  it('settles a lone hex whose six corners touch no other tile', () => {
    const board = {
      tiles: [LONE_TILE],
      vertices: [0, 1, 2, 3, 4, 5].map((id) => makeVertex(id, [0], [(id + 5) % 6, (id + 1) % 6])),
    };
    const positions = [...placeVertices(board).values()];
    expect(positions).toHaveLength(6);
    expect(new Set(positions.map(({ x, y }) => `${x.toFixed(6)},${y.toFixed(6)}`)).size).toBe(6);
  });

  it('leaves out a vertex that touches no tile, since it has no corner to stand on', () => {
    expect(
      resolveVertexTriples({ tiles: [LONE_TILE], vertices: [makeVertex(0, [], [])] }).size,
    ).toBe(0);
  });

  it('refuses a vertex that names a neighbour the board does not hold', () => {
    const board = {
      tiles: [LONE_TILE],
      vertices: [makeVertex(0, [0], [7])],
    };
    expect(() => resolveVertexTriples(board)).toThrow(new RangeError('No vertex 7 on this board'));
  });
});

describe('normalise and isSamePoint', () => {
  it('scales a vector to one unit and compares points within a tolerance', () => {
    const unit = normalise({ x: 3, y: 4 });
    expect([unit.x, unit.y]).toEqual([0.6, 0.8]);
    expect(isSamePoint({ x: 1, y: 1 }, { x: 1 + 1e-9, y: 1 })).toBe(true);
    expect(isSamePoint({ x: 1, y: 1 }, { x: 1.1, y: 1 })).toBe(false);
    expect(isSamePoint({ x: 0, y: 0 }, { x: 1e-6, y: 0 })).toBe(false);
    expect(isSamePoint({ x: 0, y: 0 }, { x: 0, y: 1e-6 })).toBe(false);
  });
});
