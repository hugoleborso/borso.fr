import { describe, expect, it } from 'vitest';
import { listForgottenIssues } from './sentry-issue-numbers.core';

// @FollowsBlueprint test-pure-unit
describe('listForgottenIssues', () => {
  it('names each issue without a status, up to the latest one', () => {
    const forgotten = listForgottenIssues(['BORSOFR-12', 'BORSOFR-2', 'BORSOFR-Z'], []);
    expect(forgotten.map((issue) => issue.replace('BORSOFR-', '')).join(' ')).toBe(
      '1 3 4 5 6 7 8 9 A B C D E F G H J K M N P Q R S T V W X Y 10 11',
    );
  });

  it('goes up to the newest issue Sentry listed, that one included', () => {
    expect(listForgottenIssues(['BORSOFR-1'], ['BORSOFR-3'])).toEqual(['BORSOFR-2', 'BORSOFR-3']);
  });

  it('names nothing when nobody read anything', () => {
    expect(listForgottenIssues([], [])).toEqual([]);
  });
});
