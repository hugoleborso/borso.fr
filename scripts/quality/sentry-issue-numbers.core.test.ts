import { describe, expect, it } from 'vitest';
import { listForgottenIssues } from './sentry-issue-numbers.core';

// @FollowsBlueprint test-pure-unit
describe('listForgottenIssues', () => {
  it('names each issue whose status nobody read, up to the latest one', () => {
    const forgotten = listForgottenIssues({
      open: ['BORSOFR-12', 'BORSOFR-2'],
      closed: ['BORSOFR-Z'],
    });
    expect(forgotten.map((issue) => issue.replace('BORSOFR-', '')).join(' ')).toBe(
      '1 3 4 5 6 7 8 9 A B C D E F G H J K M N P Q R S T V W X Y 10 11',
    );
    expect(listForgottenIssues({ open: [], closed: [] })).toEqual([]);
  });
});
