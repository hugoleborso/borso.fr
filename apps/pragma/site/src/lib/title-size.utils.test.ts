import { describe, expect, it } from 'vitest';
import { selectTitleSize } from './title-size.utils';

// @FollowsBlueprint test-pure-unit
describe('selectTitleSize', () => {
  it('draws a title past 40 characters smaller', () => {
    expect(selectTitleSize('a'.repeat(40))).toBe('regular');
    expect(selectTitleSize('a'.repeat(41))).toBe('long');
  });

  it('draws a title past 120 characters as small as a text, so it leaves room for its page', () => {
    expect(selectTitleSize('a'.repeat(120))).toBe('long');
    expect(selectTitleSize('a'.repeat(121))).toBe('longest');
  });
});
