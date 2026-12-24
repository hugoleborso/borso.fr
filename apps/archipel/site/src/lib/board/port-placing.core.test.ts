import { describe, expect, it } from 'vitest';
import { HEX_RADIUS, type Point } from './board-geometry.core';
import type { PortAnchor } from './board-layout.core';
import { MARK } from './board-proportions.utils';
import { measureClash, measureSpill, type Shape, traceBox } from './board-shape.utils';
import { projectGround, SEEN_DEPTH } from './board-tilt.utils';
import {
  type PortLayout,
  type PortRoom,
  standPorts,
  traceCornerRoom,
  traceFrame,
  traceHull,
  traceSail,
  traceTile,
} from './port-placing.core';

const PRECISION = 9;
const NEAREST = 0.32;
const { rig, hull, cornerRoom } = MARK.port;

const FACING_DOWN: PortAnchor = {
  tile: 1,
  trade: { kind: 'resource', resource: 'wood' },
  corners: [
    { x: -HEX_RADIUS / 2, y: 0 },
    { x: HEX_RADIUS / 2, y: 0 },
  ],
  sea: { x: 0, y: 0.5 * SEEN_DEPTH },
  outward: { x: 0, y: 1 },
};
const FACING_RIGHT: PortAnchor = {
  ...FACING_DOWN,
  tile: 2,
  corners: [
    projectGround({ x: 0, y: -HEX_RADIUS / 2 }),
    projectGround({ x: 0, y: HEX_RADIUS / 2 }),
  ],
  sea: { x: 0.5, y: 0 },
  outward: { x: 1, y: 0 },
};
const OPEN_SEA: PortRoom = {
  frame: { left: -5, top: -5, width: 10, height: 10 },
  scale: 1,
  tokenRadius: 0.2,
  keepsToItsTile: false,
  landCentres: [],
  pieces: [],
  pirate: null,
  controls: [],
};

function moor(ports: readonly PortAnchor[], room: Partial<PortRoom> = {}): PortLayout[] {
  return standPorts(ports, { ...OPEN_SEA, ...room });
}

function moorOne(port: PortAnchor, room: Partial<PortRoom> = {}): PortLayout {
  const [moored] = moor([port], room);
  if (moored === undefined) throw new Error('no port');
  return moored;
}

function measureCover(port: PortLayout, shape: Shape): number {
  return Math.max(measureClash(traceSail(port), shape), measureClash(traceHull(port), shape));
}

function boxAround(centre: Point, width: number, height: number): Shape {
  return traceBox({ centre, width, height });
}

// @FollowsBlueprint test-pure-unit
describe('the outlines of a port', () => {
  it('traces the frame, a tile and the room of a corner as they are seen on the board', () => {
    const frame = traceFrame({ left: 1, top: 2, width: 4, height: 6 });
    expect([frame.left, frame.right, frame.top, frame.bottom]).toEqual([1, 5, 2, 8]);
    const tile = traceTile({ x: 1, y: 1 });
    expect(tile.right - tile.left).toBeCloseTo(1, PRECISION);
    expect(tile.bottom - tile.top).toBeCloseTo(HEX_RADIUS * 2 * SEEN_DEPTH, PRECISION);
    const corner = traceCornerRoom({ x: 0, y: 0 });
    expect(corner.right).toBeCloseTo(HEX_RADIUS * cornerRoom, PRECISION);
    expect(corner.bottom).toBeCloseTo(HEX_RADIUS * cornerRoom * SEEN_DEPTH, PRECISION);
  });

  it('traces the sail above the hull, both at the scale of the ship', () => {
    const moored = { ship: { x: 2, y: 3 }, scale: 2 };
    const unit = HEX_RADIUS * 2;
    const sail = traceSail(moored);
    expect(sail.top).toBeCloseTo(3 + unit * (rig.drop - rig.height / 2), PRECISION);
    expect(sail.right - 2).toBeCloseTo((unit * rig.width) / 2, PRECISION);
    expect(sail.normals).toHaveLength(4);
    const body = traceHull(moored);
    expect(body.bottom).toBeCloseTo(3 + unit * (hull.drop + hull.height / 2), PRECISION);
    expect(body.left - 2).toBeCloseTo((-unit * hull.width) / 2, PRECISION);
    const [topLeft, topRight] = body.points;
    expect((topLeft?.x ?? 0) - body.left).toBeCloseTo(unit * hull.topTrim, PRECISION);
    expect(body.right - (topRight?.x ?? 0)).toBeCloseTo(unit * hull.topTrim, PRECISION);
    const [bottomRight, bottomLeft] = body.points.slice(4);
    expect(body.right - (bottomRight?.x ?? 0)).toBeCloseTo(unit * hull.bottomTrim, PRECISION);
    expect((bottomLeft?.x ?? 0) - body.left).toBeCloseTo(unit * hull.bottomTrim, PRECISION);
  });
});

function measureHullSpill(port: PortLayout): number {
  return measureSpill(traceHull(port), traceTile(port.sea));
}

describe('standPorts', () => {
  it('moors the ship off the middle of its coast at the first berth, on a free sea', () => {
    const side = moorOne(FACING_RIGHT, { scale: 0.5 });
    expect(side).toMatchObject({ tile: 2, trade: FACING_RIGHT.trade, scale: 0.5 });
    expect(side.ship.x).toBeCloseTo(NEAREST, PRECISION);
    expect(side.ship.y).toBeCloseTo(0, PRECISION);
  });

  it('walks out along the way its coast faces and aside along the coast, both on the ground', () => {
    const around = boxAround({ x: 0.5, y: -0.1 }, 1, 0.5);
    const { ship } = moorOne(FACING_RIGHT, { pieces: [around] });
    const beyond = (ship.x - NEAREST) / 0.05;
    const aside = ship.y / SEEN_DEPTH / 0.08;
    expect(Math.abs(aside) + beyond).toBeGreaterThan(0);
    for (const step of [beyond, aside]) expect(step).toBeCloseTo(Math.round(step), PRECISION);
  });

  it('keeps clear of the land, its corners, the controls, the frame and its own piers', () => {
    const land = { x: 0, y: -HEX_RADIUS * 0.75 * SEEN_DEPTH };
    const left: PortAnchor = {
      ...FACING_DOWN,
      corners: [
        { x: 0, y: land.y + HEX_RADIUS * SEEN_DEPTH },
        { x: 0.5, y: land.y + (HEX_RADIUS * SEEN_DEPTH) / 2 },
      ],
      outward: { x: 0.5, y: Math.sqrt(3) / 2 },
    };
    const control = boxAround({ x: 1.5, y: 1.2 }, 1, 0.5);
    const frame = { left: -2, top: -2, width: 4, height: 3.4 };
    const port = moorOne(left, { landCentres: [land], controls: [control], frame });
    for (const shape of [control, traceTile(land), ...left.corners.map(traceCornerRoom)])
      expect(measureCover(port, shape)).toBeLessThan(0.02);
    expect(measureSpill(traceSail(port), traceFrame(frame))).toBe(0);
    expect(measureSpill(traceHull(port), traceFrame(frame))).toBe(0);
  });

  it('never hides the rate behind a piece, and stands clear of the pirate', () => {
    const free = moorOne(FACING_RIGHT);
    const house = boxAround({ x: free.ship.x, y: free.ship.y - 0.3 }, 0.2, 0.2);
    expect(measureClash(traceSail(free), house)).toBeGreaterThan(0);
    const moved = moorOne(FACING_RIGHT, { pieces: [house] });
    expect(measureClash(traceSail(moved), house)).toBe(0);
    const pirate = { tile: 2, outline: house };
    expect(measureCover(moorOne(FACING_RIGHT, { pirate }), house)).toBe(0);
  });

  it('never moors a ship on one already moored', () => {
    const [first, second] = moor([FACING_RIGHT, { ...FACING_RIGHT, tile: 3 }], { scale: 0.6 });
    if (first === undefined || second === undefined) throw new Error('no port');
    expect(measureCover(second, traceSail(first))).toBe(0);
    expect(measureCover(second, traceHull(first))).toBe(0);
  });

  it('faces its own coast and stays by it when nothing pushes it away', () => {
    const { ship } = moorOne(FACING_DOWN);
    expect(ship.x).toBeCloseTo(0, PRECISION);
    expect(ship.y).toBeLessThan((NEAREST + 0.3) * SEEN_DEPTH);
  });

  it('keeps its hull in its own sea tile on a board that draws the sea', () => {
    const far = { landCentres: [{ x: -0.5, y: 0 }], scale: 0.8 };
    const kept = moorOne(FACING_RIGHT, { ...far, keepsToItsTile: true });
    expect(measureHullSpill(kept)).toBeLessThanOrEqual(
      measureHullSpill(moorOne(FACING_RIGHT, far)),
    );
    expect(measureHullSpill(kept)).toBeLessThan(0.05);
  });

  it('covers land rather than leave the frame, hide a number or stand under a control', () => {
    const land = { x: 0.7, y: 0 };
    const tight = { left: -5, top: -0.8, width: 6, height: 1.2 };
    const port = moorOne(FACING_RIGHT, { landCentres: [land], tokenRadius: 0, frame: tight });
    expect(measureCover(port, traceTile(land))).toBeGreaterThan(0);
    expect(measureSpill(traceHull(port), traceFrame(tight))).toBe(0);
    const control = boxAround({ x: 1.6, y: 0 }, 1, 4);
    const controlled = moorOne(FACING_RIGHT, {
      landCentres: [land],
      tokenRadius: 0,
      controls: [control],
    });
    expect(measureCover(controlled, control)).toBe(0);
  });

  it('is moved by nothing that lies out of its reach', () => {
    const away = { x: 4, y: 0 };
    const crowd = {
      landCentres: [away],
      pieces: [boxAround(away, 1, 1)],
      controls: [boxAround(away, 1, 1)],
    };
    expect(moorOne(FACING_RIGHT, crowd)).toEqual(moorOne(FACING_RIGHT));
  });

  it('sees every shape its ship could cover from its furthest berth', () => {
    const wall = boxAround({ x: 0.6, y: 0 }, 0.9, 6);
    const beyond = boxAround({ x: 1.4, y: 0 }, 0.2, 0.1);
    const pushed = moorOne(FACING_RIGHT, { pieces: [wall] });
    const held = moorOne(FACING_RIGHT, { pieces: [wall], controls: [beyond] });
    expect(measureCover(held, beyond)).toBe(0);
    expect(pushed.ship.x).toBeGreaterThanOrEqual(held.ship.x);
  });
});
