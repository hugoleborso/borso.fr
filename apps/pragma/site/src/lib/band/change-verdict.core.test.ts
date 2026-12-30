import { describe, expect, it } from 'vitest';
import {
  isExpired,
  isRefusedStatus,
  judgeAnswer,
  selectServerErrorWait,
} from './change-verdict.core';

const FIRST_TRY = {
  serverErrors: 0,
  triesBefore: 0,
  mutations: [{ type: 'update' }],
  earlier: null,
} as const;
const DAY_MS = 86_400_000;

// @FollowsBlueprint test-pure-unit
describe('judgeAnswer', () => {
  it.each([200, 201, 204, 304, 399])('accepts %i', (status) => {
    expect(judgeAnswer({ status, body: null }, FIRST_TRY)).toEqual({ kind: 'accepted' });
  });

  it.each([400, 401, 403, 404, 409, 422, 501])('refuses %i', (status) => {
    expect(judgeAnswer({ status, body: null }, FIRST_TRY)).toEqual({ kind: 'refused' });
  });

  it('keeps a change for the next sign-in when the session ended, and only then', () => {
    const body = { error: 'session-required' };
    expect(judgeAnswer({ status: 401, body }, FIRST_TRY)).toEqual({ kind: 'session-ended' });
    expect(judgeAnswer({ status: 403, body }, FIRST_TRY)).toEqual({ kind: 'refused' });
  });

  it.each([408, 429, 502, 503, 504])(
    'tries %i again without counting it, at the pace of the library',
    (status) => {
      expect(judgeAnswer({ status, body: null }, { ...FIRST_TRY, serverErrors: 7 })).toEqual({
        kind: 'try-again',
        serverErrors: 7,
        waitMilliseconds: null,
      });
    },
  );

  it('waits longer after each 500 and sets the change aside at the eighth', () => {
    const verdicts = [0, 1, 6].map((serverErrors) =>
      judgeAnswer({ status: 500, body: null }, { ...FIRST_TRY, serverErrors }),
    );
    expect(verdicts).toEqual([
      { kind: 'try-again', serverErrors: 1, waitMilliseconds: 1_000 },
      { kind: 'try-again', serverErrors: 2, waitMilliseconds: 2_000 },
      { kind: 'try-again', serverErrors: 7, waitMilliseconds: 64_000 },
    ]);
    expect(judgeAnswer({ status: 500, body: null }, { ...FIRST_TRY, serverErrors: 7 })).toEqual({
      kind: 'set-aside',
    });
  });

  it('waits 127 seconds in all before setting a change aside', () => {
    const waits = [1, 2, 3, 4, 5, 6, 7].map(selectServerErrorWait);
    expect(waits.reduce((total, wait) => total + wait, 0)).toBe(127_000);
  });

  const deletion = { mutations: [{ type: 'delete' }] };
  const handedOver = { mutations: [], earlier: { method: 'DELETE' } };

  it.each([
    ['accepts', 'a deletion sent again', 404, { ...deletion, triesBefore: 1 }, 'accepted'],
    ['accepts', 'a deletion handed over', 404, handedOver, 'accepted'],
    ['refuses', 'a deletion sent once', 404, deletion, 'refused'],
    [
      'refuses',
      'a deletion sent again, but not gone',
      409,
      { ...deletion, triesBefore: 1 },
      'refused',
    ],
    ['refuses', 'an update sent again', 404, { triesBefore: 1 }, 'refused'],
    [
      'refuses',
      'an update handed over',
      404,
      { mutations: [], earlier: { method: 'PUT' } },
      'refused',
    ],
    ['refuses', 'a change of no row', 404, { mutations: [], triesBefore: 1 }, 'refused'],
  ])('%s %s answered %i', (_verdict, _change, status, over, kind) => {
    expect(judgeAnswer({ status, body: null }, { ...FIRST_TRY, ...over })).toEqual({ kind });
  });
});

// @FollowsBlueprint test-pure-unit
describe('isRefusedStatus', () => {
  it('holds from 400 on', () => {
    expect(isRefusedStatus(399)).toBe(false);
    expect(isRefusedStatus(400)).toBe(true);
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
