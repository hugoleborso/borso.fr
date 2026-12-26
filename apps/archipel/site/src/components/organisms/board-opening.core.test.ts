import type { Point } from '@site/lib/board/board-geometry.core';
import type { PortAnchor } from '@site/lib/board/board-layout.core';
import { measureSmallestFont, measureTokenRadius } from '@site/lib/board/board-legibility.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { measureClash } from '@site/lib/board/board-shape.utils';
import { traceSign } from '@site/lib/board/board-port.utils';
import { describe, expect, it } from 'vitest';
import { makeFixtureSettings } from './board-fixtures.core';
import { outlinePieces } from './board-obstacles.core';
import {
  CONTROL_KEEP_OUT_PIXELS,
  countHidden,
  frameOpening,
  measureControlKeepOuts,
  openBoard,
  openLayout,
} from './board-opening.core';
import { composeOpening } from './board-opening.test-utils';

const BOUNDS = { left: 0, top: 0, width: 4, height: 2 };
const VIEWPORT = { left: 0, top: 0, width: 400, height: 200 };
const PRECISION = 9;

// @FollowsBlueprint test-pure-unit
describe('measureControlKeepOuts', () => {
  it('names in board units the corners the menu, the dice, the action button and the spectators cover', () => {
    const opened = { left: 3, top: 5, width: 4, height: 2 };
    const zones = measureControlKeepOuts(opened, VIEWPORT);
    expect(zones).toHaveLength(4);
    const [menu, dice, action, spectators] = zones;
    expect([menu?.left, menu?.top]).toEqual([3, 5]);
    expect(dice?.right).toBeCloseTo(7, PRECISION);
    expect(dice?.top).toBeCloseTo(5, PRECISION);
    expect(action?.right).toBeCloseTo(7, PRECISION);
    expect(action?.bottom).toBeCloseTo(7, PRECISION);
    expect(spectators?.left).toBeCloseTo(3, PRECISION);
    expect(spectators?.bottom).toBeCloseTo(7, PRECISION);
    for (const [index, size] of Object.values(CONTROL_KEEP_OUT_PIXELS).entries()) {
      const zone = zones[index];
      if (zone === undefined) throw new Error(`no zone ${index}`);
      expect(zone.right - zone.left).toBeCloseTo(size.width / 100, PRECISION);
      expect(zone.bottom - zone.top).toBeCloseTo(size.height / 100, PRECISION);
    }
  });
});

describe('countHidden', () => {
  it('counts a number as hidden as soon as its token reaches under a control', () => {
    const edge = CONTROL_KEEP_OUT_PIXELS.menu.width / 100;
    const radius = measureTokenRadius('base', measureSmallestFont(100));
    const beside = { x: edge + radius + 0.01, y: 0.3 };
    const under = { x: edge + radius - 0.01, y: 0.3 };
    expect(countHidden(BOUNDS, { size: 'base', centres: [beside] }, VIEWPORT)).toBe(0);
    expect(countHidden(BOUNDS, { size: 'base', centres: [beside, under, under] }, VIEWPORT)).toBe(
      2,
    );
  });
});

const NO_PORTS: readonly PortAnchor[] = [];
const layOut = (landCentres: readonly Point[], ports = NO_PORTS) => ({
  size: 'base' as const,
  bounds: BOUNDS,
  landCentres,
  ports,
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
    const underMenu = [{ x: 0.2, y: 0.2 }];
    const opened = frameOpening(layOut(underMenu), roomy);
    expect(opened.width).toBe(4);
    expect(opened.top).toBeLessThan(-0.5);
    expect(opened.top).toBeGreaterThan(-1);
    expect(countHidden(opened, { size: 'base', centres: underMenu }, roomy)).toBe(0);
  });

  it('shrinks the board a little when sliding it is not enough, and no more than it needs', () => {
    const edge = [{ x: 0.7, y: 0.5 }];
    const opened = frameOpening(layOut(edge), VIEWPORT);
    expect(countHidden(BOUNDS, { size: 'base', centres: edge }, VIEWPORT)).toBe(1);
    expect(opened.width).toBeGreaterThan(4);
    expect(opened.width).toBeLessThanOrEqual(4 / 0.9);
    expect(countHidden(opened, { size: 'base', centres: edge }, VIEWPORT)).toBe(0);
    expect(opened.width / opened.height).toBeCloseTo(BOUNDS.width / BOUNDS.height, PRECISION);
  });

  it('takes the opening that hides the fewest numbers when none shows them all', () => {
    const corners = [
      { x: 0.1, y: 0.1 },
      { x: 3.9, y: 0.1 },
      { x: 0.7, y: 0.5 },
    ];
    const opened = frameOpening(layOut(corners), VIEWPORT);
    expect(countHidden(BOUNDS, { size: 'base', centres: corners }, VIEWPORT)).toBe(3);
    expect(countHidden(opened, { size: 'base', centres: corners }, VIEWPORT)).toBe(2);
    expect(frameOpening(layOut(corners.slice(0, 2)), VIEWPORT)).toEqual(BOUNDS);
  });

  it('uncovers the numbers first, then the sea tiles of the ports', () => {
    const roomy = { ...VIEWPORT, height: 300 };
    const sea = { x: 0.2, y: 0.2 };
    const port: PortAnchor = {
      tile: 1,
      trade: { kind: 'generic' },
      corners: [sea, sea],
      sea,
      outward: { x: 0, y: 1 },
    };
    const opened = frameOpening(layOut([], [port]), roomy);
    expect(opened.top).toBeLessThan(-0.5);
    expect(countHidden(opened, { size: 'base', centres: [sea] }, roomy)).toBe(0);
    const number = { x: 3.9, y: 1.9 };
    const torn = frameOpening(layOut([number], [port, port]), roomy);
    expect(countHidden(torn, { size: 'base', centres: [number] }, roomy)).toBe(0);
    expect(countHidden(torn, { size: 'base', centres: [sea] }, roomy)).toBe(1);
  });
});

describe('openBoard', () => {
  const scene = composeOpening(makeFixtureSettings('base'), 'start');

  it('draws the whole board, its ports at their own size, until its frame has a size', () => {
    const unmeasured = openBoard(scene, null);
    expect(unmeasured.opened).toEqual(scene.layout.bounds);
    expect(unmeasured.smallestFont).toBe(0);
    expect(openLayout(scene.layout, null).controls).toEqual([]);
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
