import type { Board } from '@domain/board/board.types';
import { generateBoard } from '@domain/board/board-generation.core';
import { describe, expect, it } from 'vitest';
import { HEX_RADIUS, measureDistance, normalise } from './board-geometry.core';
import { measureFigureReach } from './figure-atlas.core';
import { type Bounds, layOutBoard, readTileLook } from './board-layout.core';

const PRECISION = 9;
const CLEARANCE = 0.04;

function makeBoard(seatCount: 4 | 6, expansions: readonly 'sea'[]): Board {
  return generateBoard({ seatCount, expansions, mapLayout: 'generated', mapSeed: 'layout' });
}

function isInside(point: { x: number; y: number }, bounds: Bounds) {
  return (
    point.x >= bounds.left &&
    point.x <= bounds.left + bounds.width &&
    point.y >= bounds.top &&
    point.y <= bounds.top + bounds.height
  );
}

// @FollowsBlueprint test-pure-unit
describe('readTileLook', () => {
  it('reads the terrain of a revealed tile and hidden for a face down one', () => {
    expect(readTileLook({ kind: 'revealed', terrain: 'ore', numberToken: 5 })).toBe('ore');
    expect(readTileLook({ kind: 'hidden' })).toBe('hidden');
  });
});

describe('layOutBoard', () => {
  it('frames the land only on a classic board and every tile on a sea board', () => {
    const classic = layOutBoard(makeBoard(4, []), false);
    const land = classic.tiles.filter((tile) => tile.isLand);
    const sea = classic.tiles.filter((tile) => !tile.isLand);
    expect(land.every((tile) => isInside(tile.centre, classic.bounds))).toBe(true);
    expect(sea.some((tile) => !isInside(tile.centre, classic.bounds))).toBe(true);
    const seaBoard = layOutBoard(makeBoard(4, ['sea']), true);
    expect(seaBoard.tiles.every((tile) => isInside(tile.centre, seaBoard.bounds))).toBe(true);
    expect(seaBoard.tiles.some((tile) => tile.look === 'hidden' && tile.isLand)).toBe(true);
  });

  it('lays every edge one corner spacing long', () => {
    for (const seatCount of [4, 6] as const) {
      const board = makeBoard(seatCount, []);
      const layout = layOutBoard(board, false);
      for (const edge of layout.edges.values()) {
        expect(measureDistance(edge.start, edge.end)).toBeCloseTo(HEX_RADIUS, PRECISION);
        expect(measureDistance(edge.middle, edge.start)).toBeCloseTo(HEX_RADIUS / 2, PRECISION);
      }
    }
  });

  it('leaves round the land, or round the sea tiles, the reach of a piece on any corner', () => {
    const reach = measureFigureReach();
    for (const [expansions, drawsSea] of [
      [[], false],
      [['sea'], true],
    ] as const) {
      const { bounds, tiles } = layOutBoard(makeBoard(4, expansions), drawsSea);
      const drawn = tiles.filter((tile) => drawsSea || tile.isLand).map((tile) => tile.centre);
      const across = drawn.map(({ x }) => x);
      const down = drawn.map(({ y }) => y);
      const right = Math.max(...across) + 0.5 + reach.right + CLEARANCE;
      const bottom = Math.max(...down) + HEX_RADIUS + reach.bottom + CLEARANCE;
      expect(bounds.left).toBeCloseTo(
        Math.min(...across) - 0.5 + reach.left - CLEARANCE,
        PRECISION,
      );
      expect(bounds.top).toBeCloseTo(
        Math.min(...down) - HEX_RADIUS + reach.top - CLEARANCE,
        PRECISION,
      );
      expect(bounds.left + bounds.width).toBeCloseTo(right, PRECISION);
      expect(bounds.top + bounds.height).toBeCloseTo(bottom, PRECISION);
    }
  });

  it('points each port out to its sea tile and keeps the land centres for the tags', () => {
    const layout = layOutBoard(makeBoard(4, ['sea']), true);
    expect(layout.landCentres).toEqual(
      layout.tiles.filter((tile) => tile.isLand).map((tile) => tile.centre),
    );
    for (const port of layout.ports) {
      const sea = layout.tiles[port.tile]?.centre ?? { x: 0, y: 0 };
      const coast = {
        x: (port.corners[0].x + port.corners[1].x) / 2,
        y: (port.corners[0].y + port.corners[1].y) / 2,
      };
      expect(port.sea).toEqual(sea);
      const expected = normalise({ x: sea.x - coast.x, y: sea.y - coast.y });
      expect(port.outward.x).toBeCloseTo(expected.x, PRECISION);
      expect(port.outward.y).toBeCloseTo(expected.y, PRECISION);
    }
  });

  it('turns an edge into degrees from its first corner to its second', () => {
    const layout = layOutBoard(makeBoard(4, []), false);
    for (const edge of layout.edges.values()) {
      const radians = (edge.degrees * Math.PI) / 180;
      expect(edge.start.x + Math.cos(radians) * HEX_RADIUS).toBeCloseTo(edge.end.x, PRECISION);
    }
  });

  it('refuses a port on a corner the board does not have', () => {
    const board = makeBoard(4, []);
    const ports = board.ports.map((port) => ({ ...port, vertices: [9999, 9998] as const }));
    expect(() => layOutBoard({ ...board, ports }, false)).toThrow(
      new RangeError('Vertex 9999 has no position'),
    );
  });
});
