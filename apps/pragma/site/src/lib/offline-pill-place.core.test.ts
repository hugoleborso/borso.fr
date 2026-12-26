import { describe, expect, it } from 'vitest';
import {
  type Box,
  isDrawn,
  PILL_GAP_PX,
  type PillExtent,
  placePill,
  type Size,
  type Surroundings,
} from './offline-pill-place.core';

const RIGHT = 284;
const LEFT = 184;
const HEADER: Box = { top: 0, bottom: 100, left: 0, right: 300 };
const TITLE: Box = { top: 20, bottom: 40, left: 16, right: 60 };
const FILTERS: Box = { top: 60, bottom: 80, left: 16, right: 60 };
const SIZES: Readonly<Record<PillExtent, Size>> = {
  whole: { width: RIGHT - LEFT, height: 24 },
  short: { width: 80, height: 24 },
  state: { width: 60, height: 24 },
  dot: { width: 8, height: 8 },
};

function box(top: number, bottom: number, left: number, right: number): Box {
  return { top, bottom, left, right };
}

function place(controls: readonly Box[], change: Partial<Surroundings> = {}) {
  const around = { place: HEADER, padding: 16, lines: [FILTERS, TITLE], controls, ...change };
  return placePill(SIZES, around);
}

const ON_TITLE = { extent: 'whole', top: 18, right: RIGHT } as const;
const ON_FILTERS = { extent: 'whole', top: 58, right: RIGHT } as const;

// @FollowsBlueprint test-pure-unit
describe('placePill', () => {
  it('centres the pill on the highest line of the header, at its right edge', () => {
    expect(place([])).toEqual(ON_TITLE);
  });

  it('takes the next line when a control or a text reaches into its room or its gap', () => {
    expect(place([box(20, 40, 0, LEFT + 1)])).toEqual(ON_FILTERS);
    expect(place([box(20, 40, 0, LEFT - PILL_GAP_PX + 1)])).toEqual(ON_FILTERS);
    expect(place([box(20, 40, RIGHT + PILL_GAP_PX - 1, 400)])).toEqual(ON_FILTERS);
    expect(place([], { lines: [{ ...TITLE, right: LEFT }, FILTERS] })).toEqual(ON_FILTERS);
  });

  it('keeps the line whose neighbours leave the gap, on every side', () => {
    expect(place([box(20, 40, 0, LEFT - PILL_GAP_PX)])).toEqual(ON_TITLE);
    expect(place([box(20, 40, RIGHT + PILL_GAP_PX, 400)])).toEqual(ON_TITLE);
    expect(place([box(0, 18, 0, 300), box(42, 90, 0, 300)])).toEqual(ON_TITLE);
  });

  it('stands before the nearest control when the right edge is taken on every line', () => {
    const farther = box(0, 100, 230, 240);
    const nearer = box(0, 100, 264, 284);
    const beforeBoth = { extent: 'whole', top: 18, right: 230 - PILL_GAP_PX };
    expect(place([farther, nearer])).toEqual(beforeBoth);
    expect(place([nearer, farther])).toEqual(beforeBoth);
    expect(place([nearer])).toEqual({ ...beforeBoth, right: 264 - PILL_GAP_PX });
  });

  it('prefers the free room nearest to the right edge', () => {
    const farther = box(0, 100, 130, 140);
    const nearer = box(0, 100, 264, 284);
    const lines = [{ ...TITLE, right: 17 }];
    const beforeNearer = { extent: 'whole', top: 18, right: 264 - PILL_GAP_PX };
    expect(place([farther, nearer], { lines })).toEqual(beforeNearer);
    expect(place([nearer, farther], { lines })).toEqual(beforeNearer);
  });

  it('says less only as room lacks, down to the dot in the middle of the margin', () => {
    const leaving = (free: number) => [box(0, 100, 0, RIGHT - PILL_GAP_PX - free)];
    expect(place(leaving(100)).extent).toBe('whole');
    expect(place(leaving(99))).toEqual({ extent: 'short', top: 18, right: RIGHT });
    expect(place(leaving(79))).toEqual({ extent: 'state', top: 18, right: RIGHT });
    expect(place(leaving(59))).toEqual({ extent: 'dot', top: 26, right: 296 });
  });

  it('never leaves the header, on any side', () => {
    const onLine = (centre: number, height = 100) =>
      place([], {
        place: { ...HEADER, bottom: height },
        lines: [{ ...TITLE, top: centre - 5, bottom: centre + 5 }],
      });
    expect(onLine(11).extent).toBe('dot');
    expect(onLine(12)).toMatchObject({ extent: 'whole', top: 0 });
    expect(onLine(88)).toMatchObject({ extent: 'whole', top: 76 });
    expect(onLine(89).extent).toBe('dot');
    expect(onLine(228, 900)).toMatchObject({ extent: 'whole', top: 216 });
    expect(onLine(229, 900).extent).toBe('dot');
    expect(place([], { place: { ...HEADER, right: 132 }, lines: [] }).extent).toBe('whole');
    expect(place([], { place: { ...HEADER, right: 131 }, lines: [] }).extent).toBe('short');
    expect(place([box(0, 100, 0, 284), box(0, 1, 500, 510)]).extent).toBe('dot');
  });

  it('keeps the margin of the header, or one of its own where the page has none', () => {
    expect(place([], { padding: 36 }).right).toBe(264);
    expect(place([], { padding: 0 }).right).toBe(RIGHT);
  });

  it('stands near the top of a page with no line of text', () => {
    expect(place([], { lines: [], place: { ...HEADER, top: 50, bottom: 500 } }).top).toBe(68);
  });
});

describe('isDrawn', () => {
  it('leaves out a box with no width or no height, as a text kept for a screen reader', () => {
    expect(isDrawn({ width: 2, height: 2 })).toBe(true);
    expect(isDrawn({ width: 1, height: 20 })).toBe(false);
    expect(isDrawn({ width: 20, height: 1 })).toBe(false);
  });
});
