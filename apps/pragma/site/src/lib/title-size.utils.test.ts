import { describe, expect, it } from 'vitest';
import { selectTitleSize } from './title-size.utils';

// @FollowsBlueprint test-pure-unit
describe('selectTitleSize', () => {
  it('draws a title past 40 characters smaller', () => {
    expect(selectTitleSize('a'.repeat(40))).toBe('regular');
    expect(selectTitleSize('a'.repeat(41))).toBe('long');
  });
});
