import { describe, expect, it } from 'vitest';
import { writeCorrection } from './punch-correction.core';

// @FollowsBlueprint test-pure-unit
describe('writeCorrection', () => {
  it('writes the saved time on the corrected punch alone, and keeps the rest of it', () => {
    const first = { id: 'a', finishedAt: '07:55', correctedAt: null, loopIndex: 1 };
    const second = { id: 'b', finishedAt: '08:55', correctedAt: null, loopIndex: 2 };
    const saved = { id: 'b', finishedAt: '08:52', correctedAt: '09:10' };
    expect(writeCorrection([first, second], saved)).toEqual([first, { ...second, ...saved }]);
  });
});
