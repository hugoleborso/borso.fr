import { describe, expect, it } from 'vitest';
import { selectTitleFit } from './screen-title.core';

const LIKELY_NAME = 'Les bâtisseurs du dimanche soir à Grenob';

// @FollowsBlueprint test-pure-unit
describe('selectTitleFit', () => {
  it.each([
    [LIKELY_NAME.slice(0, 13), 'one-line'],
    [LIKELY_NAME.slice(0, 14), 'two-lines'],
    [LIKELY_NAME.slice(0, 28), 'two-lines'],
    [LIKELY_NAME.slice(0, 29), 'three-lines'],
    [LIKELY_NAME, 'three-lines'],
  ])('gives « %s », beside a button, the size of its length: %s', (title, fit) => {
    expect(selectTitleFit(title, true)).toBe(fit);
    expect(selectTitleFit(title.toUpperCase(), true)).toBe(fit);
  });

  it.each([
    ['W'.repeat(9), 'one-line'],
    ['W'.repeat(10), 'two-lines'],
    ['⚽'.repeat(9), 'two-lines'],
    ['M'.repeat(24), 'two-lines'],
    ['M'.repeat(25), 'three-lines'],
    ['W'.repeat(40), 'three-lines'],
    ['DIMANCHE-MONTAGNARDS-GERMAIN', 'three-lines'],
    ['WWWWWW-WWWWWW-WWWWWW', 'three-lines'],
    ['WWWWWWWWWW WWWWWWWWWW WWWWWWWWWW WWWWWWW', 'four-lines'],
  ])('gives « %s », too wide for the size of its length, a smaller one: %s', (title, fit) => {
    expect(selectTitleFit(title, true)).toBe(fit);
  });

  it('keeps a title with no button beside it on one line', () => {
    expect(selectTitleFit('W'.repeat(40), false)).toBe('one-line');
  });
});
