import { describe, expect, it } from 'vitest';
import { measureIssueRange } from './sentry-issue-numbers.core';

// @FollowsBlueprint test-pure-unit
describe('measureIssueRange', () => {
  it('names each issue whose status nobody read, up to the latest one, and the one after it', () => {
    const { forgotten, last, next } = measureIssueRange(['BORSOFR-12', 'BORSOFR-2', 'BORSOFR-Z']);
    expect(forgotten.map((issue) => issue.replace('BORSOFR-', '')).join(' ')).toBe(
      '1 3 4 5 6 7 8 9 A B C D E F G H J K M N P Q R S T V W X Y 10 11',
    );
    expect([last, next]).toEqual(['BORSOFR-12', 'BORSOFR-13']);
  });

  it('starts at the first number when nobody read anything', () => {
    expect(measureIssueRange([])).toEqual({
      forgotten: [],
      last: 'BORSOFR-0',
      next: 'BORSOFR-1',
    });
  });
});
