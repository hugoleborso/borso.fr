import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeRecordDatabase } from '../fake-record-database.test-utils';
import { openChangeStorage, type StorageFailure } from './change-storage.adapter';

function openStorage(memberId = 'anna', database = createFakeRecordDatabase('key')) {
  const report = vi.fn<(failure: StorageFailure) => void>();
  const onStored = vi.fn<(key: string, isOnDisk: boolean) => void>();
  const onListed = vi.fn<(records: readonly { readonly key: string }[]) => void>();
  const onWritten = vi.fn<() => void>();
  vi.stubGlobal('indexedDB', database);
  const settings = { memberId, report, onStored, onListed, onWritten };
  const storage = openChangeStorage(settings);
  const listed = () => onListed.mock.lastCall?.[0].map(({ key }) => key);
  return { database, storage, report, onStored, onWritten, listed };
}

// @FollowsBlueprint test-pure-unit
describe('openChangeStorage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('gives the changes back in the order they were made, after a restart', async () => {
    const { database, storage, onStored } = openStorage();
    await storage.set('tx:b', 'first');
    await storage.set('tx:a', 'second');
    await storage.set('tx:b', 'first, tried once');
    const reopened = openStorage('anna', database);
    expect(await reopened.storage.keys()).toEqual(['tx:b', 'tx:a']);
    expect(await reopened.storage.get('tx:b')).toBe('first, tried once');
    expect(onStored.mock.calls).toEqual([
      ['tx:b', true],
      ['tx:a', true],
      ['tx:b', true],
    ]);
    await reopened.storage.set('tx:aa', 'third');
    expect(await reopened.storage.keys()).toEqual(['tx:b', 'tx:a', 'tx:aa']);
  });

  it('never shows the changes of another member of the same phone, and keeps them', async () => {
    const { database, storage } = openStorage();
    await storage.set('tx:a', 'of Anna');
    const other = openStorage('ben', database);
    expect(await other.storage.keys()).toEqual([]);
    expect(await other.storage.get('tx:a')).toBeNull();
    await other.storage.clear();
    expect(database.rows.size).toBe(1);
  });

  it('lists the changes each time they change, and tells a write once it is over', async () => {
    const { database, storage, onWritten, listed } = openStorage();
    const writing = storage.set('tx:a', 'one');
    expect(listed()).toEqual(['tx:a']);
    expect(onWritten).not.toHaveBeenCalled();
    await writing;
    expect(onWritten).toHaveBeenCalledTimes(1);
    const other = openStorage('anna', database);
    await other.storage.keys();
    expect(other.listed()).toEqual(['tx:a']);
    expect(other.onWritten).not.toHaveBeenCalled();
    await storage.delete('tx:a');
    expect(listed()).toEqual([]);
    expect(onWritten).toHaveBeenCalledTimes(2);
  });

  it('reports once a change the disk keeps refusing', async () => {
    const { database, storage, report } = openStorage();
    database.fail({ write: new DOMException('full', 'QuotaExceededError') });
    await storage.set('tx:a', 'one');
    await storage.set('tx:a', 'one, tried once');
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('forgets a change that left', async () => {
    const { database, storage, listed } = openStorage();
    await storage.set('tx:a', 'one');
    await storage.set('tx:b', 'two');
    await storage.delete('tx:a');
    expect(listed()).toEqual(['tx:b']);
    expect(await storage.get('tx:a')).toBeNull();
    expect([...database.rows.keys()]).toEqual(['tx:b']);
    await storage.clear();
    expect(database.rows.size).toBe(0);
  });

  it('writes a change although the system closed the connection under it', async () => {
    const { database, storage, report } = openStorage();
    await storage.set('tx:a', 'one');
    database.closeConnections();
    await storage.set('tx:b', 'two');
    expect([...database.rows.keys()]).toEqual(['tx:a', 'tx:b']);
    expect(report).not.toHaveBeenCalled();
  });

  it('keeps a change in memory and says so when the disk refuses it, until a later write holds', async () => {
    const { database, storage, report, onStored } = openStorage();
    const error = new DOMException('full', 'QuotaExceededError');
    database.fail({ write: error });
    await storage.set('tx:a', 'one');
    expect(report.mock.calls).toEqual([[{ kind: 'not-kept', key: 'tx:a', error }]]);
    expect(onStored).toHaveBeenCalledWith('tx:a', false);
    expect(await storage.keys()).toEqual(['tx:a']);
    expect(await storage.get('tx:a')).toBe('one');
    database.fail({});
    await storage.set('tx:a', 'one, tried once');
    expect([...database.rows.keys()]).toEqual(['tx:a']);
    database.rows.clear();
    expect(await storage.keys()).toEqual([]);
  });

  it('says that the disk could not be read, and goes on with what it knows', async () => {
    const { database, storage, report } = openStorage();
    await storage.set('tx:a', 'one');
    const error = new DOMException('broken', 'UnknownError');
    database.fail({ read: error });
    expect(await storage.keys()).toEqual(['tx:a']);
    expect(report.mock.calls).toEqual([[{ kind: 'not-read', key: null, error }]]);
  });
});
