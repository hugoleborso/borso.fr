import { describe, expect, it, vi } from 'vitest';
import { HEX_RADIUS, type Point } from './board-geometry.core';
import type { PortAnchor } from './board-layout.core';
import { SMALLEST_RATE_PIXELS, SMALLEST_TEXT_PIXELS } from './board-legibility.core';
import { measureNearestBerth, measureSignRadius, traceSign } from './board-port.utils';
import { MARK } from './board-proportions.utils';
import {
  measureClash,
  measureSpill,
  type Shape,
  traceBox,
  traceGroundDisc,
  traceShape,
} from './board-shape.utils';
import { projectGround, SEEN_DEPTH, unprojectGround } from './board-tilt.utils';
import {
  type PortLayout,
  type PortRoom,
  standPorts,
  traceCornerRoom,
  traceFrame,
  traceLand,
  traceTile,
} from './port-placing.core';

vi.mock('./board-shape.utils', { spy: true });

const PRECISION = 9;
const NEAREST = measureNearestBerth(1);
const NEAREST_AT_HALF = measureNearestBerth(0.5);
const PRECISION_OF_A_BERTH = 1e-9;
const { cornerRoom } = MARK.port;

const FINE_STEP = 0.05;
const OVERLAP = 0.03;
const SEEN_CLASH = 0.0026;
const LAST_SWEEP = NEAREST + 0.9;
const COASTS = [0, 60, 120, 180, 240, 300];

function placeOffCoast(degrees: number, beyond: number, aside: number): Point {
  const angle = (degrees * Math.PI) / 180;
  const [across, down] = [Math.cos(angle), Math.sin(angle)];
  return projectGround({ x: across * beyond - down * aside, y: down * beyond + across * aside });
}

function faceCoast(degrees: number, tile = 1): PortAnchor {
  return {
    tile,
    trade: { kind: 'resource', resource: 'wood' },
    corners: [
      placeOffCoast(degrees, 0, HEX_RADIUS / 2),
      placeOffCoast(degrees, 0, -HEX_RADIUS / 2),
    ],
    sea: placeOffCoast(degrees, 0.5, 0),
    outward: unprojectGround(placeOffCoast(degrees, 1, 0)),
  };
}

const FACING_DOWN = faceCoast(90);
const FACING_RIGHT = faceCoast(0, 2);
const OPEN_SEA = {
  frame: { left: -5, top: -5, width: 10, height: 10 },
  scale: 1,
  tokenRadius: 0.2,
  keepsToItsTile: false,
  landCentres: [],
  pieces: [],
  pirate: null,
  controls: [],
};

interface TestedRoom extends Omit<PortRoom, 'land'> {
  readonly landCentres: readonly Point[];
  readonly tokenRadius: number;
}

function moor(ports: readonly PortAnchor[], room: Partial<TestedRoom> = {}): PortLayout[] {
  const { landCentres, tokenRadius, ...around } = { ...OPEN_SEA, ...room };
  return standPorts(ports, { ...around, land: traceLand(landCentres, tokenRadius) });
}

function moorOne(port: PortAnchor, room: Partial<TestedRoom> = {}): PortLayout {
  const [moored] = moor([port], room);
  if (moored === undefined) throw new Error('no port');
  return moored;
}

function measureCover(port: PortLayout, shape: Shape): number {
  return measureClash(traceSign(port), shape);
}

function boxAround(centre: Point, width: number, height: number): Shape {
  return traceBox({ centre, width, height });
}

function readBerth({ sign, outward }: PortLayout) {
  const { x, y } = unprojectGround(sign);
  return { beyond: x * outward.x + y * outward.y, aside: y * outward.x - x * outward.y };
}

function traceWallOut(degrees: number): Shape {
  return traceShape([
    placeOffCoast(degrees, 0, -0.05),
    placeOffCoast(degrees, 2.5, -0.05),
    placeOffCoast(degrees, 2.5, 0.05),
    placeOffCoast(degrees, 0, 0.05),
  ]);
}

const MIRRORED = {
  ...FACING_DOWN,
  corners: [
    { x: -HEX_RADIUS / 2, y: 0 },
    { x: HEX_RADIUS / 2, y: 0 },
  ],
  outward: { x: 0, y: 1 },
} as const;

function wallSlot(share: number, middle = 0): Shape[] {
  const half = measureSignRadius(1) * share;
  return [-1, 1].map((side) => boxAround({ x: middle + side * (half + 2), y: 0 }, 4, 12));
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
});

function measureSpillOff(port: PortLayout): number {
  return measureSpill(traceSign(port), traceTile(port.sea));
}

describe('standPorts', () => {
  it('moors the sign off the middle of its coast at the first berth, on a free sea', () => {
    const side = moorOne(FACING_RIGHT, { scale: 0.5 });
    expect(side).toMatchObject({ tile: 2, trade: FACING_RIGHT.trade, scale: 0.5 });
    expect(side.sign.x).toBeCloseTo(NEAREST_AT_HALF, PRECISION);
    expect(side.sign.y).toBeCloseTo(0, PRECISION);
  });

  it.each(COASTS)('moors on the sea side of a coast that faces %i degrees', (degrees) => {
    const { beyond, aside } = readBerth(moorOne(faceCoast(degrees), { scale: 0.5 }));
    expect(beyond).toBeGreaterThan(NEAREST_AT_HALF - PRECISION_OF_A_BERTH);
    expect(aside).toBeCloseTo(0, PRECISION);
  });

  it.each([0, 180, 240, 300])(
    'slides along a coast that faces %i degrees, as close to it, past a wall that leads straight out',
    (degrees) => {
      const wall = traceWallOut(degrees);
      const port = moorOne(faceCoast(degrees), { scale: 0.5, controls: [wall] });
      const { beyond, aside } = readBerth(port);
      expect(Math.abs(beyond - NEAREST_AT_HALF)).toBeLessThan(FINE_STEP + PRECISION_OF_A_BERTH);
      expect(Math.abs(aside)).toBeGreaterThan(0.05);
      expect(measureCover(port, wall)).toBe(0);
    },
  );

  it('slides to the left when both sides are as calm, so the same board moors the same way', () => {
    const wall = boxAround({ x: 0, y: 1 }, 0.1, 4);
    expect(moorOne(MIRRORED, { controls: [wall] }).sign.x).toBeLessThan(-0.1);
  });

  it('sails a little further out rather than slide along the coast', () => {
    const { top } = traceSign(moorOne(FACING_DOWN));
    const above = boxAround({ x: 0, y: top + OVERLAP - 0.05 }, 0.1, 0.1);
    const port = moorOne(FACING_DOWN, { controls: [above] });
    const { beyond, aside } = readBerth(port);
    expect(aside).toBeCloseTo(0, PRECISION);
    expect(beyond).toBeGreaterThan(NEAREST);
    expect(measureCover(port, above)).toBe(0);
    const nearer = { ...port, sign: { ...port.sign, y: port.sign.y - FINE_STEP * SEEN_DEPTH } };
    expect(measureCover(nearer, above)).toBeGreaterThan(0);
  });

  it.each([-1, 1])(
    'slides by less than a sweep along the coast rather than sail far out, on side %i',
    (side) => {
      const beside = boxAround({ x: side * 0.2, y: NEAREST * SEEN_DEPTH - 0.3 }, 0.05, 0.8);
      const port = moorOne(FACING_DOWN, { controls: [beside] });
      expect(readBerth(port).beyond).toBeLessThan(NEAREST);
      expect(measureCover(port, beside)).toBe(0);
      expect(port.sign.x * side).toBeLessThan(0);
      expect(Math.abs(port.sign.x)).toBeLessThan(0.1);
    },
  );

  it('sails out past its last sweep when one more fine step clears a control', () => {
    const reach = LAST_SWEEP - measureSignRadius(1) + OVERLAP;
    const wall = boxAround({ x: 0, y: 0 }, reach * 2, 8);
    const port = moorOne(FACING_RIGHT, { controls: [wall] });
    expect(readBerth(port).beyond).toBeGreaterThan(LAST_SWEEP + PRECISION_OF_A_BERTH);
    expect(measureCover(port, wall)).toBe(0);
    const nearer = { ...port, sign: { ...port.sign, x: port.sign.x - FINE_STEP } };
    expect(measureCover(nearer, wall)).toBeGreaterThan(0);
  });

  it('keeps off the corners its piers serve', () => {
    const land = { landCentres: [placeOffCoast(0, -0.5, 0)], tokenRadius: 0 };
    const port = moorOne(FACING_RIGHT, { ...land, controls: [traceWallOut(0)] });
    for (const corner of port.corners) expect(measureCover(port, traceCornerRoom(corner))).toBe(0);
  });

  it('is pushed no harder by a corner because a second tile shares it', () => {
    const home = placeOffCoast(0, -0.5, 0);
    const beside = placeOffCoast(0, 0, Math.sqrt(3) / 2);
    const [corner] = FACING_RIGHT.corners;
    const shared = traceCornerRoom(corner);
    vi.mocked(measureClash).mockClear();
    moorOne(FACING_RIGHT, { landCentres: [home, beside] });
    const rooms = new Set(vi.mocked(measureClash).mock.calls.map(([, shape]) => shape));
    const atTheCorner = [...rooms].filter(
      (room) =>
        Math.abs(room.left - shared.left) < PRECISION_OF_A_BERTH &&
        Math.abs(room.top - shared.top) < PRECISION_OF_A_BERTH,
    );
    expect(atTheCorner).toHaveLength(1);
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
    expect(measureSpill(traceSign(port), traceFrame(frame))).toBe(0);
  });

  it('never hides the rate behind a piece, and stands clear of the pirate', () => {
    const free = moorOne(FACING_RIGHT);
    const house = boxAround({ x: free.sign.x, y: free.sign.y - 0.2 }, 0.2, 0.2);
    expect(measureClash(traceSign(free), house)).toBeGreaterThan(0);
    const moved = moorOne(FACING_RIGHT, { pieces: [house] });
    expect(measureClash(traceSign(moved), house)).toBe(0);
    const pirate = { tile: 2, outline: house };
    expect(measureCover(moorOne(FACING_RIGHT, { pirate }), house)).toBe(0);
  });

  it('never moors a sign on one already moored', () => {
    const [first, second] = moor([FACING_RIGHT, { ...FACING_RIGHT, tile: 3 }], { scale: 0.6 });
    if (first === undefined || second === undefined) throw new Error('no port');
    expect(measureCover(second, traceSign(first))).toBe(0);
  });

  it('takes the left side of a piece when both sides cost the same', () => {
    const pieces = [boxAround({ x: 0, y: 1 }, 1, 4)];
    const { sign } = moorOne(MIRRORED, { pieces });
    expect(sign.x).toBeLessThan(-0.1);
  });

  it('moves a sign already moored aside when the next one finds no free berth', () => {
    const wall = traceWallOut(90);
    const crowd = [faceCoast(0, 1), faceCoast(30, 2), faceCoast(60, 3), faceCoast(330, 4)];
    const token = traceGroundDisc({ x: 1.1, y: 0 }, 0.3);
    const ports = moor(crowd, { controls: [wall, token], scale: 1.3 });
    for (const [index, port] of ports.entries()) {
      const others = ports.toSpliced(index, 1);
      const shapes = [wall, token, ...others.map(traceSign)];
      expect(Math.max(...shapes.map((shape) => measureCover(port, shape)))).toBeLessThan(
        SEEN_CLASH,
      );
    }
  });

  it('finds at full size a passage that falls between the berths it tries first', () => {
    const walls = wallSlot(1.04, 0.12);
    const port = moorOne(FACING_DOWN, { controls: walls });
    expect(port.scale).toBe(1);
    for (const wall of walls) expect(measureCover(port, wall)).toBeLessThan(SEEN_CLASH);
  });

  it('shrinks the signs to the smallest rate only where no berth is free at full size', () => {
    const wide = moorOne(FACING_DOWN, { controls: wallSlot(1.02) });
    const narrow = moorOne(FACING_DOWN, { controls: wallSlot(0.96) });
    expect(wide.scale).toBe(1);
    expect(narrow.scale).toBeCloseTo(SMALLEST_RATE_PIXELS / SMALLEST_TEXT_PIXELS, PRECISION);
    for (const wall of wallSlot(0.96)) expect(measureCover(narrow, wall)).toBeLessThan(SEEN_CLASH);
  });

  it('faces its own coast and stays by it when nothing pushes it away', () => {
    const { sign } = moorOne(FACING_DOWN);
    expect(sign.x).toBeCloseTo(0, PRECISION);
    expect(sign.y).toBeLessThan((NEAREST + 0.3) * SEEN_DEPTH);
  });

  it('keeps its sign in its own sea tile on a board that draws the sea', () => {
    const room = { scale: 0.8, controls: [boxAround({ x: 0.5, y: -0.1 }, 0.4, 0.4)] };
    const pushed = moorOne(FACING_RIGHT, room);
    const kept = moorOne(FACING_RIGHT, { ...room, keepsToItsTile: true });
    expect(measureSpillOff(pushed)).toBeGreaterThan(0.05);
    expect(measureSpillOff(kept)).toBeLessThan(0.005);
    for (const control of room.controls) expect(measureCover(kept, control)).toBe(0);
  });

  it('covers land rather than leave the frame, hide a number or stand under a control', () => {
    const land = { x: 0.7, y: 0 };
    const tight = { left: -5, top: -0.8, width: 6, height: 1.2 };
    const port = moorOne(FACING_RIGHT, { landCentres: [land], tokenRadius: 0, frame: tight });
    expect(measureCover(port, traceTile(land))).toBeGreaterThan(0);
    expect(measureSpill(traceSign(port), traceFrame(tight))).toBe(0);
    const control = boxAround({ x: 1.6, y: 0 }, 1, 4);
    const controlled = moorOne(FACING_RIGHT, {
      landCentres: [land],
      tokenRadius: 0,
      controls: [control],
    });
    expect(measureCover(controlled, control)).toBe(0);
  });

  it('leaves a number uncovered on a tile it cannot avoid', () => {
    const tile = { x: 0.6, y: -0.2 };
    const number = traceGroundDisc(tile, 0.2);
    const room = { landCentres: [tile], frame: { left: -5, top: -0.75, width: 6.3, height: 1.2 } };
    const blank = moorOne(FACING_RIGHT, { ...room, tokenRadius: 0 });
    expect(measureCover(blank, number)).toBeGreaterThan(0.05);
    expect(measureCover(moorOne(FACING_RIGHT, { ...room, tokenRadius: 0.2 }), number)).toBe(0);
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

  it('measures the shapes its sign could cover, and none out of its reach', () => {
    const furthest = boxAround(placeOffCoast(0, 1.55, 0), 0.2, 0.2);
    const outOfReach = boxAround(placeOffCoast(0, 2.1, 0), 0.2, 0.2);
    vi.mocked(measureClash).mockClear();
    moorOne(FACING_RIGHT, { scale: 0.5, pieces: [furthest, outOfReach] });
    const measured = new Set(vi.mocked(measureClash).mock.calls.map(([, shape]) => shape));
    expect([measured.has(furthest), measured.has(outOfReach)]).toEqual([true, false]);
  });

  it('sees every shape its sign could cover from its furthest berth', () => {
    const wall = boxAround({ x: 0.6, y: 0 }, 0.9, 6);
    const beyond = boxAround({ x: 1.4, y: 0 }, 0.2, 0.1);
    const pushed = moorOne(FACING_RIGHT, { pieces: [wall] });
    const held = moorOne(FACING_RIGHT, { pieces: [wall], controls: [beyond] });
    expect(measureCover(held, beyond)).toBe(0);
    expect(pushed.sign.x).toBeGreaterThanOrEqual(held.sign.x);
  });
});
