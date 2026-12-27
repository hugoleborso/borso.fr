import type { Point } from '@site/lib/board/board-geometry.core';
import type { PortAnchor } from '@site/lib/board/board-layout.core';
import {
  measurePortScale,
  measureSmallestFont,
  measureTokenRadius,
} from '@site/lib/board/board-legibility.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { measureClash } from '@site/lib/board/board-shape.utils';
import { measureNearestBerth, traceSign } from '@site/lib/board/board-port.utils';
import { describe, expect, it } from 'vitest';
import { makeFixtureSettings } from './board-fixtures.core';
import { outlinePieces } from './board-obstacles.core';
import {
  CONTROL_KEEP_OUT_PIXELS,
  countHidden,
  frameOpening,
  measureControlKeepOuts,
  NARROWEST_WIDE_BOARD_PIXELS,
  openBoard,
  openLayout,
} from './board-opening.core';
import { composeOpening } from './board-opening.test-utils';

const BOUNDS = { left: 0, top: 0, width: 4, height: 2 };
const VIEWPORT = { left: 0, top: 0, width: 400, height: 200 };
const PRECISION = 9;

// @FollowsBlueprint test-pure-unit
describe('measureControlKeepOuts', () => {
  it.each([
    ['phone', 400],
    ['wide', NARROWEST_WIDE_BOARD_PIXELS],
  ] as const)(
    'names in board units the corners the strip and the spectators cover on a %s',
    (table, width) => {
      const opened = { left: 3, top: 5, width: 4, height: 2 };
      const pixelsPerUnit = width / opened.width;
      const viewport = { ...VIEWPORT, width, height: width / 2 };
      const zones = measureControlKeepOuts(opened, viewport);
      const [menu, dice, spectators] = zones;
      expect([menu?.left, menu?.top]).toEqual([3, 5]);
      expect(dice?.right).toBeCloseTo(7, PRECISION);
      expect(dice?.top).toBeCloseTo(5, PRECISION);
      expect(spectators?.left).toBeCloseTo(3, PRECISION);
      expect(spectators?.bottom).toBeCloseTo(7, PRECISION);
      const sizes = Object.values(CONTROL_KEEP_OUT_PIXELS[table]);
      expect(zones).toHaveLength(sizes.length);
      for (const [index, size] of sizes.entries()) {
        const zone = zones[index];
        if (zone === undefined) throw new Error(`no zone ${index}`);
        expect(zone.right - zone.left).toBeCloseTo(size.width / pixelsPerUnit, PRECISION);
        expect(zone.bottom - zone.top).toBeCloseTo(size.height / pixelsPerUnit, PRECISION);
      }
    },
  );

  it('keeps the sizes of a phone up to the narrowest wide board', () => {
    const below = { ...VIEWPORT, width: NARROWEST_WIDE_BOARD_PIXELS - 1, height: 1000 };
    const [menu] = measureControlKeepOuts({ ...BOUNDS, height: 6 }, below);
    const { phone } = CONTROL_KEEP_OUT_PIXELS;
    if (menu === undefined) throw new Error('no menu');
    expect((menu.right - menu.left) / (menu.bottom - menu.top)).toBeCloseTo(
      phone.menu.width / phone.menu.height,
      PRECISION,
    );
  });
});

const numbers = (centres: readonly Point[]) => ({ size: 'base', centres, mark: 'number' }) as const;
const portsAt = (centres: readonly Point[]) => ({ size: 'base', centres, mark: 'port' }) as const;

describe('countHidden', () => {
  const edge = CONTROL_KEEP_OUT_PIXELS.phone.menu.width / 100;
  const tokenRadius = measureTokenRadius('base', measureSmallestFont(100));
  const berth = measureNearestBerth(measurePortScale('base', measureSmallestFont(100)));

  it('counts a number as hidden as soon as its token reaches under a control', () => {
    const beside = { x: edge + tokenRadius + 0.01, y: 0.35 };
    const under = { x: edge + tokenRadius - 0.01, y: 0.35 };
    expect(countHidden(BOUNDS, numbers([beside]), VIEWPORT)).toBe(0);
    expect(countHidden(BOUNDS, numbers([beside, under, under]), VIEWPORT)).toBe(2);
  });

  it('counts a port as hidden as soon as its sign has no room to moor beside a control', () => {
    const beside = { x: 2, y: 0.49 + berth + 0.01 };
    const under = { x: 2, y: 0.49 + berth - 0.01 };
    expect(berth).toBeGreaterThan(tokenRadius);
    expect(countHidden(BOUNDS, portsAt([beside]), VIEWPORT)).toBe(0);
    expect(countHidden(BOUNDS, portsAt([beside, under]), VIEWPORT)).toBe(1);
  });

  it('counts a mark as hidden as soon as it leaves the frame, by any of its four sides', () => {
    const room = tokenRadius;
    expect(countHidden(BOUNDS, numbers([{ x: room, y: 1 }]), VIEWPORT)).toBe(0);
    const roomy = { left: -4, top: -4, width: 8, height: 8 };
    const square = { ...VIEWPORT, width: 800, height: 800 };
    for (const [x, y] of [
      [-4 + room, 0],
      [4 - room, 0],
      [0, -4 + room],
      [0, 4 - room],
    ] as const) {
      const inside = { x: x * 0.999, y: y * 0.999 };
      const outside = { x: x * 1.001, y: y * 1.001 };
      expect(countHidden(roomy, numbers([inside]), square)).toBe(0);
      expect(countHidden(roomy, numbers([outside]), square)).toBe(1);
    }
  });
});

const NO_PORTS: readonly PortAnchor[] = [];
const layOut = (landCentres: readonly Point[], ports = NO_PORTS) => ({
  size: 'base' as const,
  bounds: BOUNDS,
  landCentres,
  ports,
});

const makePort = (sea: Point): PortAnchor => ({
  tile: 1,
  trade: { kind: 'generic' },
  corners: [sea, sea],
  sea,
  outward: { x: 0, y: 1 },
});

describe('frameOpening', () => {
  it('centres the whole board at its widest while no control covers a number', () => {
    const tall = { ...VIEWPORT, height: 400 };
    expect(frameOpening(layOut([{ x: 2, y: 1 }]), VIEWPORT)).toEqual(BOUNDS);
    expect(frameOpening(layOut([{ x: 2, y: 1 }]), tall)).toEqual({ ...BOUNDS, top: -1, height: 4 });
    const wide = { ...VIEWPORT, width: 800 };
    expect(frameOpening(layOut([{ x: 2, y: 1 }]), wide)).toEqual({ ...BOUNDS, left: -2, width: 8 });
  });

  it('slides the board where the frame has room, by the shortest way, before it shrinks it', () => {
    const roomy = { ...VIEWPORT, height: 300 };
    const underMenu = [{ x: 0.7, y: 0.15 }];
    const opened = frameOpening(layOut(underMenu), roomy);
    expect(opened.width).toBe(4);
    expect(opened.top).toBeLessThan(-0.5);
    expect(opened.top).toBeGreaterThan(-1);
    expect(countHidden(opened, numbers(underMenu), roomy)).toBe(0);
  });

  it('leaves the board in the middle of a frame that holds no control', () => {
    const roomy = { ...VIEWPORT, height: 300 };
    const covered = layOut([{ x: 0.7, y: 0.15 }], [makePort({ x: 0.7, y: 0.15 })]);
    expect(frameOpening(covered, roomy, false)).toEqual({ ...BOUNDS, top: -0.5, height: 3 });
    expect(frameOpening(covered, roomy)).not.toEqual(frameOpening(covered, roomy, false));
  });

  it('shrinks the board a little when sliding it is not enough, and no more than it needs', () => {
    const edge = [{ x: 0.7, y: 0.65 }];
    const opened = frameOpening(layOut(edge), VIEWPORT);
    expect(countHidden(BOUNDS, numbers(edge), VIEWPORT)).toBe(1);
    expect(opened.width).toBeGreaterThan(4);
    expect(opened.width).toBeLessThanOrEqual(4 / 0.9);
    expect(countHidden(opened, numbers(edge), VIEWPORT)).toBe(0);
    expect(opened.width / opened.height).toBeCloseTo(BOUNDS.width / BOUNDS.height, PRECISION);
  });

  it('takes the opening that hides the fewest numbers when none shows them all', () => {
    const beyondEveryFrame = { x: -9, y: -9 };
    const both = [beyondEveryFrame, { x: 0.7, y: 0.65 }];
    const opened = frameOpening(layOut(both), VIEWPORT);
    expect(countHidden(BOUNDS, numbers(both), VIEWPORT)).toBe(2);
    expect(countHidden(opened, numbers(both), VIEWPORT)).toBe(1);
    expect(frameOpening(layOut([beyondEveryFrame]), VIEWPORT)).toEqual(BOUNDS);
  });

  it('uncovers the numbers first, then the sea tiles of the ports', () => {
    const roomy = { ...VIEWPORT, height: 300 };
    const sea = { x: 0.7, y: 0.15 };
    const opened = frameOpening(layOut([], [makePort(sea)]), roomy);
    expect(opened.top).toBeLessThan(-0.5);
    expect(countHidden(opened, portsAt([sea]), roomy)).toBe(0);
    const number = { x: -1.6, y: 2 };
    const far = { x: 0.7, y: -0.6 };
    const uncovered = frameOpening(layOut([], [makePort(far), makePort(far)]), roomy);
    expect(countHidden(uncovered, portsAt([far]), roomy)).toBe(0);
    const torn = frameOpening(layOut([number], [makePort(far), makePort(far)]), roomy);
    expect(countHidden(torn, numbers([number]), roomy)).toBe(0);
    expect(countHidden(torn, portsAt([far]), roomy)).toBe(1);
  });
});

describe('openBoard', () => {
  const scene = composeOpening(makeFixtureSettings('base'), 'start');

  it('draws the whole board, its ports at their own size, until its frame has a size', () => {
    const unmeasured = openBoard(scene, null);
    expect(unmeasured.opened).toEqual(scene.layout.bounds);
    expect(unmeasured.smallestFont).toBe(0);
    expect(openLayout(scene.layout, null).controls).toEqual([]);
    expect(openLayout(scene.layout, VIEWPORT).controls).not.toEqual([]);
    expect(openLayout(scene.layout, VIEWPORT, false).controls).toEqual([]);
    expect(unmeasured.ports).toHaveLength(scene.layout.ports.length);
    expect(unmeasured.ports.every((port) => port.scale === MARK.port.scale.base)).toBe(true);
    expect(openBoard(scene, { ...VIEWPORT, height: 0 })).toEqual(unmeasured);
  });

  it('frames the board and sizes its text once its frame has a size', () => {
    const tall = { ...VIEWPORT, height: 600 };
    const measured = openBoard(scene, tall);
    expect(measured.opened).toEqual(frameOpening(scene.layout, tall));
    expect(measured.opened).not.toEqual(scene.layout.bounds);
    expect(measured.smallestFont).toBeGreaterThan(0);
    expect(measured.tokenRadius).toBe(measureTokenRadius('base', measured.smallestFont));
  });

  it('keeps each sign off the pieces drawn on the board', () => {
    const frame = { left: 0, top: 0, width: 374, height: 589 };
    const [free] = openBoard(scene, frame).ports;
    if (free === undefined) throw new Error('no port');
    const sign = traceSign(free);
    const middle = { x: (sign.left + sign.right) / 2, y: (sign.top + sign.bottom) / 2 };
    const merchant = { at: middle, paint: { body: '', ink: '', fill: '', edge: '' } };
    const covered = { ...scene, merchant };
    const [moved] = openBoard(covered, frame).ports;
    const [coin] = outlinePieces({
      ...covered,
      figures: { roads: [], standing: [], blockers: [] },
    });
    if (moved === undefined || coin === undefined) throw new Error('no port');
    expect(moved.sign).not.toEqual(free.sign);
    expect(measureClash(traceSign(moved), coin)).toBe(0);
  });
});
