import { describe, expect, it } from 'vitest';
import { listHeldAwards } from './held-awards.core';

const NOTHING = { hasLongestRoad: false, hasLargestArmy: false, merchantPoints: 0 };

function conceptsOf(change: Partial<typeof NOTHING>) {
  return listHeldAwards({ ...NOTHING, ...change }).map(({ concept }) => concept);
}

// @FollowsBlueprint test-pure-unit
describe('listHeldAwards', () => {
  it('lists nothing for a player who holds nothing, or for nobody', () => {
    expect(listHeldAwards(NOTHING)).toEqual([]);
    expect(listHeldAwards(null)).toEqual([]);
  });

  it('lists each award with its icon, its name and its points', () => {
    const held = listHeldAwards({ hasLongestRoad: true, hasLargestArmy: true, merchantPoints: 1 });
    expect(held.map(({ concept, nameKey, points }) => [concept, nameKey, points])).toEqual([
      ['award.longest-road', 'award.longest-road', 2],
      ['award.largest-army', 'award.largest-army', 2],
      ['marker.merchant', 'award.merchant', 1],
    ]);
  });

  it('lists each award alone', () => {
    expect(conceptsOf({ hasLongestRoad: true })).toEqual(['award.longest-road']);
    expect(conceptsOf({ hasLargestArmy: true })).toEqual(['award.largest-army']);
    expect(conceptsOf({ merchantPoints: 1 })).toEqual(['marker.merchant']);
  });
});
