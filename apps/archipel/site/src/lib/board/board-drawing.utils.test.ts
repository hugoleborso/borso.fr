import { describe, expect, it } from 'vitest';
import {
  formatAroundDiscs,
  formatDiscSide,
  formatHex,
  formatLift,
  formatLitEdges,
  formatPoints,
  formatVeil,
  formatWalls,
  readPortRate,
  roundForSvg,
  toneColour,
} from './board-drawing.utils';

import { HEX_RADIUS } from './board-geometry.core';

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
      `${COVER}M1.5 3a0.5 0.464 0 1 0 1 0a0.5 0.464 0 1 0 -1 0Z`,
    );
  });

  it('lifts a tile and grows it around its own centre', () => {
    expect(formatLift({ x: 2, y: 4 }, 0.1, 1.5)).toBe('translate(-1 -2.1) scale(1.5)');
  });
});

describe('the thickness of what lies on the board', () => {
  const HEX = [
    { x: 0, y: -2 },
    { x: 2, y: -1 },
    { x: 2, y: 1 },
    { x: 0, y: 2 },
    { x: -2, y: 1 },
    { x: -2, y: -1 },
  ];

  it('drops a wall from each of the two edges of a tile that face the eye', () => {
    expect(formatWalls(HEX, 0.5)).toEqual({
      left: '-2,1 0,2 0,2.5 -2,1.5',
      right: '0,2 2,1 2,1.5 0,2.5',
    });
  });

  it('lights the edges of a tile that face the light, from the lower left to the upper right', () => {
    expect(formatLitEdges(HEX)).toBe('-2,1 -2,-1 0,-2 2,-1');
  });

  it('drops the side of a disc from its near half', () => {
    expect(formatDiscSide({ x: 2, y: 3 }, 0.5, 0.25)).toBe(
      'M1.5 3v0.25a0.5 0.464 0 0 0 1 0v-0.25Z',
    );
  });
});

describe('ports', () => {
  it('trades two for one at a resource port and three for one at a generic one', () => {
    expect([
      readPortRate({ kind: 'resource', resource: 'ore' }),
      readPortRate({ kind: 'generic' }),
    ]).toEqual([2, 3]);
  });
});
