import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import { outlineFigure } from '@site/lib/board/figure-atlas.core';
import { describe, expect, it } from 'vitest';
import type { PlacedFigure } from './board-figures.core';
import { outlinePieces } from './board-obstacles.core';

const START = { key: 'a', colour: 'red', isPlanned: false } as const;
const NO_FIGURES = { roads: [], standing: [], blockers: [] };
const PRECISION = 9;

// @FollowsBlueprint test-pure-unit
describe('outlinePieces', () => {
  it('outlines each road, standing piece and blocker as it is drawn, roof included', () => {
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
    const pirate: PlacedFigure<'pirate'> = {
      ...START,
      address: { kind: 'tile', tile: 1 },
      sprite: 'pirate',
      colour: null,
      at: { x: 5, y: 2 },
    };
    const outlines = outlinePieces({
      figures: { roads: [road], standing: [defender], blockers: [pirate] },
      merchant: null,
    });
    expect(outlines).toEqual(
      [road, defender, pirate].map((figure) => outlineFigure(figure.sprite, figure.at)),
    );
  });

  it('outlines the merchant around its coin and its rim', () => {
    const paint = { body: '', ink: '', fill: '', edge: '' };
    const [outline] = outlinePieces({
      figures: NO_FIGURES,
      merchant: { at: { x: 1, y: 1 }, paint },
    });
    expect(outline?.right).toBeCloseTo(1 + HEX_RADIUS * 0.25, PRECISION);
    expect(outline?.top).toBeCloseTo(1 - HEX_RADIUS * 0.25, PRECISION);
  });
});
