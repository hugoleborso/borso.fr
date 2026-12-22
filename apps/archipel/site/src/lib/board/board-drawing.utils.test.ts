import { describe, expect, it } from 'vitest';
import {
  describeWake,
  formatAroundDiscs,
  formatHex,
  formatLift,
  formatPoints,
  formatVeil,
  listGlyphSpots,
  readGlyphConcept,
  readPortLook,
  readPortRate,
  readTileGradientId,
  roundForSvg,
  toneColour,
} from './board-drawing.utils';

import { HEX_RADIUS } from './board-geometry.core';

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
  });

  it('shades a colour toward black and lights it toward white', () => {
    expect(toneColour('red', -0.25)).toBe('color-mix(in srgb, red, black 25%)');
    expect(toneColour('red', 0.4)).toBe('color-mix(in srgb, red, white 40%)');
    expect(toneColour('red', 0)).toBe('color-mix(in srgb, red, white 0%)');
  });
});

describe('board-wide outlines', () => {
  const COVER = 'M-50 -50H50V50H-50Z';

  it('covers the whole board with the veil, less one hexagon per lit tile', () => {
    expect(formatVeil([])).toBe(COVER);
    const lit = formatVeil([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ]);
    expect(lit).toBe(
      `${COVER}M${formatHex({ x: 0, y: 0 }, HEX_RADIUS)}ZM${formatHex({ x: 1, y: 0 }, HEX_RADIUS)}Z`,
    );
  });

  it('covers the whole board less one round hole per number token', () => {
    expect(formatAroundDiscs([], 1)).toBe(COVER);
    expect(formatAroundDiscs([{ x: 2, y: 3 }], 0.5)).toBe(
      `${COVER}M1.5 3a0.5 0.5 0 1 0 1 0a0.5 0.5 0 1 0 -1 0Z`,
    );
  });

  it('lifts a tile and grows it around its own centre', () => {
    expect(formatLift({ x: 2, y: 4 }, 0.1, 1.5)).toBe('translate(-1 -2.1) scale(1.5)');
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

describe('ports', () => {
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
