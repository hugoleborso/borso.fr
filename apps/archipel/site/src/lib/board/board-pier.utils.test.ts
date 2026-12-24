import { describe, expect, it } from 'vitest';
import { formatPiers, tracePiers, traceWholePiers } from './board-pier.utils';
import { SEEN_DEPTH } from './board-tilt.utils';

const PRECISION = 9;
const PORT = {
  ship: { x: 0, y: SEEN_DEPTH },
  corners: [
    { x: -1, y: 0 },
    { x: 1, y: SEEN_DEPTH * 2 },
  ],
} as const;

// @FollowsBlueprint test-pure-unit
describe('the piers of a port', () => {
  it('traces the stretch of each pier the hull leaves in sight, up to its corner', () => {
    const [first, second] = tracePiers(PORT);
    const [start, end] = first?.points ?? [];
    expect(start?.x).toBeCloseTo(-0.45, PRECISION);
    expect(start?.y).toBeCloseTo(SEEN_DEPTH * 0.55, PRECISION);
    expect(end).toEqual(PORT.corners[0]);
    expect(second?.points[0]?.y).toBeCloseTo(SEEN_DEPTH * 1.45, PRECISION);
    expect(second?.points[1]).toEqual(PORT.corners[1]);
  });

  it('traces each pier whole, from the ship to its corner', () => {
    expect(traceWholePiers(PORT).map(({ points }) => points)).toEqual(
      PORT.corners.map((corner) => [PORT.ship, corner]),
    );
  });

  it('draws each pier on the ground, from its corner to the ship', () => {
    expect(formatPiers(PORT)).toEqual(['M-1 0L0 1', 'M1 2L0 1']);
  });
});
