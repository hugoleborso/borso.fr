import { describe, expect, it } from 'vitest';
import { HEX_RADIUS, measureDistance, type Point } from './board-geometry.core';
import type { PortAnchor } from './board-layout.core';
import { MARK } from './board-proportions.utils';
import { measureClash, measureSpill, traceBox, traceDisc } from './board-shape.utils';
import { traceWakes } from './board-wake.utils';
import {
  standPorts,
  PORT_COIN_RADIUS,
  type PortLayout,
  type PortRoom,
  traceCoin,
  traceCornerDot,
  traceFrame,
  traceTag,
  traceTile,
} from './port-placing.core';

const PRECISION = 9;
const SEA: Point = { x: 0, y: HEX_RADIUS * 1.5 };
const WOOD: PortAnchor = {
  tile: 1,
  trade: { kind: 'resource', resource: 'wood' },
  corners: [
    { x: -0.5, y: HEX_RADIUS },
    { x: 0, y: HEX_RADIUS / 2 },
  ],
  sea: { x: -0.5, y: HEX_RADIUS * 2 - HEX_RADIUS / 2 },
  outward: { x: -0.5, y: Math.sqrt(3) / 2 },
};
const FACING_DOWN: PortAnchor = {
  tile: 1,
  trade: { kind: 'resource', resource: 'wood' },
  corners: [
    { x: -HEX_RADIUS / 2, y: 0 },
    { x: HEX_RADIUS / 2, y: 0 },
  ],
  sea: SEA,
  outward: { x: 0, y: 1 },
};
const OPEN_SEA: PortRoom = {
  frame: { left: -5, top: -5, width: 10, height: 10 },
  tagScale: 1,
  tokenRadius: 0.2,
  keepsToItsTile: false,
  landCentres: [],
  pieces: [],
  pirate: null,
  controls: [],
};

function placeOne(port: PortAnchor, room: Partial<PortRoom> = {}): PortLayout {
  const [placed] = standPorts([port], { ...OPEN_SEA, ...room });
  if (placed === undefined) throw new Error('no port');
  return placed;
}

function measureGap({ coin, tag }: PortLayout): number {
  const across = Math.max(0, Math.abs(coin.x - tag.centre.x) - tag.width / 2);
  const down = Math.max(0, Math.abs(coin.y - tag.centre.y) - tag.height / 2);
  return Math.hypot(across, down);
}

function readSide({ coin, tag }: PortLayout): string {
  const across = tag.centre.x - coin.x;
  const down = tag.centre.y - coin.y;
  if (Math.abs(across) > Math.abs(down)) return across > 0 ? 'right' : 'left';
  return down > 0 ? 'below' : 'above';
}

// @FollowsBlueprint test-pure-unit
describe('the outlines of a port', () => {
  it('traces the frame, a tile, a dot and the coin at the size each is drawn', () => {
    const frame = traceFrame({ left: 1, top: 2, width: 4, height: 6 });
    expect([frame.left, frame.right, frame.top, frame.bottom]).toEqual([1, 5, 2, 8]);
    const tile = traceTile({ x: 1, y: 1 });
    expect(tile.right - tile.left).toBeCloseTo(1, PRECISION);
    expect(tile.bottom - tile.top).toBeCloseTo(HEX_RADIUS * 2, PRECISION);
    expect(traceCornerDot({ x: 0, y: 0 }).right).toBeCloseTo(
      HEX_RADIUS * (MARK.port.dotOuter + MARK.port.dotStroke / 2),
      PRECISION,
    );
    const coin = traceCoin({ ...placeOne(WOOD), coin: { x: 0, y: 0 } });
    expect(coin.right).toBeCloseTo(PORT_COIN_RADIUS + HEX_RADIUS * MARK.port.rim, PRECISION);
  });

  it('traces the plate of the rate with its corners rounded at its own scale', () => {
    const port = placeOne(WOOD, { tagScale: 2 });
    const { points, left } = traceTag(port);
    const trim = HEX_RADIUS * 2 * MARK.port.tagRadius * (2 - Math.SQRT2);
    expect((points[0]?.x ?? 0) - left).toBeCloseTo(trim, PRECISION);
  });
});

describe('standPorts', () => {
  it('stands the coin and the rate clear of the pirate, whichever port it stands before', () => {
    const outline = traceDisc(placeOne(FACING_DOWN).coin, PORT_COIN_RADIUS);
    for (const tile of [FACING_DOWN.tile, FACING_DOWN.tile + 1]) {
      const port = placeOne(FACING_DOWN, { pirate: { tile, outline } });
      expect(measureClash(traceCoin(port), outline)).toBe(0);
      expect(measureClash(traceTag(port), outline)).toBe(0);
    }
  });

  it('keeps the resource on the rate of the port the pirate stands before, until it no longer fits', () => {
    const outline = traceDisc({ x: 100, y: 100 }, 0.1);
    const hasGlyph = (tile: number, tagScale: number) =>
      placeOne(WOOD, { tagScale, keepsToItsTile: true, pirate: { tile, outline } }).hasGlyph;
    expect(hasGlyph(WOOD.tile, 2.5)).toBe(true);
    expect(hasGlyph(WOOD.tile + 1, 2.5)).toBe(false);
    expect(hasGlyph(WOOD.tile, 3.6)).toBe(false);
    const generic = { ...WOOD, trade: { kind: 'generic' } } as const;
    expect(placeOne(generic, { pirate: { tile: WOOD.tile, outline } }).hasGlyph).toBe(false);
  });

  it('stands the coin off the middle of its coast, the rate below it, on a free sea', () => {
    const port = placeOne(FACING_DOWN);
    expect(port.coin.x).toBeCloseTo(0, PRECISION);
    expect(port.coin.y).toBeCloseTo(0.37, PRECISION);
    expect(port.tag.centre.x).toBeCloseTo(0, PRECISION);
    expect(port.tag.centre.y).toBeGreaterThan(port.coin.y);
    expect(port.hasGlyph).toBe(true);
    expect(port).toMatchObject({ tile: 1, trade: FACING_DOWN.trade, tagScale: 1 });
    const { tagWidth, tagMargin, tagGlyph, tagGlyphInset, tagHeight } = MARK.port;
    expect(port.tag.width).toBeCloseTo(
      HEX_RADIUS * (tagWidth + tagMargin + tagGlyph + tagGlyphInset),
      PRECISION,
    );
    expect(port.tag.height).toBeCloseTo(HEX_RADIUS * tagHeight, PRECISION);
  });

  it('walks out along the way its coast faces, and aside along the coast', () => {
    const { outward, corners } = WOOD;
    const coast = { x: (corners[0].x + corners[1].x) / 2, y: (corners[0].y + corners[1].y) / 2 };
    const measureWay = ({ coin }: PortLayout) => ({
      beyond: (coin.x - coast.x) * outward.x + (coin.y - coast.y) * outward.y,
      aside: (coin.y - coast.y) * outward.x - (coin.x - coast.x) * outward.y,
    });
    const free = measureWay(placeOne(WOOD));
    const moved = measureWay(placeOne(WOOD, { pieces: [traceDisc(corners[0], 0.3)] }));
    expect(free.beyond).toBeCloseTo(0.37, PRECISION);
    expect(moved.aside).not.toBeCloseTo(free.aside, PRECISION);
    for (const { beyond, aside } of [free, moved]) {
      const steps = [(beyond - 0.37) / 0.05, aside / 0.08];
      for (const step of steps) expect(step).toBeCloseTo(Math.round(step), PRECISION);
    }
  });

  it('gives a generic port no icon and a plate as narrow as its rate', () => {
    const port = placeOne({ ...FACING_DOWN, trade: { kind: 'generic' } }, { tagScale: 1.5 });
    expect(port.hasGlyph).toBe(false);
    expect(port.tag.width).toBeCloseTo(
      HEX_RADIUS * (1.5 * MARK.port.tagWidth + MARK.port.tagMargin),
      PRECISION,
    );
    expect(port.tag.height).toBeCloseTo(HEX_RADIUS * 1.5 * MARK.port.tagHeight, PRECISION);
    const generic: PortAnchor = { ...FACING_DOWN, trade: { kind: 'generic' } };
    const figure = traceDisc(FACING_DOWN.corners[0], 0.3);
    expect(placeOne(generic, { pieces: [figure] }).coin).not.toEqual(placeOne(generic).coin);
  });

  it('keeps the rate against its coin on each of its four sides', () => {
    const overlap = PORT_COIN_RADIUS + HEX_RADIUS * (MARK.port.rim - MARK.port.tagLap);
    const corridorAcross = [
      traceBox({ centre: { x: 0, y: -2.8 }, width: 9, height: 6 }),
      traceBox({ centre: { x: 0, y: 3.6 }, width: 9, height: 6 }),
    ];
    const below = placeOne(FACING_DOWN);
    const above = placeOne(
      { ...FACING_DOWN, outward: { x: 0, y: -1 } },
      {
        frame: { left: -5, top: -5, width: 10, height: 4.85 },
      },
    );
    const right = placeOne(FACING_DOWN, { controls: corridorAcross });
    const left = placeOne(FACING_DOWN, {
      controls: corridorAcross,
      frame: { left: -5, top: -5, width: 5.25, height: 10 },
    });
    expect([below, above, right, left].map(readSide)).toEqual(['below', 'above', 'right', 'left']);
    for (const port of [below, above, right, left])
      expect(measureGap(port)).toBeCloseTo(overlap, PRECISION);
  });

  it('drops the icon before anything else when the object does not fit its sea tile', () => {
    const wide = placeOne(WOOD, { keepsToItsTile: true });
    const narrow = placeOne(WOOD, { keepsToItsTile: true, tagScale: 2.2 });
    expect([wide.hasGlyph, narrow.hasGlyph]).toEqual([true, false]);
    for (const port of [wide, narrow])
      for (const part of [traceTag(port), traceCoin(port)])
        expect(measureSpill(part, traceTile(WOOD.sea))).toBe(0);
    expect(placeOne(WOOD, { tagScale: 2.2 }).hasGlyph).toBe(true);
  });

  it('steps aside whole from a piece on a corner it serves, never touching the rate', () => {
    const free = placeOne(FACING_DOWN);
    for (const corner of FACING_DOWN.corners) {
      const figure = traceDisc(corner, 0.3);
      const moved = placeOne(FACING_DOWN, { pieces: [figure] });
      expect(moved.coin).not.toEqual(free.coin);
      expect(measureClash(traceTag(moved), figure)).toBe(0);
      expect(measureClash(traceCoin(moved), figure)).toBe(0);
      expect(measureGap(moved)).toBeCloseTo(measureGap(free), PRECISION);
    }
  });

  it('lets a piece touch the coin, not the rate, when nothing else is possible', () => {
    const figure = traceBox({ centre: { x: 0, y: 0.45 }, width: 4, height: 0.6 });
    const port = placeOne(FACING_DOWN, { pieces: [figure] });
    expect(measureClash(traceTag(port), figure)).toBe(0);
    expect(measureClash(traceCoin(port), figure)).toBeGreaterThan(0);
  });

  it('keeps clear of the land, the dots, its own wakes, the controls and the frame', () => {
    const land = { x: 0, y: 0 };
    const other = {
      ...FACING_DOWN,
      tile: 2,
      corners: [WOOD.corners[0], { x: -1, y: 0.3 }],
    } as const;
    const control = traceBox({ centre: { x: -1.2, y: 1.2 }, width: 1, height: 0.5 });
    const frame = { left: -1.6, top: -1, width: 3, height: 2.6 };
    const room = { frame, landCentres: [land], controls: [control] };
    const [port] = standPorts([WOOD, other], { ...OPEN_SEA, ...room });
    if (port === undefined) throw new Error('no port');
    const dots = [...WOOD.corners, ...other.corners].map(traceCornerDot);
    for (const part of [traceTag(port), traceCoin(port)]) {
      for (const shape of [traceTile(land), control, ...dots])
        expect(measureClash(part, shape)).toBe(0);
      expect(measureSpill(part, traceFrame(frame))).toBe(0);
    }
    for (const wake of traceWakes(port)) expect(measureClash(traceTag(port), wake)).toBe(0);
  });

  it('never stands a port on one already placed', () => {
    const beside = {
      ...FACING_DOWN,
      corners: FACING_DOWN.corners.map(({ x, y }) => ({ x: x + 0.3, y })),
    };
    const [left, right] = beside.corners;
    if (left === undefined || right === undefined) throw new Error('no corner');
    const [first, second] = standPorts(
      [FACING_DOWN, { ...beside, corners: [left, right] }],
      OPEN_SEA,
    );
    if (first === undefined || second === undefined) throw new Error('no port');
    for (const part of [traceTag(second), traceCoin(second)])
      for (const taken of [traceTag(first), traceCoin(first)])
        expect(measureClash(part, taken)).toBe(0);
    expect(measureDistance(first.coin, second.coin)).toBeGreaterThan(PORT_COIN_RADIUS * 2);
  });
});

const partsOf = (port: PortLayout) => [traceTag(port), traceCoin(port)];

describe('standPorts where no place is free', () => {
  const LAND_ROW = [-1, 0, 1].map((across) => ({ x: across, y: 0.35 }));
  const CROWDED: Partial<PortRoom> = { landCentres: LAND_ROW, tokenRadius: 0 };
  const OFFSHORE = traceBox({ centre: { x: 0, y: 5.7 }, width: 20, height: 10 });
  const clashWithLand = (port: PortLayout) =>
    Math.max(
      ...partsOf(port).flatMap((part) =>
        LAND_ROW.map((land) => measureClash(part, traceTile(land))),
      ),
    );

  it('covers land rather than leave the frame or stand under a control', () => {
    const frame = { left: -5, top: -5, width: 10, height: 5.7 };
    const framed = placeOne(FACING_DOWN, { ...CROWDED, frame });
    const controlled = placeOne(FACING_DOWN, { ...CROWDED, controls: [OFFSHORE] });
    expect(clashWithLand(framed)).toBeGreaterThan(0);
    expect(clashWithLand(controlled)).toBeGreaterThan(0);
    for (const part of partsOf(framed)) expect(measureSpill(part, traceFrame(frame))).toBe(0);
    for (const part of partsOf(controlled)) expect(measureClash(part, OFFSHORE)).toBe(0);
  });

  it('covers land rather than another port', () => {
    const land = { x: 0, y: 0 };
    const channel = [-1, 1].map((across) =>
      traceBox({ centre: { x: across, y: 0 }, width: 1.1, height: 20 }),
    );
    const [first, second] = standPorts([FACING_DOWN, { ...FACING_DOWN, tile: 2 }], {
      ...OPEN_SEA,
      ...CROWDED,
      landCentres: [land],
      controls: channel,
    });
    if (first === undefined || second === undefined) throw new Error('no port');
    expect(measureClash(traceTag(second), traceTile(land))).toBeGreaterThan(0);
    for (const part of partsOf(second))
      for (const taken of partsOf(first)) expect(measureClash(part, taken)).toBe(0);
  });

  it('covers land rather than put its rate under a piece, but slips its coin under one', () => {
    const port = placeOne(FACING_DOWN, { ...CROWDED, pieces: [OFFSHORE] });
    expect(clashWithLand(port)).toBeGreaterThan(0);
    expect(measureClash(traceTag(port), OFFSHORE)).toBe(0);
    expect(measureClash(traceCoin(port), OFFSHORE)).toBeGreaterThan(0);
  });

  it('keeps the first of two places as good as each other', () => {
    const post = traceBox({ centre: { x: 0, y: 0.6 }, width: 0.1, height: 2 });
    const port = placeOne(FACING_DOWN, { ...CROWDED, controls: [post] });
    expect(clashWithLand(port)).toBeGreaterThan(0);
    expect(port.coin.x).toBeLessThan(0);
  });

  it('takes the stand listed first of two that cost the same, whichever side costs what', () => {
    const post = traceBox({ centre: { x: 0, y: 0.359375 }, width: 0.265625, height: 1.484375 });
    const [open, closed] = [8, 0.046875];
    const standBetween = (wallSide: 1 | -1) => {
      const wall = { x: wallSide * (closed + open / 2), y: 0 };
      return placeOne(
        { ...FACING_DOWN, trade: { kind: 'generic' } },
        {
          frame: {
            left: wallSide === 1 ? -closed : -open,
            top: -open,
            width: open + closed,
            height: open * 2,
          },
          controls: [traceBox({ centre: wall, width: open, height: open * 2 }), post],
        },
      );
    };
    expect(standBetween(-1).tag).toEqual(standBetween(1).tag);
    expect(standBetween(-1).coin).toEqual(standBetween(1).coin);
  });
});
