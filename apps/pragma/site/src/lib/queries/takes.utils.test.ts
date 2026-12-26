import { describe, expect, it } from 'vitest';
import { compareTakesNewestFirst, countCommentsByTake } from './takes.utils';

const OCTOBER_18 = { id: 'b', recordedAt: '2026-10-18T18:00:00.000Z' };
const OCTOBER_14 = { id: 'c', recordedAt: '2026-10-14T18:00:00.000Z' };

// @FollowsBlueprint test-pure-unit
describe('compareTakesNewestFirst', () => {
  it('puts the latest recording first', () => {
    expect(compareTakesNewestFirst(OCTOBER_18, OCTOBER_14)).toBeLessThan(0);
    expect(compareTakesNewestFirst(OCTOBER_14, OCTOBER_18)).toBeGreaterThan(0);
  });

  it('breaks a tie on the recording time by identifier, descending', () => {
    const sameTime = { ...OCTOBER_18, id: 'a' };
    expect(compareTakesNewestFirst(OCTOBER_18, sameTime)).toBeLessThan(0);
    expect(compareTakesNewestFirst(sameTime, OCTOBER_18)).toBeGreaterThan(0);
    expect(compareTakesNewestFirst(OCTOBER_18, OCTOBER_18)).toBe(0);
  });
});

describe('countCommentsByTake', () => {
  it('counts the comments of each take, and none for a take without one', () => {
    const counts = countCommentsByTake([{ takeId: 'b' }, { takeId: 'c' }, { takeId: 'b' }]);
    expect([counts.get('b'), counts.get('c'), counts.get('d')]).toEqual([2, 1, undefined]);
  });
});
