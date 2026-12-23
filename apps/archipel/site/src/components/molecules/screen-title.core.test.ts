import { describe, expect, it } from 'vitest';
import { selectTitleClass } from './screen-title.core';

// @FollowsBlueprint test-pure-unit
describe('selectTitleClass', () => {
  it.each([
    [18, true, 'text-title truncate leading-8'],
    [19, true, 'line-clamp-2 text-base leading-6 wrap-anywhere'],
    [28, true, 'line-clamp-2 text-base leading-6 wrap-anywhere'],
    [29, true, 'line-clamp-3 text-sm leading-4 wrap-anywhere'],
    [40, false, 'text-title truncate leading-8'],
  ])('writes a title of %i characters, beside a button: %s', (length, hasAside, className) => {
    expect(selectTitleClass(length, hasAside)).toBe(className);
  });
});
