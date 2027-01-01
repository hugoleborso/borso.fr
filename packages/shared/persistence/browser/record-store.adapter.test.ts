import { IDBFactory, IDBRequest } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  hasBrowserDatabase,
  openRecordStore,
  type RecordStore,
  type RecordStoreSettings,
} from './record-store.adapter';

const SETTINGS = { databaseName: 'notes', storeName: 'note', keyPath: 'id' } as const;

function abortWithoutReason(transaction: IDBTransaction): void {
  queueMicrotask(() => transaction.abort());
}

function abortForUnknownError(transaction: IDBTransaction): void {
  vi.spyOn(transaction, 'error', 'get').mockReturnValue(new DOMException('gone', 'UnknownError'));
  queueMicrotask(() => transaction.abort());
}

function buildFactoryAborting(
  abortedTransactions: number,
  abort: (transaction: IDBTransaction) => void = abortWithoutReason,
): IDBFactory {
  const factory = new IDBFactory();
  let abortsLeft = abortedTransactions;
  const openDatabase = factory.open.bind(factory);
  vi.spyOn(factory, 'open').mockImplementation((name, version) => {
    const request = openDatabase(name, version);
    request.addEventListener('success', () => {
      const database = request.result;
      const startTransaction = database.transaction.bind(database);
      vi.spyOn(database, 'transaction').mockImplementation((stores, mode) => {
        const transaction = startTransaction(stores, mode);
        if (abortsLeft > 0) {
          abortsLeft -= 1;
          abort(transaction);
        }
        return transaction;
      });
    });
    return request;
  });
  return factory;
}

function openOn(factory: IDBFactory | undefined, settings: RecordStoreSettings): RecordStore {
  vi.stubGlobal('indexedDB', factory);
  return openRecordStore(settings);
}

function answerNextOpeningNever(factory: IDBFactory): void {
  const unheard = Object.assign(new IDBFactory().open('unheard'), {
    addEventListener: () => undefined,
  });
  vi.mocked(factory).open.mockReturnValueOnce(unheard);
}

function buildNamedError(operation: string, cause: unknown): Error {
  return new Error(`notes failed to ${operation}`, { cause });
}

function countOpenings(factory: IDBFactory): number {
  return vi.mocked(factory).open.mock.calls.length;
}

// @FollowsBlueprint test-pure-unit
describe('openRecordStore', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('puts records by key, lists them and removes one', async () => {
    const store = openOn(new IDBFactory(), SETTINGS);
    await store.put([{ id: 'b' }, { id: 'a', text: 'first' }]);
    await store.put([{ id: 'a', text: 'replaced' }]);
    await expect(store.list()).resolves.toEqual([{ id: 'a', text: 'replaced' }, { id: 'b' }]);
    await store.remove('a');
    await expect(store.list()).resolves.toEqual([{ id: 'b' }]);
  });

  it.each([
    ['without a reason', abortWithoutReason],
    ['with an unknown error', abortForUnknownError],
  ])('writes again when the browser aborts the write %s', async (_reason, abort) => {
    const store = openOn(buildFactoryAborting(2, abort), SETTINGS);
    await store.put([{ id: 'a' }]);
    await expect(store.list()).resolves.toEqual([{ id: 'a' }]);
  });

  it('reads again when the browser aborts the read', async () => {
    const store = openOn(buildFactoryAborting(1), SETTINGS);
    await expect(store.list()).resolves.toEqual([]);
  });

  it('writes again at once, even while the app is off screen', async () => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const store = openOn(buildFactoryAborting(1), SETTINGS);
    await store.put([{ id: 'a' }]);
    await expect(store.list()).resolves.toEqual([{ id: 'a' }]);
  });

  it('keeps the order of the writes when one database is opened twice', async () => {
    const factory = buildFactoryAborting(1);
    const writing = openOn(factory, SETTINGS).put([{ id: 'a' }]);
    const removing = openOn(factory, SETTINGS).remove('a');
    await Promise.all([writing, removing]);
    await expect(openOn(factory, SETTINGS).list()).resolves.toEqual([]);
  });

  it('lets another database write while one waits for its turn', async () => {
    const factory = buildFactoryAborting(0);
    answerNextOpeningNever(factory);
    void openOn(factory, SETTINGS).put([{ id: 'a' }]);
    const other = openOn(factory, { ...SETTINGS, databaseName: 'other' });
    await expect(other.put([{ id: 'b' }])).resolves.toBeUndefined();
  });

  it('lets the next operation run once a caller stops waiting for a silent browser', async () => {
    const factory = buildFactoryAborting(0);
    answerNextOpeningNever(factory);
    const store = openOn(factory, SETTINGS);
    const abandonment = new AbortController();
    void store.put([{ id: 'a' }], abandonment.signal);
    const listing = store.list();
    await vi.waitFor(() => expect(countOpenings(factory)).toBe(1));
    abandonment.abort();
    await expect(listing).resolves.toEqual([]);
  });

  it('keeps the order when a caller stops waiting for its turn', async () => {
    const store = openOn(buildFactoryAborting(1), SETTINGS);
    const abandonment = new AbortController();
    const writing = store.put([{ id: 'a' }]);
    const listing = store.list(abandonment.signal);
    const removing = store.remove('a');
    abandonment.abort(new Error('waited too long'));
    await expect(listing).rejects.toThrow('waited too long');
    await Promise.all([writing, removing]);
    await expect(store.list()).resolves.toEqual([]);
  });

  it('closes its connection, so the browser can delete the database', async () => {
    const factory = new IDBFactory();
    await openOn(factory, SETTINGS).put([{ id: 'a' }]);
    const deleting = factory.deleteDatabase(SETTINGS.databaseName);
    const deleted = new Promise((resolve) => {
      deleting.addEventListener('success', () => resolve('deleted'));
      deleting.addEventListener('blocked', () => resolve('blocked'));
    });
    await expect(deleted).resolves.toBe('deleted');
  });

  it('starts nothing for a caller that stopped waiting, and lets the next one write', async () => {
    const factory = buildFactoryAborting(0);
    const store = openOn(factory, SETTINGS);
    const abandonment = new AbortController();
    const writing = store.put([{ id: 'a' }], abandonment.signal);
    const removing = store.remove('a');
    queueMicrotask(() => {
      expect(countOpenings(factory)).toBe(1);
      abandonment.abort(new Error('waited too long'));
    });
    await expect(writing).rejects.toThrow('waited too long');
    await removing;
    await expect(store.list()).resolves.toEqual([]);
    const openings = countOpenings(factory);
    await expect(store.put([{ id: 'b' }], abandonment.signal)).rejects.toThrow('waited too long');
    expect(countOpenings(factory)).toBe(openings);
  });

  it('gives up at the third interruption, with the reason of the browser', async () => {
    const named = openOn(buildFactoryAborting(3, abortForUnknownError), SETTINGS);
    await expect(named.put([{ id: 'a' }])).rejects.toMatchObject({ name: 'UnknownError' });
    await expect(named.put([{ id: 'a' }])).resolves.toBeUndefined();
    const silent = openOn(buildFactoryAborting(6), SETTINGS);
    await expect(silent.put([{ id: 'a' }])).rejects.toThrow('indexeddb-write-failed');
    await expect(silent.list()).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('fails with the error of the app, which names the operation', async () => {
    const named = { ...SETTINGS, buildError: buildNamedError };
    const absent = openOn(undefined, named);
    await expect(absent.list()).rejects.toMatchObject({
      message: 'notes failed to open',
      cause: new Error('indexeddb-absent'),
    });
    const refused = openOn(new IDBFactory(), named);
    await expect(refused.put([{ id: () => 'a' }])).rejects.toThrow('notes failed to write');
    const unread = openOn(buildFactoryAborting(3), named);
    await expect(unread.list()).rejects.toThrow('notes failed to read');
  });

  it('names the step that failed when the browser gives no reason', async () => {
    const store = openOn(buildFactoryAborting(3), SETTINGS);
    vi.spyOn(IDBRequest.prototype, 'error', 'get').mockReturnValue(null);
    await expect(store.list()).rejects.toThrow('indexeddb-read-failed');
    const factory = new IDBFactory();
    await new Promise((resolve) => {
      factory.open(SETTINGS.databaseName, 2).addEventListener('success', resolve);
    });
    await expect(openOn(factory, SETTINGS).list()).rejects.toThrow('indexeddb-open-failed');
  });

  it('fails when the browser refuses to open the database', async () => {
    const factory = new IDBFactory();
    await new Promise<void>((resolve) => {
      const request = factory.open(SETTINGS.databaseName, 2);
      request.addEventListener('success', () => {
        request.result.close();
        resolve();
      });
    });
    await expect(openOn(factory, SETTINGS).list()).rejects.toMatchObject({
      name: 'VersionError',
    });
    const named = openOn(factory, { ...SETTINGS, buildError: buildNamedError });
    await expect(named.list()).rejects.toThrow('notes failed to open');
  });
});

// @FollowsBlueprint test-pure-unit
describe('hasBrowserDatabase', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('says whether the browser has a database', () => {
    vi.stubGlobal('indexedDB', undefined);
    expect(hasBrowserDatabase()).toBe(false);
    vi.stubGlobal('indexedDB', new IDBFactory());
    expect(hasBrowserDatabase()).toBe(true);
  });
});

// @FollowsBlueprint test-pure-unit
describe('the module', () => {
  it('hands out no database, connection or transaction', async () => {
    const factory = new IDBFactory();
    const store = openOn(factory, SETTINGS);
    expect(Object.keys(store)).toEqual(['list', 'put', 'remove']);
    const module = await import('./record-store.adapter');
    expect(Object.keys(module).toSorted()).toEqual(['hasBrowserDatabase', 'openRecordStore']);
    vi.unstubAllGlobals();
  });
});
