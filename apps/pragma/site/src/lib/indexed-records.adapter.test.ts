import { describe, expect, it } from 'vitest';
import { createFakeRecordDatabase } from './fake-record-database.test-utils';
import { openRecordStore } from './indexed-records.adapter';

const SETTINGS = { databaseName: 'records', storeName: 'rows', keyPath: 'key' } as const;

function openStore() {
  const database = createFakeRecordDatabase(SETTINGS.keyPath);
  return { database, store: openRecordStore(database, SETTINGS) };
}

// @FollowsBlueprint test-pure-unit
describe('openRecordStore', () => {
  it('creates the store on the first opening and opens the database once', async () => {
    const { database, store } = openStore();

    await store.put({ key: 'a', text: 'one' });

    expect(await store.list()).toEqual([{ key: 'a', text: 'one' }]);
    expect(database.createdStores).toEqual(['rows:key']);
    expect(database.openings).toEqual(['records@1']);
  });

  it('removes one record by its key', async () => {
    const { store } = openStore();
    await store.put({ key: 'a' });
    await store.put({ key: 'b' });

    await store.remove('a');

    expect(await store.list()).toEqual([{ key: 'b' }]);
  });

  it.each(['error', 'abort'] as const)(
    'rejects with the reason of the database when a write ends in %s',
    async (writeEnds) => {
      const { database, store } = openStore();
      database.fail({ write: new DOMException('full', 'QuotaExceededError'), writeEnds });

      await expect(store.put({ key: 'a' })).rejects.toMatchObject({ name: 'QuotaExceededError' });
    },
  );

  it('names the step that failed when the database gives no reason', async () => {
    const { database, store } = openStore();
    database.fail({ open: 'unnamed' });
    await expect(store.list()).rejects.toThrow('indexeddb-open-failed');
    database.fail({ read: 'unnamed' });
    await expect(store.list()).rejects.toThrow('indexeddb-read-failed');
    database.fail({ write: 'unnamed' });
    await expect(store.remove('a')).rejects.toThrow('indexeddb-write-failed');
  });

  it('passes on the reason of a failed opening and of a failed read', async () => {
    const { database, store } = openStore();
    database.fail({ open: new DOMException('no', 'SecurityError') });
    await expect(store.list()).rejects.toMatchObject({ name: 'SecurityError' });
    database.fail({ read: new DOMException('no', 'DataError') });
    await expect(store.list()).rejects.toMatchObject({ name: 'DataError' });
  });

  it('opens the database again after a failure, so a closed connection does not stay broken', async () => {
    const { database, store } = openStore();
    database.fail({ write: new DOMException('closed', 'InvalidStateError') });
    await expect(store.put({ key: 'a' })).rejects.toThrow();
    database.fail({});

    await store.put({ key: 'b' });

    expect(database.openings).toHaveLength(2);
  });
});
