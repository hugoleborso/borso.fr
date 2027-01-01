import { describe, expect, it } from 'vitest';
import { describeSearchAnswer } from './search-answer.core';

// @FollowsBlueprint test-pure-unit
describe('describeSearchAnswer', () => {
  const HIT = { id: 'a' };

  it('shows nothing before the first search', () => {
    expect(describeSearchAnswer({ data: undefined, isFetching: false, error: null })).toEqual({
      hits: [],
      isNothingFound: false,
      isShown: false,
    });
  });

  it('shows the wait, and never says nothing was found during it', () => {
    const waiting = { isFetching: true, error: null };
    expect(describeSearchAnswer({ ...waiting, data: undefined }).isShown).toBe(true);
    expect(describeSearchAnswer({ ...waiting, data: { hits: [] } }).isNothingFound).toBe(false);
  });

  it('shows what was found, or says nothing was', () => {
    const answered = { isFetching: false, error: null };
    expect(describeSearchAnswer({ ...answered, data: { hits: [HIT] } })).toEqual({
      hits: [HIT],
      isNothingFound: false,
      isShown: true,
    });
    expect(describeSearchAnswer({ ...answered, data: { hits: [] } })).toEqual({
      hits: [],
      isNothingFound: true,
      isShown: true,
    });
  });

  it('shows a failure without saying nothing was found', () => {
    const failed = { data: undefined, isFetching: false, error: new Error('down') };
    expect(describeSearchAnswer(failed)).toEqual({
      hits: [],
      isNothingFound: false,
      isShown: true,
    });
  });
});
