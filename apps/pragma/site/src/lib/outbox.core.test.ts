import { BALLOT_TOKEN_HEADER } from '@domain/ballot-token.core';
import { PRAGMA_REQUEST_HEADERS } from '@domain/request-headers.core';
import { describe, expect, it } from 'vitest';
import {
  buildSetAsideAnswer,
  buildWaitingChange,
  type ChangeRequest,
  compareChanges,
  isSetAsideAnswer,
  isWriteInProgress,
  describeAlert,
  isExpired,
  isLate,
  isOverdue,
  judgeAttempt,
  judgeServerError,
  readFinalAnswer,
  readApiRoot,
  readStoredAlerts,
  readStoredChanges,
  selectNewlyOverdue,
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

  it('reads a record written before a change could be sent again or counted its errors', () => {
    const { canSendAgain, serverErrors, ...older } = buildKeptChange({ canSendAgain: true });
    expect([canSendAgain, serverErrors]).toEqual([true, null]);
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

  it('keeps nothing of a visitor, whose token must not reach the disk', () => {
    const vote = {
      method: 'POST',
      body: '{}',
      headers: { ...JSON_HEADERS, [BALLOT_TOKEN_HEADER]: 'secret' },
    };
    const registration = {
      method: 'PATCH',
      body: '{}',
      headers: { ...JSON_HEADERS, [PRAGMA_REQUEST_HEADERS.registrationToken]: 'secret' },
    };
    expect(toChangeRequest('/api/audience/rounds/1/votes', vote, '')).toBeNull();
    const path = '/api/concert-registrations/registrations/1';
    expect(toChangeRequest(path, registration, '')).toBeNull();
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

describe('judgeServerError', () => {
  const MINUTE = 60_000;
  const failing = (count: number) =>
    buildKeptChange({ serverErrors: { count, since: 5 * MINUTE } });

  it('starts counting at the first 500, from the moment it came', () => {
    expect(judgeServerError(buildKeptChange(), 500, 5 * MINUTE)).toEqual({
      change: failing(1),
      isSetAside: false,
    });
  });

  it('sets a change aside at the fifth 500, once ten minutes have passed since the first', () => {
    expect(judgeServerError(failing(4), 500, 15 * MINUTE)).toEqual({
      change: failing(5),
      isSetAside: true,
    });
    expect(judgeServerError(failing(4), 500, 15 * MINUTE - 1).isSetAside).toBe(false);
    expect(judgeServerError(failing(3), 500, 60 * MINUTE).isSetAside).toBe(false);
  });

  it.each([200, 408, 409, 429, 501, 502, 503, 504])(
    'neither counts a %i nor sets anything aside on it',
    (status) => {
      const change = failing(20);
      const judged = judgeServerError(change, status, 60 * MINUTE);
      expect(judged.isSetAside).toBe(false);
      expect(judged.change).toBe(change);
    },
  );
});

describe('selectSettlement', () => {
  it.each([
    [true, true, 'refuse-restored'],
    [false, true, 'forget-restored'],
    [true, false, 'keep-refusal'],
    [false, false, 'forget'],
  ] as const)('refused %s, restored %s: %s', (isRefused, isRestored, settlement) => {
    expect(selectSettlement({ isRefused, isRestored })).toBe(settlement);
  });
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

  it('names the row a refused creation would have made', () => {
    const body = '{"id":"task-1","title":"Strings"}';
    const changes = [buildKeptChange({ state: 'refused', method: 'POST', body })];
    expect(summariseOutbox({ ...VIEW, changes }).refused[0]?.createdId).toBe('task-1');
  });

  it('describes the refusals of the member by the words they typed', () => {
    const changes = [
      buildKeptChange({ state: 'refused', canSendAgain: true }),
      buildKeptChange({
        key: 'b',
        state: 'refused',
        method: 'DELETE',
        body: '{"title":" ","name":"Gala","capacity":80}',
      }),
      buildKeptChange({ key: 'c', state: 'refused', body: '"text"' }),
      buildKeptChange({ key: 'd', state: 'refused', memberId: 'member-2' }),
    ];
    expect(summariseOutbox({ ...VIEW, changes }).refused).toEqual([
      {
        key: 'key-1',
        root: 'tasks',
        isDeletion: false,
        typedTexts: ['Strings'],
        typedNumbers: [],
        canSendAgain: true,
      },
      {
        key: 'b',
        root: 'tasks',
        isDeletion: true,
        typedTexts: ['Gala'],
        typedNumbers: [{ name: 'capacity', values: [80] }],
        canSendAgain: false,
      },
      {
        key: 'c',
        root: 'tasks',
        isDeletion: false,
        typedTexts: [],
        typedNumbers: [],
        canSendAgain: false,
      },
    ]);
  });
});

describe('selectNewlyOverdue', () => {
  it('names what waits for more than a day and was not reported yet', () => {
    const old = buildKeptChange({ key: 'old' });
    const reported = buildKeptChange({ key: 'reported', isOverdueReported: true });
    const young = buildKeptChange({ key: 'young', madeAt: 1 });
    expect(selectNewlyOverdue([old, reported, young], DAY + 1)).toEqual([old]);
  });
});

describe('readStoredAlerts', () => {
  it('reads back the alerts it understands and drops the rest', () => {
    const alert = describeAlert({ kind: 'overdue', change: buildKeptChange() });
    expect(readStoredAlerts([{ kind: 'overdue' }, alert, 'text'])).toEqual([alert]);
  });
});

describe('describeAlert', () => {
  const change = buildKeptChange();
  const written = { key: 'key-1', root: 'tasks', method: 'PUT' };

  it('tells where the change goes, the status of a refusal and the name of a storage error', () => {
    expect(describeAlert({ kind: 'refused', change, status: 409 })).toEqual({
      kind: 'refused',
      ...written,
      status: 409,
      errorName: null,
    });
    expect(describeAlert({ kind: 'overdue', change })).toEqual({
      kind: 'overdue',
      ...written,
      status: null,
      errorName: null,
    });
    const error = new DOMException('full', 'QuotaExceededError');
    expect(describeAlert({ kind: 'not-kept', change, error })).toEqual({
      kind: 'not-kept',
      ...written,
      status: null,
      errorName: 'QuotaExceededError',
    });
    expect(describeAlert({ kind: 'not-kept', change, error: 'text' }).errorName).toBeNull();
    expect(describeAlert({ kind: 'not-kept', change, error: new TypeError('x') }).errorName).toBe(
      'TypeError',
    );
  });

  it('names no change when the disk could not be read', () => {
    expect(describeAlert({ kind: 'not-read', error: new TypeError('x') })).toEqual({
      kind: 'not-read',
      key: null,
      root: null,
      method: null,
      status: null,
      errorName: 'TypeError',
    });
  });
});

describe('the answer of a change the outbox set aside', () => {
  it('is told apart from every answer the outbox gives back', async () => {
    const setAside = buildSetAsideAnswer();
    expect(isSetAsideAnswer(setAside)).toBe(true);
    expect(await setAside.json()).toEqual({ error: 'set-aside' });
    expect([200, 400, 404, 500].some((status) => isSetAsideAnswer({ status }))).toBe(false);
  });
});

describe('buildWaitingChange', () => {
  const request = { root: 'songs', method: 'POST', path: '/api/songs', body: '{}', headers: {} };
  const made = { key: 'key-1', memberId: 'member-1', madeAt: 100 };

  it('waits, never tried, dated by the clock', () => {
    expect(buildWaitingChange(request, { ...made, known: [], lastSequence: 0 })).toEqual({
      ...request,
      ...made,
      sequence: 100,
      state: 'waiting',
      canSendAgain: false,
      serverErrors: null,
      isOverdueReported: false,
    });
  });

  it('comes after every known change and the last one made, though the clock went back', () => {
    const known = [buildKeptChange({ sequence: 300 }), buildKeptChange({ sequence: 200 })];
    expect(buildWaitingChange(request, { ...made, known, lastSequence: 0 }).sequence).toBe(301);
    expect(buildWaitingChange(request, { ...made, known, lastSequence: 400 }).sequence).toBe(401);
  });
});
