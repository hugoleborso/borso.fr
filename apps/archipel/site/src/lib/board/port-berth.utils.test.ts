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

  it('are tried first beside the berth the ship already holds, never on the land side', () => {
    const held = { beyond: 1, aside: 0.4 };
    const beside = listBerthsBeside(PORT, placeBerth(PORT, held));
    const reaches = beside.map(({ beyond, aside }) =>
      Math.max(Math.abs(beyond - held.beyond), Math.abs(aside - held.aside)),
    );
    expect(Math.min(...reaches)).toBeCloseTo(0, PRECISION);
    expect(Math.max(...reaches)).toBeCloseTo(0.3, PRECISION);
    const onShore = listBerthsBeside(PORT, placeBerth(PORT, { beyond: 0.1, aside: 0 }));
    expect(Math.min(...onShore.map(({ beyond }) => beyond))).toBeGreaterThanOrEqual(0);
  });
});
