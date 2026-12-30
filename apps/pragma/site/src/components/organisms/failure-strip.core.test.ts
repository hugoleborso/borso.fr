import { describe, expect, it } from 'vitest';
import { isFailureStripShown } from './failure-strip.core';

// @FollowsBlueprint test-pure-unit
describe('isFailureStripShown', () => {
  const QUIET = {
    place: 'over-page',
    isSceneTelling: false,
    failedReadKey: null,
    failedChangeKey: null,
    refusedCount: 0,
  } as const;

  it('stays away while nothing failed', () => {
    expect(isFailureStripShown(QUIET)).toBe(false);
  });

  it.each([{ failedReadKey: 'read' }, { failedChangeKey: 'change' }, { refusedCount: 1 }])(
    'tells a failure of any kind: %j',
    (failure) => {
      expect(isFailureStripShown({ ...QUIET, ...failure })).toBe(true);
    },
  );

  it('leaves the telling to the full-screen scene, which tells it once', () => {
    const failed = { ...QUIET, refusedCount: 1, isSceneTelling: true };
    expect(isFailureStripShown(failed)).toBe(false);
    expect(isFailureStripShown({ ...failed, place: 'in-scene' })).toBe(true);
  });
});
