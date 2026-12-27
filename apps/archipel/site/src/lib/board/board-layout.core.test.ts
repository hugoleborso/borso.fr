import type { Board } from '@domain/board/board.types';
import { generateBoard } from '@domain/board/board-generation.core';
import { describe, expect, it } from 'vitest';
import { HEX_RADIUS, measureDistance, normalise } from './board-geometry.core';
import { measureNearestBerth, traceSign } from './board-port.utils';
import { MARK } from './board-proportions.utils';
import { SEEN_DEPTH, unprojectGround } from './board-tilt.utils';
import { measureFigureReach } from './figure-atlas.core';
import { type Bounds, isPaintedTile, layOutBoard, readTileLook } from './board-layout.core';

const PRECISION = 9;
const ROUNDING = 1e-9;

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

  it('lays every edge one corner spacing long on the ground', () => {
    for (const seatCount of [4, 6] as const) {
      const board = makeBoard(seatCount, []);
      const layout = layOutBoard(board, false);
      for (const edge of layout.edges.values()) {
        expect(measureDistance(unprojectGround(edge.start), unprojectGround(edge.end))).toBeCloseTo(
          HEX_RADIUS,
          PRECISION,
        );
        expect(edge.middle.x).toBeCloseTo((edge.start.x + edge.end.x) / 2, PRECISION);
        expect(edge.middle.y).toBeCloseTo((edge.start.y + edge.end.y) / 2, PRECISION);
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
      const right = Math.max(...across) + 0.5 + reach.right;
      const near = Math.max(...down) + HEX_RADIUS * SEEN_DEPTH + reach.bottom;
      const far = Math.min(...down) - HEX_RADIUS * SEEN_DEPTH + reach.top;
      expect(bounds.left).toBeCloseTo(Math.min(...across) - 0.5 + reach.left, PRECISION);
      expect(bounds.left + bounds.width).toBeCloseTo(right, PRECISION);
      expect(bounds.top).toBeLessThanOrEqual(far + ROUNDING);
      expect(bounds.top + bounds.height).toBeGreaterThanOrEqual(near - ROUNDING);
      const portless = layOutBoard({ ...makeBoard(4, expansions), ports: [] }, drawsSea).bounds;
      expect(portless.top).toBeCloseTo(far, PRECISION);
      expect(portless.top + portless.height).toBeCloseTo(near, PRECISION);
    }
  });

  it.each([
    ['base', 4, []],
    ['large', 6, []],
    ['sea', 4, ['sea']],
    ['sea', 6, ['sea']],
  ] as const)(
    'names a %s board of %i seats, and makes room above and below for its furthest signs',
    (size, seatCount, expansions) => {
      const isSeaDrawn = expansions.length > 0;
      const layout = layOutBoard(makeBoard(seatCount, expansions), isSeaDrawn);
      expect(layout.size).toBe(size);
      const scale = MARK.port.scale[size];
      const signs = layout.ports.map(({ corners, outward }) => {
        const down = outward.y * SEEN_DEPTH * measureNearestBerth(scale);
        return traceSign({ sign: { x: 0, y: (corners[0].y + corners[1].y) / 2 + down }, scale });
      });
      const highest = Math.min(...signs.map(({ top }) => top));
      const lowest = Math.max(...signs.map(({ bottom }) => bottom));
      expect(layout.bounds.top).toBeLessThanOrEqual(highest);
      expect(layout.bounds.top + layout.bounds.height).toBeGreaterThanOrEqual(lowest - ROUNDING);
    },
  );

  it('ends the base board at its lowest sign', () => {
    const { bounds, ports } = layOutBoard(makeBoard(4, []), false);
    const lowest = Math.max(
      ...ports.map(({ corners, outward }) => {
        const down = outward.y * SEEN_DEPTH * measureNearestBerth(1);
        const sign = { x: 0, y: (corners[0].y + corners[1].y) / 2 + down };
        return traceSign({ sign, scale: 1 }).bottom;
      }),
    );
    expect(bounds.top + bounds.height).toBeCloseTo(lowest, PRECISION);
  });

  it('draws a shore around the land that is found, and none that tells what mist hides', () => {
    const board = makeBoard(4, ['sea']);
    const layout = layOutBoard(board, true);
    const hidden = layout.tiles.filter((tile) => tile.look === 'hidden');
    expect(hidden.length).toBeGreaterThan(0);
    for (const { centre } of hidden) {
      expect(layout.shoreCentres).not.toContainEqual(centre);
      expect(layout.landCentres).toContainEqual(centre);
    }
    expect(layout.shoreCentres).toEqual(
      layout.tiles.filter(isPaintedTile).map((tile) => tile.centre),
    );
  });

  it('points each port out to its sea tile and keeps every tile that may be land for the ports', () => {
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
      const expected = normalise(unprojectGround({ x: sea.x - coast.x, y: sea.y - coast.y }));
      expect(port.outward.x).toBeCloseTo(expected.x, PRECISION);
      expect(port.outward.y).toBeCloseTo(expected.y, PRECISION);
    }
  });

  it('turns an edge into degrees from its first corner to its second', () => {
    const layout = layOutBoard(makeBoard(4, []), false);
    for (const edge of layout.edges.values()) {
      const radians = (edge.degrees * Math.PI) / 180;
      expect(edge.start.x + Math.cos(radians) * measureDistance(edge.start, edge.end)).toBeCloseTo(
        edge.end.x,
        PRECISION,
      );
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

describe('isPaintedTile', () => {
  it('has a picture for a terrain, and none for the sea or a hidden tile', () => {
    const { tiles } = layOutBoard(makeBoard(4, ['sea']), true);
    const looks = (isPainted: boolean) =>
      new Set(tiles.filter((tile) => isPaintedTile(tile) === isPainted).map(({ look }) => look));
    expect(looks(false)).toEqual(new Set(['sea', 'hidden']));
    expect(looks(true)).toContain('gold');
  });
});
