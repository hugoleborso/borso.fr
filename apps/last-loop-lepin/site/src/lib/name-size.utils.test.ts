import { describe, expect, it } from 'vitest';
import { selectNameSize } from './name-size.utils';

// @FollowsBlueprint test-pure-unit
describe('selectNameSize', () => {
  it('keeps the regular size up to forty characters', () => {
    expect(selectNameSize('a'.repeat(40))).toBe('regular');
  });

  it('takes the smaller size past forty characters', () => {
    expect(selectNameSize('a'.repeat(41))).toBe('long');
  });
});
