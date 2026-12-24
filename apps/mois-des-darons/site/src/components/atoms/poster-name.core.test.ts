import { describe, expect, it } from 'vitest';
import { selectPosterNameFit } from './poster-name.core';

// @FollowsBlueprint test-pure-unit
describe('selectPosterNameFit', () => {
  it.each([
    ['Claude', 'shortest'],
    ['Pantoufle', 'short'],
    ['Grand Daron', 'shortest'],
    ['Papa Ratatouille', 'medium'],
    ['un nom de vingt lettres et plus', 'long'],
    ['anticonstitutionnellement', 'longest'],
  ])('sizes %s by its widest line, on two lines at most, as %s', (name, fit) => {
    expect(selectPosterNameFit(name)).toBe(fit);
  });

  it('gives a name less room beside a wide score', () => {
    expect(selectPosterNameFit('MAMMOUTH MOQUEUR')).toBe('short');
    expect(selectPosterNameFit('MAMMOUTH MOQUEUR', 2)).toBe('medium');
  });
});
