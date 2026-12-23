/** @DependsOnExternal browser-indexeddb */

interface RequestLike<Result> {
  readonly result: Result;
  readonly error: DOMException | null;
  addEventListener(type: 'success' | 'error', listener: () => void): void;
}

interface ObjectStoreLike {
  put(value: unknown): unknown;
  delete(key: string): unknown;
  getAll(): RequestLike<unknown[]>;
}

interface TransactionLike {
  readonly error: DOMException | null;
  objectStore(name: string): ObjectStoreLike;
  addEventListener(type: 'complete' | 'error' | 'abort', listener: () => void): void;
}

interface DatabaseLike {
  createObjectStore(name: string, options: { keyPath: string }): unknown;
  transaction(name: string, mode: IDBTransactionMode): TransactionLike;
}

interface OpenRequestLike extends RequestLike<DatabaseLike> {
  addEventListener(type: 'success' | 'error' | 'upgradeneeded', listener: () => void): void;
}

export interface DatabaseFactoryLike {
  open(name: string, version: number): OpenRequestLike;
}

export interface RecordStoreSettings {
  readonly databaseName: string;
  readonly storeName: string;
  readonly keyPath: string;
}

export interface RecordStore {
  readonly list: () => Promise<unknown[]>;
  readonly put: (record: unknown) => Promise<void>;
  readonly remove: (key: string) => Promise<void>;
}

const DATABASE_VERSION = 1;

function openDatabase(
  factory: DatabaseFactoryLike,
  settings: RecordStoreSettings,
): Promise<DatabaseLike> {
  return new Promise((resolve, reject) => {
    const request = factory.open(settings.databaseName, DATABASE_VERSION);
    request.addEventListener('upgradeneeded', () => {
      request.result.createObjectStore(settings.storeName, { keyPath: settings.keyPath });
    });
    request.addEventListener('success', () => resolve(request.result));
    request.addEventListener('error', () =>
      reject(request.error ?? new Error('indexeddb-open-failed')),
    );
  });
}

function awaitTransaction(transaction: TransactionLike): Promise<void> {
  return new Promise((resolve, reject) => {
    const fail = (): void => reject(transaction.error ?? new Error('indexeddb-write-failed'));
    transaction.addEventListener('complete', () => resolve());
    transaction.addEventListener('error', fail);
    transaction.addEventListener('abort', fail);
  });
}

function awaitRecords(request: RequestLike<unknown[]>): Promise<unknown[]> {
  return new Promise((resolve, reject) => {
    request.addEventListener('success', () => resolve(request.result));
    request.addEventListener('error', () =>
      reject(request.error ?? new Error('indexeddb-read-failed')),
    );
  });
}

// @FollowsBlueprint adapter-external-service
export function openRecordStore(
  factory: DatabaseFactoryLike,
  settings: RecordStoreSettings,
): RecordStore {
  const { storeName } = settings;
  let opened: Promise<DatabaseLike> | null = null;
  const database = (): Promise<DatabaseLike> => {
    opened ??= openDatabase(factory, settings);
    return opened;
  };
  const withDatabase = async <Result>(
    task: (connection: DatabaseLike) => Promise<Result>,
  ): Promise<Result> => {
    try {
      return await task(await database());
    } catch (error) {
      opened = null;
      throw error;
    }
  };
  const write = (change: (store: ObjectStoreLike) => void): Promise<void> =>
    withDatabase(async (connection) => {
      const transaction = connection.transaction(storeName, 'readwrite');
      change(transaction.objectStore(storeName));
      await awaitTransaction(transaction);
    });

  return {
    list: () =>
      withDatabase((connection) =>
        awaitRecords(connection.transaction(storeName, 'readonly').objectStore(storeName).getAll()),
      ),
    put: (record) => write((store) => store.put(record)),
    remove: (key) => write((store) => store.delete(key)),
  };
}
