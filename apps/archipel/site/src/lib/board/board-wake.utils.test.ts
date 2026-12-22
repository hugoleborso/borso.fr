import { describe, expect, it } from 'vitest';
import { HEX_RADIUS } from './board-geometry.core';
import { bendWakes, traceWakes } from './board-wake.utils';

const PRECISION = 9;
const PORT = {
  coin: { x: 0, y: 1 },
  corners: [
    { x: -1, y: 0 },
    { x: 1, y: 0 },
  ],
  outward: { x: 0, y: 1 },
} as const;

// @FollowsBlueprint test-pure-unit
describe('the wakes of a port', () => {
  it('bends each wake to its own side of the straight line to its corner', () => {
    const [first, second] = bendWakes(PORT);
    expect(first?.corner).toEqual({ x: -1, y: 0 });
    expect(first?.control.x).toBeCloseTo(-0.5 - HEX_RADIUS * 0.1, PRECISION);
    expect(first?.control.y).toBeCloseTo(0.5, PRECISION);
    expect(second?.corner).toEqual({ x: 1, y: 0 });
    expect(second?.control.x).toBeCloseTo(0.5 + HEX_RADIUS * 0.1, PRECISION);
    const [shifted] = bendWakes({ ...PORT, coin: { x: 0.4, y: 1 } });
    expect(shifted?.control.x).toBeCloseTo(-0.3 - HEX_RADIUS * 0.1, PRECISION);
    const [slanted] = bendWakes({ ...PORT, outward: { x: 0.6, y: 0.8 } });
    expect(slanted?.control.x).toBeCloseTo(-0.5 - HEX_RADIUS * 0.08, PRECISION);
    expect(slanted?.control.y).toBeCloseTo(0.5 + HEX_RADIUS * 0.06, PRECISION);
  });

  it('traces the last stretch of each wake, up to its corner', () => {
    const [first, second] = traceWakes(PORT);
    const [start, end] = second?.points ?? [];
    expect(end).toEqual({ x: 1, y: 0 });
    expect(start?.x).toBeCloseTo(0.7 + 2 * 0.7 * 0.3 * HEX_RADIUS * 0.1, PRECISION);
    expect(start?.y).toBeCloseTo(0.3, PRECISION);
    expect(first?.points[1]).toEqual({ x: -1, y: 0 });
  });
});
