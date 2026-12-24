import { describe, expect, it } from 'vitest';
import { decideFirstPointsAt, selectFirstPointsAt } from './first-points.core';

const EARLIER = new Date('2026-12-28T09:00:00.000Z');
const LATER = new Date('2026-12-28T15:00:00.000Z');

// @FollowsBlueprint test-pure-unit
describe('selectFirstPointsAt', () => {
  it('keeps the stored instant, whatever the votes became since', () => {
    expect(
      selectFirstPointsAt({ firstPointsAt: EARLIER }, [{ kind: 'points', castAt: LATER }]),
    ).toEqual(EARLIER);
    expect(
      selectFirstPointsAt({ firstPointsAt: EARLIER }, [{ kind: 'refusal', castAt: LATER }]),
    ).toEqual(EARLIER);
  });

  it('reads the earliest points of a task voted on before the instant was stored', () => {
    expect(
      selectFirstPointsAt({ firstPointsAt: null }, [
        { kind: 'refusal', castAt: new Date('2026-12-28T08:00:00.000Z') },
        { kind: 'points', castAt: LATER },
        { kind: 'points', castAt: EARLIER },
      ]),
    ).toEqual(EARLIER);
  });

  it.each([
    { situation: 'no vote', votes: [] },
    { situation: 'a lone refusal', votes: [{ kind: 'refusal', castAt: EARLIER } as const] },
  ])('finds none with $situation', ({ votes }) => {
    expect(selectFirstPointsAt({ firstPointsAt: null }, votes)).toBeNull();
  });
});

describe('decideFirstPointsAt', () => {
  it('starts at the first points, and not at a refusal', () => {
    expect(decideFirstPointsAt(null, 'points', LATER)).toEqual(LATER);
    expect(decideFirstPointsAt(null, 'refusal', LATER)).toBeNull();
  });

  it.each(['points', 'refusal'] as const)('never moves for a later vote of %s', (kind) => {
    expect(decideFirstPointsAt(EARLIER, kind, LATER)).toEqual(EARLIER);
  });
});
