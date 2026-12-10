import { describe, expect, it } from 'vitest';
import { isLostContextToRebuildOnceVisible } from './galaxy-context.core';

// @FollowsBlueprint test-pure-unit
describe('isLostContextToRebuildOnceVisible', () => {
  it('rebuilds a lost context once the page is visible', () => {
    expect(isLostContextToRebuildOnceVisible('visible', true)).toBe(true);
  });

  it('waits while the page is still hidden', () => {
    expect(isLostContextToRebuildOnceVisible('hidden', true)).toBe(false);
  });

  it('keeps a context that was never lost', () => {
    expect(isLostContextToRebuildOnceVisible('visible', false)).toBe(false);
  });
});
