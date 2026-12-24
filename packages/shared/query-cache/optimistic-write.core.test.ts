import { describe, expect, it } from 'vitest';
import { applyUpdate } from './optimistic-write.core';

// @FollowsBlueprint test-pure-unit
describe('applyUpdate', () => {
  it('takes a value or a function of the value already there', () => {
    expect(applyUpdate(4, 3)).toBe(4);
    expect(applyUpdate((now: number | undefined) => (now ?? 0) + 1, 3)).toBe(4);
  });
});
