import { describe, expect, it } from 'vitest';
import type { PortAnchor } from './board-layout.core';
import { SEEN_DEPTH } from './board-tilt.utils';
import {
  FINEST_STEP,
  FIRST_BERTH,
  listBerthsAround,
  listBerthsBeside,
  measureDrift,
  placeBerth,
  SWEPT_BERTHS,
  WIDE_BERTHS,
} from './port-berth.utils';

const PRECISION = 9;
const PORT: PortAnchor = {
  tile: 1,
  trade: { kind: 'generic' },
  corners: [
    { x: 1, y: 0 },
    { x: 1, y: 2 },
  ],
  sea: { x: 2, y: 1 },
  outward: { x: 1, y: 0 },
};

// @FollowsBlueprint test-pure-unit
describe('the berths of a port', () => {
  it('are counted from the middle of its coast, out to sea and along the shore', () => {
    const { x, y } = placeBerth(PORT, { beyond: 0.5, aside: 0.2 });
    expect(x).toBeCloseTo(1.5, PRECISION);
    expect(y).toBeCloseTo(1 + 0.2 * SEEN_DEPTH, PRECISION);
  });

  it('drift more along the shore than out to sea, and not at all at the first one', () => {
    expect(measureDrift(FIRST_BERTH)).toBe(0);
    expect(measureDrift({ beyond: 1.32, aside: 0 })).toBeCloseTo(0.12, PRECISION);
    expect(measureDrift({ beyond: 0.32, aside: -1 })).toBeCloseTo(0.5, PRECISION);
  });

  it('are tried from the least drift, closer and further than the first sweep', () => {
    const drifts = WIDE_BERTHS.map(measureDrift);
    expect(drifts).toEqual(drifts.toSorted((one, other) => one - other));
    const reachOf = (berths: typeof WIDE_BERTHS) => ({
      nearest: Math.min(...berths.map(({ beyond }) => beyond)),
      furthest: Math.max(...berths.map(({ beyond }) => beyond)),
      widest: Math.max(...berths.map(({ aside }) => aside)),
    });
    const [first, wide] = [reachOf(SWEPT_BERTHS), reachOf(WIDE_BERTHS)];
    expect(wide.nearest).toBeLessThan(first.nearest);
    expect(wide.furthest).toBeGreaterThan(first.furthest);
    expect(wide.widest).toBeGreaterThan(first.widest);
  });

  it('are refined by one step on every side', () => {
    const around = listBerthsAround({ beyond: 1, aside: 0 }, FINEST_STEP);
    expect(around).toHaveLength(9);
    expect(around[0]).toEqual({ beyond: 1, aside: 0 });
    expect(around).toContainEqual({ beyond: 0.975, aside: 0.025 });
  });

  it.each([0, 60, 135, 250])(
    'are tried first beside the one the ship holds, from the shore out, on a coast that faces %i degrees',
    (degrees) => {
      const angle = (degrees * Math.PI) / 180;
      const port = { ...PORT, outward: { x: Math.cos(angle), y: Math.sin(angle) } };
      const beside = listBerthsBeside(port, placeBerth(port, { beyond: 1, aside: 0.4 }));
      expect(beside).toHaveLength(169);
      const [first, second] = [beside[0], beside[1]];
      expect(first?.beyond).toBeCloseTo(0.7, PRECISION);
      expect(first?.aside).toBeCloseTo(0.1, PRECISION);
      expect(second?.beyond).toBeCloseTo(0.7, PRECISION);
      expect(second?.aside).toBeCloseTo(0.15, PRECISION);
      expect(beside.at(-1)?.beyond).toBeCloseTo(1.3, PRECISION);
      expect(beside.at(-1)?.aside).toBeCloseTo(0.7, PRECISION);
    },
  );

  it('are never tried on the land side, while the coast itself may be', () => {
    const onCoast = listBerthsBeside(PORT, placeBerth(PORT, { beyond: 0, aside: 0 }));
    expect(Math.min(...onCoast.map(({ beyond }) => beyond))).toBe(0);
  });
});
