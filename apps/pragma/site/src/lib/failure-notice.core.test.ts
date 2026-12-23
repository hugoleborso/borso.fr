import { describe, expect, it } from 'vitest';
import { ChangeSetAsideError } from './change-set-aside.utils';
import {
  type ChangeOutcome,
  type FailedChange,
  isReadFailureToTell,
  isReadUnanswered,
  recordOutcome,
  SAID_BY_SCREEN,
  type SentChange,
} from './failure-notice.core';
import { NetworkDropError } from './read-batch.core';

const SONG_ID = '0b6f1f5e-3c56-4b8e-9d63-0f5b4b1f2a10';
const OTHER_SONG_ID = '7d1f3c1e-8a52-4a0e-9a49-3d6a3a0f7b21';
const REFUSAL = new Error('update 422');
const FRESH_READ = { status: 'pending', fetchStatus: 'fetching', errorUpdateCount: 0 } as const;
const FAILED_READ = {
  status: 'error',
  fetchStatus: 'idle',
  errorUpdateCount: 1,
  isShown: true,
  error: REFUSAL,
  marks: [],
} as const;

function sent(mutationId: number, variables: unknown, scopeId = 'songs'): SentChange {
  return { mutationId, scopeId, variables };
}

function refused(over: Partial<ChangeOutcome> = {}): ChangeOutcome {
  return {
    status: 'error',
    error: REFUSAL,
    isScreenThere: true,
    isSaidByScreen: undefined,
    ...over,
  };
}

const WENT_THROUGH = refused({ status: 'success', error: null });

function fail(variables: unknown, scopeId?: string): readonly FailedChange[] {
  return recordOutcome([], sent(1, variables, scopeId), refused());
}

function isRefusal(error: unknown): boolean {
  return error === REFUSAL;
}

function isAnotherError(error: unknown): boolean {
  return error !== REFUSAL;
}

// @FollowsBlueprint test-pure-unit
describe('isReadUnanswered', () => {
  it.each([
    ['a first try on its way', FRESH_READ, false],
    ['a retry after a failure', { ...FRESH_READ, errorUpdateCount: 1 }, true],
    ['a first try held back offline', { ...FRESH_READ, fetchStatus: 'paused' }, true],
    ['a failure over a saved copy', { ...FAILED_READ }, true],
    ['an answer after a failure', { ...FAILED_READ, status: 'success' }, false],
    [
      'a refresh held back offline over an answer',
      { ...FRESH_READ, status: 'success', fetchStatus: 'paused' },
      false,
    ],
  ] as const)('for %s', (_case, read, isUnanswered) => {
    expect(isReadUnanswered(read)).toBe(isUnanswered);
  });
});

describe('isReadFailureToTell', () => {
  it('tells the failure of a read the shown screen waits for, by default', () => {
    expect(isReadFailureToTell(FAILED_READ)).toBe(true);
    expect(isReadFailureToTell({ ...FAILED_READ, marks: [undefined] })).toBe(true);
  });

  it('stays quiet for a read no screen shows, and for one that did not fail', () => {
    expect(isReadFailureToTell({ ...FAILED_READ, isShown: false })).toBe(false);
    expect(isReadFailureToTell({ ...FAILED_READ, status: 'success' })).toBe(false);
  });

  it('stays quiet only for the error a screen says itself', () => {
    expect(isReadFailureToTell({ ...FAILED_READ, marks: [undefined, isRefusal] })).toBe(false);
    expect(isReadFailureToTell({ ...FAILED_READ, marks: [isAnotherError] })).toBe(true);
  });
});

describe('recordOutcome', () => {
  it('keeps a refused change, with the sentence of its cause', () => {
    expect(fail({ id: SONG_ID })).toMatchObject([
      { mutationId: 1, messageKey: 'common.writeFailed' },
    ]);
    const cut = refused({ error: new NetworkDropError('songs') });
    expect(recordOutcome([], sent(1, { id: SONG_ID }), cut)).toMatchObject([
      { messageKey: 'common.needsNetwork' },
    ]);
  });

  it('leaves alone a change set aside, which the notice of kept changes says', () => {
    const setAside = refused({ error: new ChangeSetAsideError() });
    expect(recordOutcome([], sent(1, {}), setAside)).toEqual([]);
  });

  it('leaves a marked refusal to its screen while that screen is there, not after', () => {
    const marked = refused({ isSaidByScreen: SAID_BY_SCREEN.isSaidByScreen });
    expect(recordOutcome([], sent(1, {}), marked)).toEqual([]);
    expect(recordOutcome([], sent(1, {}), { ...marked, isScreenThere: false })).toHaveLength(1);
    expect(recordOutcome([], sent(1, {}), { ...marked, isSaidByScreen: () => false })).toHaveLength(
      1,
    );
  });

  it('changes nothing while a change is on its way', () => {
    const failed = fail({ id: SONG_ID });
    expect(recordOutcome(failed, sent(2, {}), refused({ status: 'pending' }))).toBe(failed);
  });

  it.each([
    ['the same row and fields', { title: 'b', id: SONG_ID }, 'songs', 0],
    ['another row', { id: OTHER_SONG_ID, title: 'b' }, 'songs', 1],
    ['other fields of the row', { id: SONG_ID, artist: 'b' }, 'songs', 1],
    ['another kind of change', { id: SONG_ID, title: 'b' }, 'tasks', 1],
  ])('once a change of %s goes through, keeps what is left', (_case, variables, scopeId, left) => {
    const failed = fail({ id: SONG_ID, title: 'a' });
    expect(recordOutcome(failed, sent(2, variables, scopeId), WENT_THROUGH)).toHaveLength(left);
  });

  it('tells apart the changes that name two rows and no row of their own', () => {
    const failed = fail({ setlistId: SONG_ID, entryId: SONG_ID, note: 'a' });
    const sameEntry = sent(2, { setlistId: SONG_ID, entryId: SONG_ID, note: 'b' });
    const otherEntry = sent(2, { setlistId: SONG_ID, entryId: OTHER_SONG_ID, note: 'b' });
    expect(recordOutcome(failed, sameEntry, WENT_THROUGH)).toEqual([]);
    expect(recordOutcome(failed, otherEntry, WENT_THROUGH)).toHaveLength(1);
  });

  it('names a row by its own id, whatever other row the change gives it', () => {
    const failed = fail({ concertId: SONG_ID, id: SONG_ID });
    const otherConcert = sent(2, { concertId: OTHER_SONG_ID, id: SONG_ID });
    const otherRow = sent(2, { concertId: SONG_ID, id: OTHER_SONG_ID });
    expect(recordOutcome(failed, otherConcert, WENT_THROUGH)).toEqual([]);
    expect(recordOutcome(failed, otherRow, WENT_THROUGH)).toHaveLength(1);
  });

  it('knows the same change once a value that names no row moved', () => {
    const failed = fail({ setlistId: SONG_ID, energy: null });
    const retried = sent(2, { setlistId: SONG_ID, energy: 'high' });
    expect(recordOutcome(failed, retried, WENT_THROUGH)).toEqual([]);
  });

  it('forgets a change that goes through itself in the end', () => {
    const failed = fail({ id: SONG_ID });
    expect(recordOutcome(failed, sent(1, { id: SONG_ID }), WENT_THROUGH)).toEqual([]);
  });

  it('keeps a failure sent after the change that went through', () => {
    const failed = recordOutcome([], sent(2, { id: SONG_ID }), refused());
    expect(recordOutcome(failed, sent(1, { id: SONG_ID }), WENT_THROUGH)).toEqual(failed);
  });

  it('reads a change with no variable', () => {
    expect(recordOutcome(fail(undefined), sent(2, undefined), WENT_THROUGH)).toEqual([]);
  });
});
