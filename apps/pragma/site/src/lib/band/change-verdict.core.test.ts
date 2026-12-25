import { describe, expect, it } from 'vitest';
import { isExpired, judgeAnswer, selectServerErrorWait } from './change-verdict.core';

const FIRST_TRY = { serverErrors: 0, isDeletionSentAgain: false } as const;
const DAY_MS = 86_400_000;

// @FollowsBlueprint test-pure-unit
describe('judgeAnswer', () => {
  it.each([200, 201, 204, 304, 399])('accepts %i', (status) => {
    expect(judgeAnswer({ status, ...FIRST_TRY })).toEqual({ kind: 'accepted' });
  });

  it.each([400, 401, 403, 404, 409, 422, 501])('refuses %i', (status) => {
    expect(judgeAnswer({ status, ...FIRST_TRY })).toEqual({ kind: 'refused' });
  });

  it.each([408, 429, 502, 503, 504])(
    'tries %i again without counting it, at the pace of the library',
    (status) => {
      expect(judgeAnswer({ status, serverErrors: 7, isDeletionSentAgain: false })).toEqual({
        kind: 'try-again',
        serverErrors: 7,
        waitMilliseconds: null,
      });
    },
  );

  it('waits longer after each 500 and sets the change aside at the eighth', () => {
    const verdicts = [0, 1, 6].map((serverErrors) =>
      judgeAnswer({ status: 500, serverErrors, isDeletionSentAgain: false }),
    );
    expect(verdicts).toEqual([
      { kind: 'try-again', serverErrors: 1, waitMilliseconds: 1_000 },
      { kind: 'try-again', serverErrors: 2, waitMilliseconds: 2_000 },
      { kind: 'try-again', serverErrors: 7, waitMilliseconds: 64_000 },
    ]);
    expect(judgeAnswer({ status: 500, serverErrors: 7, isDeletionSentAgain: false })).toEqual({
      kind: 'set-aside',
    });
  });

  it('waits 127 seconds in all before setting a change aside', () => {
    const waits = [1, 2, 3, 4, 5, 6, 7].map(selectServerErrorWait);
    expect(waits.reduce((total, wait) => total + wait, 0)).toBe(127_000);
  });

  it('accepts a deletion sent again whose thing is already gone', () => {
    const answer = { serverErrors: 0, isDeletionSentAgain: true };
    expect(judgeAnswer({ status: 404, ...answer })).toEqual({ kind: 'accepted' });
    expect(judgeAnswer({ status: 409, ...answer })).toEqual({ kind: 'refused' });
  });
});

// @FollowsBlueprint test-pure-unit
describe('isExpired', () => {
  it('keeps a change for fourteen days, the last instant included', () => {
    expect(isExpired(0, 14 * DAY_MS)).toBe(false);
    expect(isExpired(0, 14 * DAY_MS + 1)).toBe(true);
    expect(isExpired(5, 14 * DAY_MS + 5)).toBe(false);
  });
});
