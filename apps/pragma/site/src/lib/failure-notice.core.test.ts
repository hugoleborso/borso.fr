import { describe, expect, it } from 'vitest';
import { ApiError } from './api.client';
import { RefusedChangeError } from './band/change-runner.setup';
import { buildRefusedChange } from './band/refused-changes.test-utils';
import {
  type ChangeOutcome,
  type FailedChange,
  listReadFailures,
  isHeldForScreen,
  isUntoldOnScreen,
  isReadUnanswered,
  listUnsaid,
  readKeptRefusals,
  recordOutcome,
  selectFailedReadKey,
  selectUntoldChange,
  type SentChange,
  isShownOnScreen,
} from './failure-notice.core';
import { PasskeyPromptClosedError } from './passkey-prompt.utils';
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
  isHeld: false,
  isCutOff: false,
  isOffline: false,
  isOnMemberScreen: true,
} as const;

function sent(mutationId: number, variables: unknown, scopeId = 'songs'): SentChange {
  return { mutationId, scopeId, variables };
}

function refused(over: Partial<ChangeOutcome> = {}): ChangeOutcome {
  return {
    status: 'error',
    error: REFUSAL,
    ...over,
  };
}

const WENT_THROUGH = refused({ status: 'success', error: null });

function fail(variables: unknown, scopeId?: string): readonly FailedChange[] {
  return recordOutcome([], sent(1, variables, scopeId), refused());
}

const NOTHING_SAID = new WeakSet<object>();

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

describe('listReadFailures', () => {
  it('tells the failure of a read the shown screen waits for, by default', () => {
    expect(listReadFailures(FAILED_READ, REFUSAL, NOTHING_SAID)).toEqual([REFUSAL]);
    expect(listReadFailures(FAILED_READ, null, NOTHING_SAID)).toEqual([null]);
  });

  it('stays quiet for a read no screen shows, and for one that did not fail', () => {
    const hidden = { ...FAILED_READ, isShown: false };
    const answered = { ...FAILED_READ, status: 'success' } as const;
    expect(listReadFailures(hidden, REFUSAL, NOTHING_SAID)).toEqual([]);
    expect(listReadFailures(answered, REFUSAL, NOTHING_SAID)).toEqual([]);
  });

  it.each([
    [true, true, []],
    [true, false, [REFUSAL]],
    [false, true, [REFUSAL]],
  ])('with data held %s and the network gone %s, tells %o', (isHeld, isCutOff, told) => {
    const read = { ...FAILED_READ, isHeld, isCutOff };
    expect(listReadFailures(read, REFUSAL, NOTHING_SAID)).toEqual(told);
  });

  it.each([
    [false, true, [undefined]],
    [false, false, []],
    [true, true, []],
  ])(
    'with an answer whole for the screen %s and no network %s, tells %o',
    (isHeld, isOffline, told) => {
      const read = { ...FAILED_READ, status: 'success', isHeld, isOffline } as const;
      expect(listReadFailures(read, undefined, NOTHING_SAID)).toEqual(told);
    },
  );

  it('tells a visitor the cut read over held data, which no pill dates for them', () => {
    const read = { ...FAILED_READ, isHeld: true, isCutOff: true, isOnMemberScreen: false };
    expect(listReadFailures(read, REFUSAL, NOTHING_SAID)).toEqual([REFUSAL]);
  });

  it.each([
    [false, 'success', 'paused', [undefined]],
    [false, 'success', 'fetching', []],
    [false, 'pending', 'fetching', []],
    [true, 'success', 'paused', []],
  ] as const)(
    'on a member screen %s, tells a %s read that is %s as %o',
    (isOnMemberScreen, status, fetchStatus, told) => {
      const progress = { ...FRESH_READ, status, fetchStatus };
      const read = { ...FAILED_READ, ...progress, isHeld: true, isOffline: true, isOnMemberScreen };
      expect(listReadFailures(read, undefined, NOTHING_SAID)).toEqual(told);
    },
  );

  it('waits for the first try of a read, even with no network', () => {
    const read = { ...FAILED_READ, ...FRESH_READ, isOffline: true };
    expect(listReadFailures(read, undefined, NOTHING_SAID)).toEqual([]);
  });

  it('stays quiet only for the very error a sentence said', () => {
    const said = new WeakSet([REFUSAL]);
    const other = new Error('update 422');
    expect(listReadFailures(FAILED_READ, REFUSAL, said)).toEqual([]);
    expect(listReadFailures(FAILED_READ, other, said)).toEqual([other]);
  });
});

function watched(id: unknown, isActive = true) {
  return {
    queryKey: ['songs', 'preview', id],
    observers: [{ options: {} }],
    isActive: () => isActive,
  };
}

describe('isHeldForScreen', () => {
  const known = { options: { meta: { isPartMissing: false } } };
  const missing = { options: { meta: { isPartMissing: true } } };

  it.each([
    ['data every reader finds whole', [], [{ options: {} }, known], true],
    ['data that lacks the part one reader asks for', [], [known, missing], false],
    ['no data', undefined, [known], false],
  ])('judges %s', (_what, data, observers, isHeld) => {
    expect(isHeldForScreen(data, { observers, isActive: () => true })).toBe(isHeld);
  });
});

describe('isUntoldOnScreen', () => {
  const refusals = [{}, { createdId: SONG_ID }];

  it('leaves a read of the row a refused creation would have made to that refusal', () => {
    expect(isUntoldOnScreen(watched(SONG_ID), refusals)).toBe(false);
  });

  it('holds for the read of any other row, once a screen shows it', () => {
    expect(isUntoldOnScreen(watched(OTHER_SONG_ID), refusals)).toBe(true);
    expect(isUntoldOnScreen(watched(undefined), refusals)).toBe(true);
    expect(isUntoldOnScreen(watched(OTHER_SONG_ID, false), refusals)).toBe(false);
  });
});

describe('listUnsaid', () => {
  it('lists the errors of one sentence that no sentence said yet', () => {
    const other = new Error('other');
    expect(listUnsaid([REFUSAL, null, 'text', other], new WeakSet([other]))).toEqual([REFUSAL]);
    expect(listUnsaid(REFUSAL, NOTHING_SAID)).toEqual([REFUSAL]);
    expect(listUnsaid(null, NOTHING_SAID)).toEqual([]);
  });
});

describe('readKeptRefusals', () => {
  it('names the changes the phone still holds', () => {
    expect(
      readKeptRefusals([REFUSAL, new RefusedChangeError(buildRefusedChange(), false)]),
    ).toEqual(['key-1']);
  });
});

describe('selectUntoldChange', () => {
  it('has the sentence of the cause of the last failure nobody said', () => {
    const cut = new NetworkDropError('songs');
    const failed = [
      { mutationId: 1, identity: 'a', error: REFUSAL },
      { mutationId: 2, identity: 'b', error: cut },
    ];
    expect(selectUntoldChange(failed, NOTHING_SAID)).toBe('common.needsNetwork');
    expect(selectUntoldChange(failed, new WeakSet([cut]))).toBe('common.writeFailed');
    expect(selectUntoldChange(failed, new WeakSet([cut, REFUSAL]))).toBeNull();
  });

  it.each([
    [{ error: 'round-closed' }, 'audience.roundClosed'],
    [{ error: 'duplicate-vote' }, 'common.writeFailed'],
    [null, 'common.writeFailed'],
  ])('tells a refusal that carries %j as %s', (body, key) => {
    const error = new ApiError(409, 'vote 409', body);
    expect(selectUntoldChange([{ mutationId: 1, identity: 'a', error }], NOTHING_SAID)).toBe(key);
  });
});

describe('recordOutcome', () => {
  it('keeps a refused change with its error', () => {
    expect(fail({ id: SONG_ID })).toMatchObject([{ mutationId: 1, error: REFUSAL }]);
  });

  it.each([
    ['a change set aside', new RefusedChangeError(buildRefusedChange({ status: 500 }), true)],
    ['a refusal the phone kept', new RefusedChangeError(buildRefusedChange(), false)],
    ['a passkey prompt the member closed', new PasskeyPromptClosedError()],
  ])('leaves alone %s', (_case, error) => {
    expect(recordOutcome([], sent(1, {}), refused({ error }))).toEqual([]);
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

  it('holds two different creations as two failures', () => {
    const failed = recordOutcome(
      fail({ id: SONG_ID, title: 'a' }),
      sent(2, { id: OTHER_SONG_ID, title: 'b' }),
      refused(),
    );
    expect(failed).toHaveLength(2);
    expect(recordOutcome(failed, sent(3, { id: OTHER_SONG_ID, title: 'b' }), WENT_THROUGH)).toEqual(
      [failed[0]],
    );
  });

  it('keeps a failure sent after the change that went through', () => {
    const failed = recordOutcome([], sent(2, { id: SONG_ID }), refused());
    expect(recordOutcome(failed, sent(1, { id: SONG_ID }), WENT_THROUGH)).toEqual(failed);
  });

  it('reads a change with no variable', () => {
    expect(recordOutcome(fail(undefined), sent(2, undefined), WENT_THROUGH)).toEqual([]);
  });
});

describe('selectFailedReadKey', () => {
  const gone = new ApiError(404, 'song 404', null);
  const broken = new ApiError(500, 'song 500', null);

  it.each([
    ['nothing when every read was answered', [], null],
    ['that the record is gone when the server says so', [gone, gone], 'common.readGone'],
    [
      'that the data is late as soon as one read may still come',
      [gone, broken],
      'common.readFailed',
    ],
  ])('says %s', (_what, errors, key) => {
    expect(selectFailedReadKey(errors)).toBe(key);
  });
});

describe('isShownOnScreen', () => {
  const SCREEN = { options: {} };
  const AHEAD = { options: { meta: { isReadAhead: true } } };

  it.each([
    ['a screen reads it', [SCREEN], true, true],
    ['a screen reads what is also read ahead', [AHEAD, SCREEN], true, true],
    ['it is only read ahead', [AHEAD], true, false],
    ['nothing reads it', [], false, false],
    ['the screen that holds it waits to read', [SCREEN], false, false],
  ])('when %s', (_case, observers, isActive, isShown) => {
    expect(isShownOnScreen({ observers, isActive: () => isActive })).toBe(isShown);
  });
});
