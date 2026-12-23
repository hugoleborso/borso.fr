import { describe, expect, it } from 'vitest';
import { selectTitleFit } from './screen-title.core';

// @FollowsBlueprint test-pure-unit
describe('selectTitleFit', () => {
  it.each([
    [13, true, 'one-line'],
    [14, true, 'two-lines'],
    [28, true, 'two-lines'],
    [29, true, 'three-lines'],
    [40, false, 'one-line'],
  ])('fits a title of %i characters, beside a button: %s, on %s', (length, hasAside, fit) => {
    expect(selectTitleFit(length, hasAside)).toBe(fit);
  });
});
