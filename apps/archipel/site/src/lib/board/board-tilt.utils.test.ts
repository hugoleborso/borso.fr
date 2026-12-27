import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  formatGroundPlane,
  measureRise,
  projectGround,
  raiseAbove,
  SEEN_DEPTH,
  unprojectGround,
} from './board-tilt.utils';

const PRECISION = 9;
const PIECE_KIT = fileURLToPath(new URL('../../../../art/figures/lib.py', import.meta.url));
const RENDERED_DEGREES = Number(
  /^TILT = math\.radians\((\d+)\)$/m.exec(readFileSync(PIECE_KIT, 'utf8'))?.[1],
);
const TILT = (22 * Math.PI) / 180;

// @FollowsBlueprint test-pure-unit
describe('the camera of the board', () => {
  it('is the one the pieces are rendered from, tilted by twenty-two degrees', () => {
    expect(RENDERED_DEGREES).toBe(22);
    expect(SEEN_DEPTH).toBeCloseTo(Math.cos(TILT), PRECISION);
    expect(measureRise(2)).toBeCloseTo(2 * Math.sin(TILT), PRECISION);
  });

  it('shortens the ground away from the eye and never across it, and back again', () => {
    const seen = projectGround({ x: 3, y: 2 });
    expect(seen.x).toBe(3);
    expect(seen.y).toBeCloseTo(2 * Math.cos(TILT), PRECISION);
    expect(unprojectGround(seen).x).toBe(3);
    expect(unprojectGround(seen).y).toBeCloseTo(2, PRECISION);
  });

  it('lifts what stands above the ground up the screen', () => {
    const top = raiseAbove({ x: 1, y: 1 }, 0.5);
    expect(top.x).toBe(1);
    expect(top.y).toBeCloseTo(1 - 0.5 * Math.sin(TILT), PRECISION);
  });

  it('writes the plane of the ground around a point as an SVG transform', () => {
    expect(formatGroundPlane({ x: 1.234567, y: -2 })).toBe('translate(1.2346 -2) scale(1 0.9272)');
  });
});
