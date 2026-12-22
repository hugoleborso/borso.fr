import { describe, expect, it } from 'vitest';
import { isSameData } from './plain-data.utils';

// @FollowsBlueprint test-pure-unit
describe('isSameData', () => {
  const figure = { sprite: 'city', at: { x: 1, y: 2 }, isPlanned: false };

  it('sees through a copy, and not through a changed part', () => {
    expect(isSameData(figure, structuredClone(figure))).toBe(true);
    expect(isSameData(figure, { ...figure, at: { x: 1, y: 3 } })).toBe(false);
  });
});
