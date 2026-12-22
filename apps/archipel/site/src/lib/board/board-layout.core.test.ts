import type { Board } from '@domain/board/board.types';
import { generateBoard } from '@domain/board/board-generation.core';
import { describe, expect, it } from 'vitest';
import { HEX_RADIUS, isSamePoint, measureDistance, normalise } from './board-geometry.core';
import { boxBuilding, boxRoad, boxShip, isOverlapping } from './figure-box.utils';
import {
  type EdgeLayout,
  type PortLayout,
  boxCoin,
  encloseBoxes,
  isTagInside,
  keepInside,
  layOutBoard,
  measureBounds,
  measurePortTagWidth,
  PORT_COIN_RADIUS,
  PORT_TAG_HEIGHT,
  placePortCoin,
  placePortTag,
  readTileLook,
} from './board-layout.core';

const PRECISION = 9;

function makeBoard(seatCount: 4 | 6, expansions: readonly 'sea'[]): Board {
  return generateBoard({ seatCount, expansions, mapLayout: 'generated', mapSeed: 'layout' });
}

function isInside(point: { x: number; y: number }, bounds: ReturnType<typeof measureBounds>) {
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

describe('placePortCoin', () => {
  const corners = [
    { x: -0.5, y: 0 },
    { x: 0.5, y: 0 },
  ] as const;
  const outward = { x: 0, y: 1 };

  it('floats the coin just off a free coast', () => {
    expect(placePortCoin(corners, outward, [])).toEqual({ x: 0, y: 0.37 });
  });

  it('pushes the coin further out when both corners hold a building', () => {
    expect(placePortCoin(corners, outward, [...corners])).toEqual({ x: 0, y: 0.53 });
  });

  it('pushes the coin out and away from the one corner that holds a building', () => {
    const coin = placePortCoin(corners, outward, [corners[0]]);
    expect(coin.x).toBeCloseTo(0.13, PRECISION);
    expect(coin.y).toBeCloseTo(0.53, PRECISION);
    const raised = [
      { x: -0.5, y: 1 },
      { x: 0.5, y: 1 },
    ] as const;
    const sidestepped = placePortCoin(raised, outward, [raised[0]]);
    expect(sidestepped.x).toBeCloseTo(0.13, PRECISION);
    expect(sidestepped.y).toBeCloseTo(1.53, PRECISION);
  });
});

describe('measureBounds and keepInside', () => {
  it('frames a set of points with a margin across and a margin down', () => {
    expect(
      measureBounds(
        [
          { x: 0, y: 0 },
          { x: 2, y: 1 },
        ],
        { x: 0.5, y: 0.25 },
      ),
    ).toEqual({ left: -0.5, top: -0.25, width: 3, height: 1.5 });
  });

  it('pulls a point back inside the bounds by an inset', () => {
    const bounds = { left: 0, top: 0, width: 2, height: 2 };
    expect(keepInside({ x: -1, y: 3 }, bounds, 0.25)).toEqual({ x: 0.25, y: 1.75 });
    expect(keepInside({ x: 1, y: 1 }, bounds, 0.25)).toEqual({ x: 1, y: 1 });
    expect(keepInside({ x: 3, y: -1 }, bounds, 0.25)).toEqual({ x: 1.75, y: 0.25 });
  });
});

function box(across: number, down: number) {
  return { centre: { x: across, y: down }, width: 1, height: 1 };
}

describe('tag boxes', () => {
  const frame = { left: -1, top: 0, width: 2, height: 1 };

  it('keeps a box that touches the frame inside it, and not one that crosses it', () => {
    expect(isTagInside({ centre: { x: 0, y: 0.5 }, width: 2, height: 1 }, frame)).toBe(true);
    expect(isTagInside({ centre: { x: 0.1, y: 0.5 }, width: 2, height: 1 }, frame)).toBe(false);
    expect(isTagInside({ centre: { x: -0.1, y: 0.5 }, width: 2, height: 1 }, frame)).toBe(false);
    expect(isTagInside({ centre: { x: 0, y: 0.9 }, width: 1, height: 0.4 }, frame)).toBe(false);
    expect(isTagInside({ centre: { x: 0, y: 0.1 }, width: 1, height: 0.4 }, frame)).toBe(false);
  });

  it('sees two boxes overlap only when they cross on both axes', () => {
    expect(isOverlapping(box(0, 0), box(0.5, 0.5))).toBe(true);
    expect(isOverlapping(box(0, 0), box(1, 0))).toBe(false);
    expect(isOverlapping(box(0, 0), box(0, 1))).toBe(false);
    expect(isOverlapping(box(1, 0), box(-1, 0))).toBe(false);
    expect(isOverlapping(box(0, 0), box(1.5, 0))).toBe(false);
    expect(isOverlapping(box(0, 0), box(0, 1.5))).toBe(false);
    expect(isOverlapping(box(0, 0), box(5, 0.2))).toBe(false);
  });

  it('boxes a port coin by its diameter', () => {
    expect(boxCoin({ x: 1, y: 2 })).toEqual({
      centre: { x: 1, y: 2 },
      width: PORT_COIN_RADIUS * 2,
      height: PORT_COIN_RADIUS * 2,
    });
  });
});

describe('placePortTag', () => {
  const roomy = { left: -5, top: -5, width: 10, height: 10 };
  const gap = PORT_COIN_RADIUS + 0.1 * HEX_RADIUS;
  const genericWidth = 0.6 * HEX_RADIUS;

  it('sizes a tag by what it says', () => {
    expect(measurePortTagWidth({ kind: 'generic' })).toBeCloseTo(genericWidth, PRECISION);
    expect(measurePortTagWidth({ kind: 'resource', resource: 'ore' })).toBeCloseTo(
      0.9 * HEX_RADIUS,
      PRECISION,
    );
  });

  it('sets the tag a small gap beyond the coin on the side away from the land', () => {
    const place = (land: { x: number; y: number }) =>
      placePortTag({
        coin: { x: 0, y: 0 },
        width: genericWidth,
        bounds: roomy,
        landCentres: [land],
        taken: [],
      });
    const above = place({ x: 0, y: 1 });
    const below = place({ x: 0, y: -1 });
    const right = place({ x: -1, y: 0 });
    const left = place({ x: 1, y: 0 });
    expect([above.x, below.x, right.y, left.y]).toEqual([0, 0, 0, 0]);
    expect(above.y).toBeCloseTo(-(gap + PORT_TAG_HEIGHT / 2), PRECISION);
    expect(below.y).toBeCloseTo(gap + PORT_TAG_HEIGHT / 2, PRECISION);
    expect(right.x).toBeCloseTo(gap + genericWidth / 2, PRECISION);
    expect(left.x).toBeCloseTo(-(gap + genericWidth / 2), PRECISION);
  });

  it('measures the room from the nearest land, not the farthest', () => {
    const tag = placePortTag({
      coin: { x: 0, y: 0 },
      width: genericWidth,
      bounds: roomy,
      landCentres: [
        { x: 0, y: 1 },
        { x: 0, y: -3 },
      ],
      taken: [],
    });
    expect(tag.y).toBeLessThan(0);
  });

  it('makes a resource tag wider than a generic one', () => {
    expect(measurePortTagWidth({ kind: 'resource', resource: 'wool' })).toBeGreaterThan(
      measurePortTagWidth({ kind: 'generic' }),
    );
  });

  it('puts the tag on the side of the coin farthest from the land', () => {
    const width = measurePortTagWidth({ kind: 'generic' });
    const tag = placePortTag({
      coin: { x: 0, y: 0 },
      width,
      bounds: roomy,
      landCentres: [{ x: 0, y: 1 }],
      taken: [],
    });
    expect(tag.x).toBeCloseTo(0, PRECISION);
    expect(tag.y).toBeLessThan(-PORT_COIN_RADIUS);
  });

  it('keeps the tag inside the frame when the far side has no room', () => {
    const width = measurePortTagWidth({ kind: 'generic' });
    const tight = { left: -2, top: -0.3, width: 4, height: 2 };
    const tag = placePortTag({
      coin: { x: 0, y: 0 },
      width,
      bounds: tight,
      landCentres: [{ x: 0, y: 1 }],
      taken: [],
    });
    expect(tag.y).toBeCloseTo(0, PRECISION);
    expect(Math.abs(tag.x)).toBeGreaterThan(PORT_COIN_RADIUS);
  });

  it('moves the tag off a side another port already holds', () => {
    const width = measurePortTagWidth({ kind: 'generic' });
    const coin = { x: 0, y: 0 };
    const free = placePortTag({
      coin,
      width,
      bounds: roomy,
      landCentres: [{ x: 0, y: 1 }],
      taken: [],
    });
    const blocked = placePortTag({
      coin,
      width,
      bounds: roomy,
      landCentres: [{ x: 0, y: 1 }],
      taken: [{ centre: free, width, height: PORT_TAG_HEIGHT }],
    });
    expect(blocked).not.toEqual(free);
    expect(
      isOverlapping(
        { centre: blocked, width, height: PORT_TAG_HEIGHT },
        { centre: free, width, height: PORT_TAG_HEIGHT },
      ),
    ).toBe(false);
  });

  it('keeps an overlapping side inside the frame over a free side outside it', () => {
    const width = measurePortTagWidth({ kind: 'generic' });
    const tight = { left: -2, top: -0.3, width: 4, height: 2 };
    const everything = { centre: { x: 0, y: 0 }, width: 10, height: 10 };
    const tag = placePortTag({
      coin: { x: 0, y: 0 },
      width,
      bounds: tight,
      landCentres: [{ x: 0, y: 1 }],
      taken: [everything],
    });
    expect(tag.y).toBeCloseTo(0, PRECISION);
  });

  it.each([
    { edge: 'left', coinAcross: -0.9, expected: -0.7 },
    { edge: 'right', coinAcross: 0.9, expected: 0.7 },
  ])('slides a tag along its coin to stay inside the $edge edge', ({ coinAcross, expected }) => {
    const tag = placePortTag({
      coin: { x: coinAcross, y: 0 },
      width: 0.6,
      bounds: { left: -1, top: -5, width: 2, height: 10 },
      landCentres: [{ x: 0, y: 1 }],
      taken: [{ centre: { x: 0, y: 0 }, width: 2, height: PORT_COIN_RADIUS }],
    });
    expect(tag.x).toBeCloseTo(expected, PRECISION);
    expect(tag.y).toBeLessThan(-PORT_COIN_RADIUS);
  });

  it('takes the side with the fewest things on it when none is free', () => {
    const width = measurePortTagWidth({ kind: 'generic' });
    const everything = { centre: { x: 0, y: 0 }, width: 10, height: 10 };
    const above = { centre: { x: 0, y: -1 }, width: 10, height: 2 };
    const tag = placePortTag({
      coin: { x: 0, y: 0 },
      width,
      bounds: roomy,
      landCentres: [{ x: 0, y: 1 }],
      taken: [everything, above],
    });
    expect(tag.x).toBeCloseTo(0, PRECISION);
    expect(tag.y).toBeGreaterThan(PORT_COIN_RADIUS);
  });

  it('clamps the tag below the coin when no side has room', () => {
    const cramped = { left: -0.1, top: -0.1, width: 0.2, height: 0.2 };
    const tag = placePortTag({
      coin: { x: 0, y: 0 },
      width: 1,
      bounds: cramped,
      landCentres: [],
      taken: [],
    });
    expect(tag.y).toBeCloseTo(0.1 - PORT_TAG_HEIGHT / 2, PRECISION);
  });
});

describe('layOutBoard', () => {
  it('frames the land only on a classic board and every tile on a sea board', () => {
    const classic = layOutBoard(makeBoard(4, []), { drawsSea: false, busyVertices: [] });
    const land = classic.tiles.filter((tile) => tile.isLand);
    const sea = classic.tiles.filter((tile) => !tile.isLand);
    expect(land.every((tile) => isInside(tile.centre, classic.bounds))).toBe(true);
    expect(sea.some((tile) => !isInside(tile.centre, classic.bounds))).toBe(true);
    const seaBoard = layOutBoard(makeBoard(4, ['sea']), { drawsSea: true, busyVertices: [] });
    expect(seaBoard.tiles.every((tile) => isInside(tile.centre, seaBoard.bounds))).toBe(true);
    expect(seaBoard.tiles.some((tile) => tile.look === 'hidden' && tile.isLand)).toBe(true);
  });

  it('lays every edge one corner spacing long and keeps every port coin and tag in the frame', () => {
    for (const seatCount of [4, 6] as const) {
      const board = makeBoard(seatCount, []);
      const layout = layOutBoard(board, { drawsSea: false, busyVertices: [] });
      for (const edge of layout.edges.values()) {
        expect(measureDistance(edge.start, edge.end)).toBeCloseTo(HEX_RADIUS, PRECISION);
        expect(measureDistance(edge.middle, edge.start)).toBeCloseTo(HEX_RADIUS / 2, PRECISION);
      }
      expect(layout.ports).toHaveLength(board.ports.length);
      for (const port of layout.ports) {
        expect(isInside(port.coin, layout.bounds)).toBe(true);
        expect(isInside(port.tag, layout.bounds)).toBe(true);
      }
      const tags = layout.ports.map((port) => ({
        centre: port.tag,
        width: measurePortTagWidth(port.trade),
        height: PORT_TAG_HEIGHT,
      }));
      const clashes = tags.filter((tag, index) =>
        tags.some((other, otherIndex) => otherIndex !== index && isOverlapping(tag, other)),
      );
      expect(clashes).toEqual([]);
    }
  });

  it('grows the frame around every port coin and tag so the frame never cuts one', () => {
    for (const seatCount of [4, 6] as const) {
      const layout = layOutBoard(makeBoard(seatCount, []), { drawsSea: false, busyVertices: [] });
      const inner = {
        left: layout.bounds.left + PORT_COIN_RADIUS / 2,
        top: layout.bounds.top + PORT_COIN_RADIUS / 2,
        width: layout.bounds.width - PORT_COIN_RADIUS,
        height: layout.bounds.height - PORT_COIN_RADIUS,
      };
      const clearance = 0.15 * HEX_RADIUS;
      const boxes = layout.ports.flatMap((port) => [
        boxCoin(port.coin),
        { centre: port.tag, width: measurePortTagWidth(port.trade), height: PORT_TAG_HEIGHT },
      ]);
      const outermostTop = Math.min(...boxes.map((one) => one.centre.y - one.height / 2));
      expect(layout.bounds.top).toBeCloseTo(outermostTop - clearance, PRECISION);
      for (const port of layout.ports) {
        expect(isTagInside(boxCoin(port.coin), inner)).toBe(true);
        const tag = {
          centre: port.tag,
          width: measurePortTagWidth(port.trade),
          height: PORT_TAG_HEIGHT,
        };
        expect(isTagInside(tag, inner)).toBe(true);
      }
    }
  });

  it('encloses boxes beyond the bounds with a clearance and keeps bounds that already hold them', () => {
    const bounds = { left: 0, top: 0, width: 4, height: 4 };
    const outside = { centre: { x: 4, y: -0.5 }, width: 2, height: 2 };
    expect(encloseBoxes(bounds, [outside], 0.5)).toEqual({
      left: 0,
      top: -2,
      width: 5.5,
      height: 6,
    });
    const leftAndBelow = { centre: { x: -1, y: 5 }, width: 2, height: 2 };
    expect(encloseBoxes(bounds, [leftAndBelow], 0.5)).toEqual({
      left: -2.5,
      top: 0,
      width: 6.5,
      height: 6.5,
    });
    const within = { centre: { x: 2, y: 2 }, width: 1, height: 1 };
    expect(encloseBoxes(bounds, [within], 0.5)).toEqual(bounds);
  });

  it('points each port out to its sea tile and keeps the land centres for the tags', () => {
    const layout = layOutBoard(makeBoard(4, ['sea']), { drawsSea: true, busyVertices: [] });
    expect(layout.landCentres).toEqual(
      layout.tiles.filter((tile) => tile.isLand).map((tile) => tile.centre),
    );
    for (const port of layout.ports) {
      const sea = layout.tiles[port.tile]?.centre ?? { x: 0, y: 0 };
      const coast = {
        x: (port.corners[0].x + port.corners[1].x) / 2,
        y: (port.corners[0].y + port.corners[1].y) / 2,
      };
      const expected = normalise({ x: sea.x - coast.x, y: sea.y - coast.y });
      expect(port.outward.x).toBeCloseTo(expected.x, PRECISION);
      expect(port.outward.y).toBeCloseTo(expected.y, PRECISION);
    }
  });

  it('turns an edge into degrees from its first corner to its second', () => {
    const layout = layOutBoard(makeBoard(4, []), { drawsSea: false, busyVertices: [] });
    for (const edge of layout.edges.values()) {
      const radians = (edge.degrees * Math.PI) / 180;
      expect(edge.start.x + Math.cos(radians) * HEX_RADIUS).toBeCloseTo(edge.end.x, PRECISION);
    }
  });

  it('moves a port coin away from a building on its corner', () => {
    const board = makeBoard(4, []);
    const [port] = board.ports;
    const free = layOutBoard(board, { drawsSea: false, busyVertices: [] }).ports[0];
    const busy = layOutBoard(board, {
      drawsSea: false,
      busyVertices: port === undefined ? [] : [port.vertices[0]],
    }).ports[0];
    expect(busy?.coin).not.toEqual(free?.coin);
  });

  it.each([
    { figure: 'ship', box: boxShip, option: 'sailedEdges' },
    { figure: 'road', box: boxRoad, option: 'pavedEdges' },
  ] as const)(
    'moves a port tag away from a $figure that would cover it, and leaves the coin',
    ({ box, option }) => {
      const board = makeBoard(4, ['sea']);
      const options = { drawsSea: true, busyVertices: [] };
      const free = layOutBoard(board, options);
      const isCovering = (port: PortLayout, edge: EdgeLayout) =>
        isOverlapping(box(edge), {
          centre: port.tag,
          width: measurePortTagWidth(port.trade),
          height: PORT_TAG_HEIGHT,
        });
      const covered = free.ports.flatMap((port) => {
        const edge = [...free.edges.values()].find((candidate) => isCovering(port, candidate));
        return edge === undefined ? [] : [{ port, edge }];
      });
      expect(covered.length).toBeGreaterThan(0);
      for (const { port, edge } of covered) {
        const built = layOutBoard(board, { ...options, [option]: [edge.id] });
        const moved = built.ports.find((candidate) => candidate.tile === port.tile);
        expect(moved?.coin).toEqual(port.coin);
        expect(moved?.tag).not.toEqual(port.tag);
      }
    },
  );

  it('moves a port tag away from a building that would cover it', () => {
    const board = makeBoard(4, ['sea']);
    const free = layOutBoard(board, { drawsSea: true, busyVertices: [] });
    const covered = free.ports.flatMap((port) => {
      const tagBox = {
        centre: port.tag,
        width: measurePortTagWidth(port.trade),
        height: PORT_TAG_HEIGHT,
      };
      const corner = [...free.vertices].find(
        ([, point]) =>
          isOverlapping(boxBuilding(point), tagBox) &&
          !port.corners.some((own) => isSamePoint(own, point)),
      );
      return corner === undefined ? [] : [{ port, vertex: corner[0] }];
    });
    expect(covered.length).toBeGreaterThan(0);
    for (const { port, vertex } of covered) {
      const built = layOutBoard(board, { drawsSea: true, busyVertices: [vertex] });
      const moved = built.ports.find((candidate) => candidate.tile === port.tile);
      expect(moved?.tag).not.toEqual(port.tag);
    }
  });

  it('refuses a building on a corner the board does not have', () => {
    expect(() => layOutBoard(makeBoard(4, []), { drawsSea: false, busyVertices: [9999] })).toThrow(
      new RangeError('Vertex 9999 has no position'),
    );
  });
});
