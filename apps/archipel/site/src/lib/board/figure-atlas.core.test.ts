import { PAINT_NAMES } from '@site/styles/player-colours.utils';
import { describe, expect, it } from 'vitest';
import { HEX_RADIUS } from './board-geometry.core';
import { MARK } from './board-proportions.utils';
import { measureRise, SEEN_DEPTH } from './board-tilt.utils';
import { traceShape } from './board-shape.utils';
import {
  boxChosenDisc,
  boxClearOf,
  type AtlasCut,
  BODY_SHEET,
  cutFigureBody,
  cutFigureShadow,
  frameFigures,
  type FigureSprite,
  measureDisc,
  measureFigureReach,
  outlineFigure,
  readRoadSprite,
  SHADOW_SHEET,
  type SheetSize,
} from './figure-atlas.core';

const SPRITES: readonly FigureSprite[] = [
  'road-upright',
  'road-falling',
  'road-rising',
  'settlement',
  'city',
  'walled-city',
  'active-defender',
  'idle-defender',
  'ship',
];
const UNOWNED = ['blocker', 'pirate', 'port-ship'] as const;
const ORIGIN = { x: 0, y: 0 };
const PIXEL_DIGITS = 3;

function readCell(cut: AtlasCut): readonly [number, number, number, number] {
  const [left = 0, top = 0, width = 0, height = 0] = cut.viewBox.split(' ').map(Number);
  return [left, top, width, height];
}

function areTiled(
  cells: readonly (readonly [number, number, number, number])[],
  sheet: SheetSize,
): boolean {
  return cells.every(([left, top, width, height], index) => {
    const isInside = left + width <= sheet.width && top + height <= sheet.height;
    const areApart = cells
      .slice(index + 1)
      .every(
        ([otherLeft, otherTop, otherWidth, otherHeight]) =>
          left + width <= otherLeft ||
          otherLeft + otherWidth <= left ||
          top + height <= otherTop ||
          otherTop + otherHeight <= top,
      );
    return isInside && areApart;
  });
}

// @FollowsBlueprint test-pure-unit
describe('the figure atlas', () => {
  it('gives each figure in each colour a cell of its own inside the sheet', () => {
    const cells = SPRITES.flatMap((sprite) =>
      PAINT_NAMES.map((colour) => readCell(cutFigureBody(sprite, colour, ORIGIN))),
    );
    expect(cells).toHaveLength(54);
    const unowned = UNOWNED.map((sprite) => readCell(cutFigureBody(sprite, null, ORIGIN)));
    expect(areTiled([...cells, ...unowned], BODY_SHEET)).toBe(true);
  });

  it('gives each figure one shadow cell inside the sheet, whatever the colour', () => {
    const cells = [...SPRITES, ...UNOWNED].map((sprite) =>
      readCell(cutFigureShadow(sprite, ORIGIN)),
    );
    expect(areTiled(cells, SHADOW_SHEET)).toBe(true);
  });

  it('reads the colours in the order the sheet packs them', () => {
    const lefts = (['red', 'blue', 'orange', 'white', 'pink', 'black'] as const).map(
      (colour) => readCell(cutFigureBody('ship', colour, ORIGIN))[0],
    );
    expect(lefts).toEqual([0, 212, 424, 636, 848, 1060]);
  });

  it('sets the body and the shadow around the foot of the figure, at the scale of each sheet', () => {
    const body = cutFigureBody('settlement', 'blue', { x: 2, y: 3 });
    expect(body.viewBox).toBe('208 597 208 205');
    expect(body.x).toBeCloseTo(2 - 104 / 480, PIXEL_DIGITS);
    expect(body.y).toBeCloseTo(3 - 125 / 480, PIXEL_DIGITS);
    expect(body.width).toBeCloseTo(208 / 480, PIXEL_DIGITS);
    expect(body.height).toBeCloseTo(205 / 480, PIXEL_DIGITS);
    const shadow = cutFigureShadow('settlement', { x: 2, y: 3 });
    expect(shadow.viewBox).toBe('285 0 135 118');
    expect(shadow.x).toBeCloseTo(2 - 53 / 160, PIXEL_DIGITS);
    expect(shadow.y).toBeCloseTo(3 - 59 / 160, PIXEL_DIGITS);
    expect(shadow.width).toBeCloseTo(135 / 160, PIXEL_DIGITS);
    expect(shadow.height).toBeCloseTo(118 / 160, PIXEL_DIGITS);
  });

  it('grows a body and its shadow around the foot, from the same cell of the sheet', () => {
    const foot = { x: 2, y: 3 };
    for (const [drawn, doubled] of [
      [cutFigureBody('port-ship', null, foot), cutFigureBody('port-ship', null, foot, 2)],
      [cutFigureShadow('port-ship', foot), cutFigureShadow('port-ship', foot, 2)],
    ] as const) {
      expect(doubled.viewBox).toBe(drawn.viewBox);
      expect(doubled.x - 2).toBeCloseTo((drawn.x - 2) * 2, PIXEL_DIGITS);
      expect(doubled.y - 3).toBeCloseTo((drawn.y - 3) * 2, PIXEL_DIGITS);
      expect(doubled.width).toBeCloseTo(drawn.width * 2, PIXEL_DIGITS);
      expect(doubled.height).toBeCloseTo(drawn.height * 2, PIXEL_DIGITS);
    }
  });

  it('keeps every body around its foot, so no figure floats beside its spot', () => {
    for (const sprite of [...SPRITES, ...UNOWNED]) {
      const cut = cutFigureBody(sprite, null, ORIGIN);
      expect(cut.x).toBeLessThan(0);
      expect(cut.x + cut.width).toBeGreaterThan(0);
      expect(cut.y).toBeLessThan(0);
      expect(cut.y + cut.height).toBeGreaterThan(0);
    }
  });
});

describe('frameFigures', () => {
  it.each([
    { sprite: 'road-rising', side: 240, left: -120, top: -89 - 35.5 },
    { sprite: 'road-upright', side: 259, left: -35 - 94.5, top: -134 },
  ] as const)('centres $sprite in the square of its longer side', ({ sprite, side, left, top }) => {
    const [x, y, width, height] = frameFigures([{ sprite, at: ORIGIN }])
      .split(' ')
      .map(Number);
    expect(x).toBeCloseTo(left / 480, PIXEL_DIGITS);
    expect(y).toBeCloseTo(top / 480, PIXEL_DIGITS);
    expect([width, height]).toEqual([side / 480, side / 480]);
  });

  it('gives two joined roads a frame of two squares, so each keeps its size', () => {
    const step = { x: 0.5, y: 0 };
    const [x, y, width = 0, height = 0] = frameFigures([
      { sprite: 'road-rising', at: ORIGIN },
      { sprite: 'road-falling', at: step },
    ])
      .split(' ')
      .map(Number);
    expect(x).toBeCloseTo(-0.25, PIXEL_DIGITS);
    expect(y).toBeCloseTo((-89 - 35.5) / 480, PIXEL_DIGITS);
    expect(width).toBeCloseTo(1, PIXEL_DIGITS);
    expect(height).toBeCloseTo(0.5, PIXEL_DIGITS);
  });

  it('frames figures above one another by the lowest and the highest', () => {
    const [, y = 0, , height = 0] = frameFigures([
      { sprite: 'settlement', at: { x: 0, y: 1 } },
      { sprite: 'settlement', at: ORIGIN },
    ])
      .split(' ')
      .map(Number);
    expect(y).toBeCloseTo(-125 / 480, PIXEL_DIGITS);
    expect(height).toBeCloseTo(1 + 205 / 480, PIXEL_DIGITS);
  });
});

describe('outlineFigure', () => {
  it('cuts the empty corners of the picture off the box of a figure', () => {
    const { points } = outlineFigure('city', { x: 2, y: 3 });
    const cut = cutFigureBody('city', null, { x: 2, y: 3 });
    const right = cut.x + cut.width;
    const bottom = cut.y + cut.height;
    const expected = [
      [cut.x + 118 / 480, cut.y],
      [right - 58 / 480, cut.y],
      [right, cut.y + 58 / 480],
      [right, bottom - 127 / 480],
      [right - 127 / 480, bottom],
      [cut.x + 60 / 480, bottom],
      [cut.x, bottom - 60 / 480],
      [cut.x, cut.y + 118 / 480],
    ];
    expect(points).toHaveLength(expected.length);
    for (const [index, [x = 0, y = 0]] of expected.entries()) {
      expect(points[index]?.x).toBeCloseTo(x, PIXEL_DIGITS);
      expect(points[index]?.y).toBeCloseTo(y, PIXEL_DIGITS);
    }
  });
});

describe('boxChosenDisc', () => {
  it('boxes the disc under a chosen piece with its rim on top and its edge below', () => {
    const { rim, thickness } = MARK.disc;
    const { across, down } = measureDisc('city', true);
    const line = (HEX_RADIUS * rim) / 2;
    const box = traceShape(boxChosenDisc('city'));
    expect(box.right).toBeCloseTo(across + line, PIXEL_DIGITS);
    expect(box.left).toBeCloseTo(-across - line, PIXEL_DIGITS);
    expect(box.top).toBeCloseTo(-down - line, PIXEL_DIGITS);
    expect(box.bottom).toBeCloseTo(down + line + measureRise(HEX_RADIUS * thickness), PIXEL_DIGITS);
  });
});

describe('boxClearOf', () => {
  it('keeps the frame the same distance from every side of a piece', () => {
    const outline = outlineFigure('city', ORIGIN);
    const box = traceShape(boxClearOf('city'));
    const gaps = [
      outline.left - box.left,
      outline.top - box.top,
      box.right - outline.right,
      box.bottom - outline.bottom,
    ];
    for (const gap of gaps) expect(gap).toBeCloseTo(0.04, PIXEL_DIGITS);
  });
});

describe('measureFigureReach', () => {
  it('reaches as far around a corner as the largest piece that stands on one', () => {
    const reach = measureFigureReach();
    for (const sprite of SPRITES.slice(3, 8)) {
      const outline = outlineFigure(sprite, ORIGIN);
      expect(outline.left).toBeGreaterThanOrEqual(reach.left);
      expect(outline.right).toBeLessThanOrEqual(reach.right);
      expect(outline.top).toBeGreaterThanOrEqual(reach.top);
      expect(outline.bottom).toBeLessThanOrEqual(reach.bottom);
    }
  });

  it('reaches around the widest brass disc of a chosen piece, its rim and its edge included', () => {
    const reach = measureFigureReach();
    const { rim, thickness, radius } = MARK.disc;
    const { across, down } = measureDisc('walled-city', true);
    expect(across).toBeGreaterThan(HEX_RADIUS * radius['walled-city']);
    expect(down).toBeCloseTo(across * SEEN_DEPTH, PIXEL_DIGITS);
    expect(measureDisc('walled-city', false).across).toBe(HEX_RADIUS * radius['walled-city']);
    expect(reach.right).toBeCloseTo(across + (HEX_RADIUS * rim) / 2, PIXEL_DIGITS);
    expect(reach.left).toBeCloseTo(-across - (HEX_RADIUS * rim) / 2, PIXEL_DIGITS);
    expect(reach.top).toBeCloseTo(-down - (HEX_RADIUS * rim) / 2, PIXEL_DIGITS);
    expect(reach.bottom).toBeCloseTo(
      down + (HEX_RADIUS * rim) / 2 + measureRise(HEX_RADIUS * thickness),
      PIXEL_DIGITS,
    );
    expect(reach.bottom).toBeGreaterThan(outlineFigure('walled-city', ORIGIN).bottom + 0.04);
  });
});

describe('readRoadSprite', () => {
  it('picks the road that lies along its edge, whichever end the edge starts from', () => {
    expect([90, -90].map(readRoadSprite)).toEqual(['road-upright', 'road-upright']);
    expect([30, -150, 29.999999].map(readRoadSprite)).toEqual([
      'road-falling',
      'road-falling',
      'road-falling',
    ]);
    expect([150, -30, 150.000001].map(readRoadSprite)).toEqual([
      'road-rising',
      'road-rising',
      'road-rising',
    ]);
  });
});
