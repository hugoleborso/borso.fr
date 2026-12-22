import { cutFigureBody } from '@site/lib/board/figure-atlas.core';
import { describe, expect, it } from 'vitest';
import type { PlacedFigure } from './board-figures.core';
import { boxDrawnPieces } from './board-obstacles.core';

const START = { key: 'a', colour: 'red', isPlanned: false } as const;
const NO_FIGURES = { roads: [], standing: [], blockers: [] };
const PRECISION = 9;

// @FollowsBlueprint test-pure-unit
describe('boxDrawnPieces', () => {
  it('boxes each road, standing piece and blocker as it is drawn, roof included', () => {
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
    const boxes = boxDrawnPieces({
      figures: { roads: [road], standing: [defender], blockers: [pirate] },
      merchant: null,
    });
    expect(boxes).toHaveLength(3);
    for (const [index, figure] of [road, defender, pirate].entries()) {
      const drawn = cutFigureBody(figure.sprite, figure.colour, figure.at);
      const box = boxes[index];
      if (box === undefined) throw new Error('no box');
      expect(box.width).toBe(drawn.width);
      expect(box.height).toBe(drawn.height);
      expect(box.centre.x - box.width / 2).toBeCloseTo(drawn.x, PRECISION);
      expect(box.centre.y - box.height / 2).toBeCloseTo(drawn.y, PRECISION);
    }
  });

  it('boxes the merchant around its coin and its rim', () => {
    const paint = { body: '', ink: '', fill: '', edge: '' };
    const [box] = boxDrawnPieces({
      figures: NO_FIGURES,
      merchant: { at: { x: 1, y: 1 }, paint },
    });
    expect(box?.centre).toEqual({ x: 1, y: 1 });
    expect(box?.width).toBeCloseTo(0.5 / Math.sqrt(3), PRECISION);
    expect(box?.height).toBe(box?.width);
  });
});
