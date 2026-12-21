import { describe, expect, it } from 'vitest';
import { MARK } from './board-proportions.utils';

function listNumbers(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.values(value).flatMap(listNumbers);
}

// @FollowsBlueprint test-pure-unit
describe('MARK', () => {
  it('holds only finite proportions', () => {
    const proportions = listNumbers(MARK);
    expect(proportions.length).toBeGreaterThan(0);
    expect(proportions.every(Number.isFinite)).toBe(true);
  });

  it('draws a city larger than a settlement and a best harvest spot larger than a plain one', () => {
    expect(MARK.building.city).toBeGreaterThan(MARK.building.settlement);
    expect(MARK.hint.best).toBeGreaterThan(MARK.hint.plain);
  });

  it('keeps every tile layer inside the sand halo', () => {
    expect(MARK.tile.side).toBeLessThan(MARK.sand.radius);
    expect(MARK.tile.face).toBeLessThan(MARK.tile.side);
    expect(MARK.tile.innerLine).toBeLessThan(MARK.tile.face);
  });
});
