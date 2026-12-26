import { describe, expect, it } from 'vitest';
import { isRefusalQuiet, keepRefusalQuiet, letRefusalBeTold } from './kept-refusal.store';

// @FollowsBlueprint test-pure-unit
describe('the refusals the phone keeps', () => {
  it('are quiet once a sentence said them, until that sentence leaves', () => {
    keepRefusalQuiet('key-1');
    expect(isRefusalQuiet('key-1')).toBe(true);
    letRefusalBeTold('key-1');
    expect(isRefusalQuiet('key-1')).toBe(false);
  });

  it('are told when nobody waits for them', () => {
    expect(isRefusalQuiet('restored')).toBe(false);
  });
});
