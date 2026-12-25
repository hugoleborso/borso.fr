import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeRecordDatabase } from './fake-record-database.test-utils';
import { openOutboxStorage, readBrowserOutboxStorage, runInOneTab } from './outbox.adapter';
import type { KeptChange } from './outbox.core';

const CHANGE: KeptChange = {
  key: 'key-1',
  memberId: 'member-1',
  root: 'tasks',
  sequence: 1,
  method: 'PUT',
  path: '/api/tasks/task-1',
  body: '{"title":"Strings"}',
  headers: { 'content-type': 'application/json' },
  madeAt: 1,
  state: 'waiting',
  canSendAgain: false,
  serverErrors: null,
  isOverdueReported: false,
};

// @FollowsBlueprint test-pure-unit
describe('openOutboxStorage', () => {
  it('keeps a change on the disk until it is removed', async () => {
    const database = createFakeRecordDatabase('key');
    const storage = openOutboxStorage(database);

    expect(await storage.save(CHANGE)).toEqual({ kind: 'kept' });
    expect(database.openings).toEqual(['pragma-outbox@1']);
    expect(database.createdStores).toEqual(['changes:key']);
    expect(await openOutboxStorage(database).list()).toEqual({ kind: 'read', changes: [CHANGE] });

    expect(await storage.remove(CHANGE.key)).toBe(true);
    expect(await storage.list()).toEqual({ kind: 'read', changes: [] });
  });

  it('answers that a change was not kept, with the reason, when the disk is full', async () => {
    const database = createFakeRecordDatabase('key');
    const full = new DOMException('full', 'QuotaExceededError');
    database.fail({ write: full });
    const storage = openOutboxStorage(database);

    expect(await storage.save(CHANGE)).toEqual({ kind: 'not-kept', error: full });
    expect(database.rows.size).toBe(0);
    expect(await storage.remove(CHANGE.key)).toBe(false);
  });

  it('says that the database could not be read, instead of answering an empty queue', async () => {
    const database = createFakeRecordDatabase('key');
    database.fail({ read: 'unnamed' });
    expect(await openOutboxStorage(database).list()).toEqual({
      kind: 'not-read',
      error: new Error('indexeddb-read-failed'),
    });
  });
});

describe('a database that never answers', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('counts as not kept after two seconds, so the change still leaves', async () => {
    const database = createFakeRecordDatabase('key');
    database.goSilent();
    const saving = openOutboxStorage(database).save(CHANGE);

    await vi.advanceTimersByTimeAsync(1_999);
    const early = await Promise.race([saving, Promise.resolve('still-waiting')]);
    expect(early).toBe('still-waiting');
    await vi.advanceTimersByTimeAsync(1);

    expect(await saving).toEqual({
      kind: 'not-kept',
      error: new Error('indexeddb-did-not-answer'),
    });
  });

  it('is opened anew for the next read, because an opening without an answer stays without one', async () => {
    const database = createFakeRecordDatabase('key');
    database.goSilent();
    const storage = openOutboxStorage(database);
    const reading = storage.list();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(await reading).toEqual({
      kind: 'not-read',
      error: new Error('indexeddb-did-not-answer'),
    });

    database.answerAgain();
    expect(await storage.list()).toEqual({ kind: 'read', changes: [] });
  });

  it('leaves no timer behind once the database answered', async () => {
    await openOutboxStorage(createFakeRecordDatabase('key')).save(CHANGE);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('readBrowserOutboxStorage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses the database of the browser', async () => {
    const database = createFakeRecordDatabase('key');
    vi.stubGlobal('indexedDB', database);
    await readBrowserOutboxStorage().save(CHANGE);
    expect([...database.rows.keys()]).toEqual(['key-1']);
  });

  it('keeps nothing and says so where the browser has no database', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const storage = readBrowserOutboxStorage();

    expect(await storage.save(CHANGE)).toEqual({
      kind: 'not-kept',
      error: new Error('indexeddb-absent'),
    });
    expect(await storage.list()).toEqual({ kind: 'read', changes: [] });
    expect(await storage.remove('key-1')).toBe(true);
  });
});

describe('runInOneTab', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('holds the lock of the lane while the task runs', async () => {
    const request = vi.fn((_name: string, task: () => Promise<string>) => task());
    vi.stubGlobal('navigator', { locks: { request } });

    expect(await runInOneTab('tasks', () => Promise.resolve('done'))).toBe('done');
    expect(request.mock.calls[0]?.[0]).toBe('pragma-outbox:tasks');
  });

  it('runs the task at once in a browser without locks', async () => {
    vi.stubGlobal('navigator', {});
    expect(await runInOneTab('tasks', () => Promise.resolve('done'))).toBe('done');
  });
});
