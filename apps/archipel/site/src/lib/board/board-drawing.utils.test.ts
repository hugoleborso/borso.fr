import { describe, expect, it } from 'vitest';
import {
  describeBuilding,
  describeShipDeck,
  describeShipHull,
  describeWake,
  formatHex,
  formatPoints,
  listGlyphSpots,
  placeUnitPoints,
  readGlyphConcept,
  readPortLook,
  readPortRate,
  readTileGradientId,
  roundForSvg,
  toneColour,
} from './board-drawing.utils';

const PRECISION = 9;

// @FollowsBlueprint test-pure-unit
describe('formatting for SVG', () => {
  it('rounds to three decimals and joins points the way an SVG polygon reads them', () => {
    expect(roundForSvg(1.23456)).toBe(1.235);
    expect(
      formatPoints([
        { x: 0, y: 1 },
        { x: 2.5, y: -1 },
      ]),
    ).toBe('0,1 2.5,-1');
    expect(formatHex({ x: 0, y: 0 }, 1).split(' ')).toHaveLength(6);
    expect(placeUnitPoints([{ x: 1, y: -1 }], { x: 10, y: 10 }, 2)).toBe('12,8');
  });

  it('shades a colour toward black and lights it toward white', () => {
    expect(toneColour('red', -0.25)).toBe('color-mix(in srgb, red, black 25%)');
    expect(toneColour('red', 0.4)).toBe('color-mix(in srgb, red, white 40%)');
    expect(toneColour('red', 0)).toBe('color-mix(in srgb, red, white 0%)');
  });
});

describe('tile glyphs', () => {
  it('stamps a glyph on every painted tile and none on the sea or a hidden tile', () => {
    expect(readGlyphConcept('wood')).toBe('resource.wood');
    expect(readGlyphConcept('gold')).toBe('marker.gold-field');
    expect([readGlyphConcept('sea'), readGlyphConcept('hidden')]).toEqual([null, null]);
  });

  it('spreads three glyphs around the number token', () => {
    const [top, right, left] = listGlyphSpots({ x: 0, y: 0 }, 1);
    expect(top?.at.y).toBeCloseTo(-0.5, PRECISION);
    expect(right?.at.x).toBeGreaterThan(0);
    expect(left?.at.x).toBeLessThan(0);
    expect([top?.degrees, right?.degrees, left?.degrees]).toEqual([0, 10, -10]);
    expect(formatPoints(listGlyphSpots({ x: 1, y: 2 }, 3).map((spot) => spot.at))).toBe(
      '1,0.5 2.455,2.84 -0.455,2.84',
    );
  });
});

describe('describeBuilding', () => {
  it('draws a settlement as one house of four faces, front last', () => {
    const settlement = describeBuilding('settlement');
    expect(settlement.faces).toHaveLength(4);
    expect(settlement.faces.at(-1)?.points).toHaveLength(5);
    expect(settlement.shadow).toHaveLength(7);
    expect(settlement.faces.map((face) => formatPoints(face.points))).toEqual([
      '0.66,0.5 0.66,0.78 0.74,-0.08 0.74,-0.36',
      '-0.66,0.5 0,0.16 0.08,-0.7 -0.58,-0.36',
      '0,0.16 0.66,0.5 0.74,-0.36 0.08,-0.7',
      '-0.66,0.78 -0.66,0.5 0,0.16 0.66,0.5 0.66,0.78',
    ]);
  });

  it('draws a city as a hall and a tower that rises above it', () => {
    const city = describeBuilding('city');
    expect(city.faces.map((face) => formatPoints(face.points))).toEqual([
      '0,0.62 0,0.82 0.08,0.12 0.08,-0.08',
      '-1,0.62 -0.5,0.38 -0.42,-0.32 -0.92,-0.08',
      '-0.5,0.38 0,0.62 0.08,-0.08 -0.42,-0.32',
      '-1,0.82 -1,0.62 -0.5,0.38 0,0.62 0,0.82',
      '0.72,0.82 0.72,0.08 0.8,-0.52 0.8,0.22',
      '0,0.82 0,0.08 0.72,0.08 0.72,0.82',
      '0.08,-0.52 0.8,-0.52 0.4,-0.72',
      '0,0.08 0.08,-0.52 0.4,-0.72',
      '0.72,0.08 0.8,-0.52 0.4,-0.72',
      '0,0.08 0.72,0.08 0.4,-0.72',
    ]);
    const highest = Math.min(...city.faces.flatMap((face) => face.points.map((point) => point.y)));
    const settlementHighest = Math.min(
      ...describeBuilding('settlement').faces.flatMap((face) =>
        face.points.map((point) => point.y),
      ),
    );
    expect(highest).toBeLessThan(settlementHighest);
  });
});

describe('ships and wakes', () => {
  it('draws a closed hull shifted by its shadow offset and a closed deck', () => {
    expect(describeShipHull(1, { x: 0, y: 0 })).toBe(
      'M-1 0 Q-0.55 -0.42 0.45 -0.34 L1.02 0 L0.45 0.34 Q-0.55 0.42 -1 0 Z',
    );
    expect(describeShipHull(2, { x: 1, y: 3 })).toBe(
      'M-1 3 Q-0.1 2.16 1.9 2.32 L3.04 3 L1.9 3.68 Q-0.1 3.84 -1 3 Z',
    );
    expect(describeShipDeck(1)).toMatch(/^M-0.74 0 .* Z$/);
  });

  it('bends a wake from the coin to a corner on the side it is told', () => {
    const coin = { x: 0, y: 1 };
    const corner = { x: 0, y: 0 };
    const outward = { x: 0, y: 1 };
    const left = describeWake(coin, corner, outward, { side: 1, radius: 1 });
    const right = describeWake(coin, corner, outward, { side: -1, radius: 1 });
    expect(left).toBe('M0 0.94 Q0.1 0.5 0 0');
    expect(right).toBe('M0 0.94 Q-0.1 0.5 0 0');
    const slanted = describeWake(
      { x: 1, y: 3 },
      { x: 2, y: 5 },
      { x: 0.6, y: 0.8 },
      { side: -1, radius: 2 },
    );
    expect(slanted).toBe('M1.06 3.12 Q1.34 4.12 2 5');
  });

  it('paints a resource port in its resource and a generic port in none', () => {
    expect(readPortLook({ kind: 'resource', resource: 'brick' })).toBe('brick');
    expect(readPortLook({ kind: 'generic' })).toBeNull();
    expect([
      readPortRate({ kind: 'resource', resource: 'ore' }),
      readPortRate({ kind: 'generic' }),
    ]).toEqual([2, 3]);
    expect(readTileGradientId('wool')).toBe('board-tile-wool');
  });
});
