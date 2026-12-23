import { PRAGMA_REQUEST_HEADERS } from '@domain/request-headers.core';
import { describe, expect, it } from 'vitest';
import {
  type ChangeRequest,
  compareChanges,
  hasLaterChange,
  isWriteInProgress,
  countServerFailures,
  describeAlert,
  isExpired,
  isLate,
  isOverdue,
  judgeAttempt,
  mergeChanges,
  readFinalAnswer,
  readApiRoot,
  readStoredChanges,
  selectNextChange,
  selectSettlement,
  selectWaitingChanges,
  summariseOutbox,
  toChangeRequest,
  toRequestInit,
} from './outbox.core';
import { buildKeptChange } from './outbox.test-utils';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const JSON_HEADERS = { 'Content-Type': 'application/json' };

// @FollowsBlueprint test-pure-unit
describe('readApiRoot', () => {
  it('reads the segment after /api, without the query', () => {
    expect(readApiRoot('/api/setlists/abc/entries')).toBe('setlists');
    expect(readApiRoot('/api/tasks?done=1')).toBe('tasks');
    expect(readApiRoot('/api')).toBe('');
  });
});

describe('readStoredChanges', () => {
  it('reads back a kept change and drops a record it cannot read', () => {
    const change = buildKeptChange();
    expect(readStoredChanges([change, { key: 'broken' }, null])).toEqual([change]);
  });

  it.each(['key', 'memberId'])('drops a record with an empty %s', (field) => {
    expect(readStoredChanges([{ ...buildKeptChange(), [field]: '' }])).toEqual([]);
  });

  it('reads a record written before a change could be sent again', () => {
    const { canSendAgain, ...older } = buildKeptChange({ canSendAgain: true });
    expect(canSendAgain).toBe(true);
    expect(readStoredChanges([older])).toEqual([buildKeptChange()]);
  });
});

describe('toChangeRequest', () => {
  const BASE = 'https://pragma.test';

  it('describes a write to the API', () => {
    const init = { method: 'put', body: '{"title":"A"}', headers: JSON_HEADERS };
    expect(toChangeRequest(`${BASE}/api/tasks/1`, init, BASE)).toEqual({
      root: 'tasks',
      method: 'PUT',
      path: '/api/tasks/1',
      body: '{"title":"A"}',
      headers: { 'content-type': 'application/json' },
    } satisfies ChangeRequest);
  });

  it('keeps a write without a body and the identifier of the realtime client', () => {
    const init = {
      method: 'DELETE',
      headers: { [PRAGMA_REQUEST_HEADERS.realtimeClient]: 'client-1' },
    };
    const request = toChangeRequest('/api/tasks/1', init, '');
    expect(request?.body).toBeNull();
    expect(Object.values(request?.headers ?? {})).toEqual(['client-1']);
  });

  it.each([
    ['a read', '/api/tasks', undefined],
    [
      'a password sent with a query',
      '/api/me/password?from=account',
      { method: 'PUT', body: '{}' },
    ],
    ['a password', '/api/me/password', { method: 'PUT', body: '{}' }],
    ['another site', 'https://other.test/api/tasks', { method: 'POST', body: '{}' }],
    ['a file', '/api/tasks', { method: 'POST', body: new Blob(['a']) }],
    [
      'a header that may hold a token',
      '/api/tasks',
      {
        method: 'POST',
        body: '{}',
        headers: { ...JSON_HEADERS, Authorization: 'Bearer secret' },
      },
    ],
  ])('keeps nothing of %s', (_case, url, init) => {
    expect(toChangeRequest(url, init, '')).toBeNull();
  });

  it('keeps nothing of a request that names no method, or goes to another site', () => {
    expect(toChangeRequest('/api/tasks', { headers: JSON_HEADERS }, '')).toBeNull();
    const init = { method: 'POST', body: '{}' };
    expect(toChangeRequest('https://others.test/api/tasks', init, BASE)).toBeNull();
    expect(toChangeRequest(`${BASE}/api/tasks`, init, BASE)).not.toBeNull();
  });

  it('keeps nothing of an address that is not a text', () => {
    expect(toChangeRequest(new URL(`${BASE}/api/tasks`), { method: 'POST' }, BASE)).toBeNull();
  });
});

describe('toRequestInit', () => {
  it('sends the key of the change beside its own headers', () => {
    expect(toRequestInit(buildKeptChange())).toEqual({
      method: 'PUT',
      credentials: 'include',
      headers: { 'content-type': 'application/json', 'idempotency-key': 'key-1' },
      body: '{"title":"Strings"}',
    });
  });
});

describe('the order of the changes', () => {
  it('is the order they were made, then the key', () => {
    const first = buildKeptChange({ key: 'z', sequence: 1 });
    const second = buildKeptChange({ key: 'a', sequence: 2 });
    const twin = buildKeptChange({ key: 'b', sequence: 2 });
    expect([twin, second, first].toSorted(compareChanges)).toEqual([first, second, twin]);
  });

  it('prefers what this tab knows over the disk, and keeps the order', () => {
    const stored = [buildKeptChange({ key: 'b', sequence: 2 }), buildKeptChange({ key: 'a' })];
    const refused = buildKeptChange({ key: 'a', state: 'refused' });
    expect(mergeChanges(stored, [refused])).toEqual([refused, stored[0]]);
  });
});

describe('selectWaitingChanges', () => {
  it('keeps the waiting changes of the signed-in member alone', () => {
    const mine = buildKeptChange();
    const others = buildKeptChange({ key: 'b', memberId: 'member-2' });
    const refused = buildKeptChange({ key: 'c', state: 'refused' });
    expect(selectWaitingChanges([mine, others, refused], 'member-1')).toEqual([mine]);
    expect(selectWaitingChanges([mine], null)).toEqual([]);
  });
});

describe('hasLaterChange', () => {
  it('finds a change made after this one under the same root', () => {
    const change = buildKeptChange({ sequence: 2 });
    const later = buildKeptChange({ key: 'b', sequence: 3 });
    expect(hasLaterChange([change, later], change)).toBe(true);
    expect(hasLaterChange([change, { ...later, root: 'songs' }], change)).toBe(false);
    expect(hasLaterChange([change, { ...later, sequence: 1 }], change)).toBe(false);
  });
});

describe('selectNextChange', () => {
  const creation = buildKeptChange({
    key: 'song',
    root: 'songs',
    method: 'POST',
    path: '/api/songs',
    body: '{"id":"song-9","title":"New"}',
    sequence: 1,
  });
  const append = buildKeptChange({
    key: 'append',
    root: 'setlists',
    method: 'POST',
    path: '/api/setlists/a/entries/batch',
    body: '{"songIds":["song-9"]}',
    sequence: 2,
  });

  it('answers the oldest change of the root', () => {
    expect(selectNextChange([creation, append], 'songs')).toEqual({
      kind: 'next',
      change: creation,
    });
    expect(selectNextChange([creation], 'tasks')).toEqual({ kind: 'none' });
  });

  it('holds a change that names a row another root has not created yet', () => {
    expect(selectNextChange([creation, append], 'setlists')).toEqual({ kind: 'blocked' });
    const byPath = { ...append, path: '/api/setlists/song-9', body: null };
    expect(selectNextChange([creation, byPath], 'setlists')).toEqual({ kind: 'blocked' });
  });

  it('holds nothing when the other change is later, creates no row or names another one', () => {
    const next = { kind: 'next', change: append };
    expect(selectNextChange([append, { ...creation, sequence: 3 }], 'setlists')).toEqual(next);
    expect(selectNextChange([{ ...creation, method: 'PUT' }, append], 'setlists')).toEqual(next);
    const clearing = { ...append, body: '{"note":null}' };
    expect(selectNextChange([{ ...creation, method: 'PUT' }, clearing], 'setlists')).toEqual({
      kind: 'next',
      change: clearing,
    });
    const other = { ...creation, body: '{"id":"song-1"}' };
    expect(selectNextChange([other, append], 'setlists')).toEqual(next);
    expect(selectNextChange([{ ...creation, body: 'no json' }, append], 'setlists')).toEqual(next);
    expect(selectNextChange([{ ...creation, body: null }, append], 'setlists')).toEqual(next);
    const emptied = { ...append, method: 'DELETE', body: null };
    expect(selectNextChange([creation, emptied], 'setlists')).toEqual({
      kind: 'next',
      change: emptied,
    });
    expect(selectNextChange([{ ...creation, body: '{"id":" "}' }, append], 'setlists')).toEqual(
      next,
    );
  });

  it('never holds a change behind the creation that leaves in the same lane', () => {
    const edit = { ...append, root: 'songs' };
    expect(selectNextChange([edit, creation], 'songs')).toEqual({ kind: 'next', change: edit });
    expect(selectNextChange([creation, edit], 'songs')).toEqual({
      kind: 'next',
      change: creation,
    });
  });
});

describe('judgeAttempt', () => {
  it.each([408, 429, 500, 502, 503, 504])('sends again after a %i', (status) => {
    expect(judgeAttempt(status)).toBe('retry');
  });

  it.each([200, 201, 204, 304])('takes a %i as done', (status) => {
    expect(judgeAttempt(status)).toBe('accepted');
  });

  it.each([400, 403, 404, 409, 422, 501])('takes a %i as a refusal', (status) => {
    expect(judgeAttempt(status)).toBe('refused');
  });
});

describe('isWriteInProgress', () => {
  it('reads only the answer given while the first send is processed', () => {
    expect(isWriteInProgress(503, { error: 'write-in-progress' })).toBe(true);
    expect(isWriteInProgress(503, { error: 'database-starting' })).toBe(false);
    expect(isWriteInProgress(503, null)).toBe(false);
    expect(isWriteInProgress(503, 'write-in-progress')).toBe(false);
    expect(isWriteInProgress(409, { error: 'write-in-progress' })).toBe(false);
  });
});

describe('readFinalAnswer', () => {
  it('takes a missing row as done only when the deletion is sent again', () => {
    const deletion = buildKeptChange({ method: 'DELETE', body: null });
    const update = buildKeptChange({ method: 'PUT' });
    const missing = new Response(null, { status: 404 });
    const refused = new Response(null, { status: 409 });
    expect(readFinalAnswer(deletion, missing, true).status).toBe(200);
    expect(readFinalAnswer(deletion, missing, false)).toBe(missing);
    expect(readFinalAnswer(update, missing, true)).toBe(missing);
    expect(readFinalAnswer(deletion, refused, true)).toBe(refused);
  });
});

describe('countServerFailures', () => {
  it('gives up at the fifth answered server failure', () => {
    expect(countServerFailures(500, 3)).toEqual({
      failures: 4,
      hasGivenUp: false,
      isSettled: false,
    });
    expect(countServerFailures(503, 4)).toEqual({
      failures: 5,
      hasGivenUp: true,
      isSettled: true,
    });
  });

  it('never counts a request to slow down', () => {
    expect(countServerFailures(429, 4)).toEqual({
      failures: 4,
      hasGivenUp: false,
      isSettled: false,
    });
  });

  it('settles on an answer, whatever failed before', () => {
    const settled = { failures: 4, hasGivenUp: false, isSettled: true };
    expect(countServerFailures(200, 4)).toEqual(settled);
    expect(countServerFailures(422, 4)).toEqual(settled);
  });
});

describe('selectSettlement', () => {
  it.each([
    [true, true, true, 'refuse-restored'],
    [false, true, true, 'forget-restored'],
    [true, false, true, 'keep-refusal'],
    [true, false, false, 'forget'],
    [false, false, true, 'forget'],
  ] as const)(
    'refused %s, restored %s, screen gone %s: %s',
    (isRefused, isRestored, hasScreenMovedOn, settlement) => {
      expect(selectSettlement({ isRefused, isRestored, hasScreenMovedOn })).toBe(settlement);
    },
  );
});

describe('the age of a change', () => {
  const change = buildKeptChange({ madeAt: 1_000 });
  it.each([
    ['late from two seconds', isLate, 2_000, 1_999],
    ['overdue after a day', isOverdue, DAY + 1, DAY],
    ['expired after fourteen days', isExpired, 14 * DAY + 1, 14 * DAY],
  ] as const)('is %s', (_case, isOld, oldAge, youngAge) => {
    expect(isOld(change, 1_000 + oldAge)).toBe(true);
    expect(isOld(change, 1_000 + youngAge)).toBe(false);
  });
});

describe('summariseOutbox', () => {
  const VIEW = { memberId: 'member-1', isOnline: true, now: 0 };

  it('counts a change only once it is late, so a normal write shows nothing', () => {
    const changes = [buildKeptChange(), buildKeptChange({ key: 'b', root: 'songs' })];
    expect(summariseOutbox({ ...VIEW, changes })).toEqual({
      waitingCount: 0,
      waitingRoots: ['tasks', 'songs'],
      refused: [],
    });
    expect(summariseOutbox({ ...VIEW, changes, now: 2_000 }).waitingCount).toBe(2);
  });

  it('counts every waiting change with no network, and names each root once', () => {
    const changes = [buildKeptChange(), buildKeptChange({ key: 'b' })];
    const snapshot = summariseOutbox({ ...VIEW, changes, isOnline: false });
    expect(snapshot.waitingCount).toBe(2);
    expect(snapshot.waitingRoots).toEqual(['tasks']);
  });

  it('describes the refusals of the member by the words they typed', () => {
    const changes = [
      buildKeptChange({ state: 'refused', canSendAgain: true }),
      buildKeptChange({ key: 'b', state: 'refused', body: '{"title":" ","name":"Gala"}' }),
      buildKeptChange({ key: 'c', state: 'refused', body: '"text"' }),
      buildKeptChange({ key: 'd', state: 'refused', memberId: 'member-2' }),
    ];
    expect(summariseOutbox({ ...VIEW, changes }).refused).toEqual([
      { key: 'key-1', root: 'tasks', title: 'Strings', canSendAgain: true },
      { key: 'b', root: 'tasks', title: 'Gala', canSendAgain: false },
      { key: 'c', root: 'tasks', title: null, canSendAgain: false },
    ]);
  });

  it.each(['title', 'name', 'firstName', 'label', 'text', 'body', 'notes'])(
    'finds the words in the field %s',
    (field) => {
      const body = JSON.stringify({ [field]: 'Words' });
      const changes = [buildKeptChange({ state: 'refused', body })];
      expect(summariseOutbox({ ...VIEW, changes }).refused[0]?.title).toBe('Words');
    },
  );
});

describe('describeAlert', () => {
  const change = buildKeptChange();
  it('tells the status of a refusal and the name of a storage error, nothing else', () => {
    expect(describeAlert({ kind: 'refused', change, status: 409 })).toEqual({
      status: 409,
      errorName: null,
    });
    expect(describeAlert({ kind: 'overdue', change })).toEqual({ status: null, errorName: null });
    const error = new DOMException('full', 'QuotaExceededError');
    expect(describeAlert({ kind: 'not-kept', change, error })).toEqual({
      status: null,
      errorName: 'QuotaExceededError',
    });
    expect(describeAlert({ kind: 'not-kept', change, error: 'text' }).errorName).toBeNull();
    expect(describeAlert({ kind: 'not-kept', change, error: new TypeError('x') }).errorName).toBe(
      'TypeError',
    );
  });
});
