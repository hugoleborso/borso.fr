import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import { SEEN_DEPTH } from '@site/lib/board/board-tilt.utils';
import { outlineFigure } from '@site/lib/board/figure-atlas.core';
import { describe, expect, it } from 'vitest';
import type { PlacedFigure } from './board-figures.core';
import { anchorPirate, outlinePieces } from './board-obstacles.core';

const START = { key: 'a', colour: 'red', isPlanned: false } as const;
const NO_FIGURES = { roads: [], standing: [], blockers: [] };
const PIRATE: PlacedFigure<'pirate'> = {
  ...START,
  address: { kind: 'tile', tile: 1 },
  sprite: 'pirate',
  colour: null,
  at: { x: 5, y: 2 },
};
const PRECISION = 9;

// @FollowsBlueprint test-pure-unit
describe('outlinePieces', () => {
  it('outlines each road, standing piece and robber as it is drawn, roof included, and leaves the pirate out', () => {
    const defender: PlacedFigure<'idle-defender'> = {
      ...START,
      address: { kind: 'vertex', vertex: 1 },
      sprite: 'idle-defender',
      at: { x: 1, y: 2 },
    };
    const road: PlacedFigure<'road-upright'> = {
      ...START,
      address: { kind: 'edge', edge: 1 },
      sprite: 'road-upright',
      at: { x: 3, y: 2 },
    };
    const robber: PlacedFigure<'blocker'> = {
      ...START,
      address: { kind: 'tile', tile: 2 },
      sprite: 'blocker',
      colour: null,
      at: { x: 7, y: 2 },
    };
    const outlines = outlinePieces({
      figures: { roads: [road], standing: [defender], blockers: [robber, PIRATE] },
      merchant: null,
    });
    expect(outlines).toEqual(
      [road, defender, robber].map((figure) => outlineFigure(figure.sprite, figure.at)),
    );
  });

  it('outlines the merchant around its coin and its rim', () => {
    const paint = { body: '', ink: '', fill: '', edge: '' };
    const [outline] = outlinePieces({
      figures: NO_FIGURES,
      merchant: { at: { x: 1, y: 1 }, paint },
    });
    expect(outline?.right).toBeCloseTo(1 + HEX_RADIUS * 0.24, PRECISION);
    expect(outline?.top).toBeCloseTo(1 - HEX_RADIUS * 0.24 * SEEN_DEPTH, PRECISION);
  });
});

describe('anchorPirate', () => {
  it('names the tile the pirate stands on with its outline, and nothing for a robber', () => {
    const robber = { ...PIRATE, sprite: 'blocker' } as const;
    expect(anchorPirate({ blockers: [robber, PIRATE] })).toEqual({
      tile: 1,
      outline: outlineFigure('pirate', PIRATE.at),
    });
    expect(anchorPirate({ blockers: [robber] })).toBeNull();
    const adrift = { ...PIRATE, address: { kind: 'edge', edge: 1 } } as const;
    expect(anchorPirate({ blockers: [adrift] })).toBeNull();
  });
});
