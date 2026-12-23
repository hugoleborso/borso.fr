import { describe, expect, it } from 'vitest';
import { selectPortraitInitial } from './portrait-initial.core';

// @FollowsBlueprint test-pure-unit
describe('selectPortraitInitial', () => {
  it('shows the first letter in capitals, with its accent', () => {
    expect(selectPortraitInitial('élise du garage')).toBe('É');
  });

  it('skips the punctuation a pseudo may start with', () => {
    expect(selectPortraitInitial('._7bricoles')).toBe('7');
  });

  it('shows nothing for a text with no letter and no digit', () => {
    expect(selectPortraitInitial('--')).toBe('');
  });
});
