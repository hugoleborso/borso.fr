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
  addEventListener(type: 'complete' | 'abort', listener: () => void): void;
}

interface DatabaseLike {
  createObjectStore(name: string, options: { keyPath: string }): unknown;
  transaction(name: string, mode: IDBTransactionMode): TransactionLike;
  close(): void;
}

interface OpenRequestLike extends RequestLike<DatabaseLike> {
  addEventListener(type: 'success' | 'error' | 'upgradeneeded', listener: () => void): void;
}

interface DatabaseFactoryLike {
  open(name: string, version: number): OpenRequestLike;
}

export type RecordOperation = 'open' | 'read' | 'write';

export interface RecordStoreSettings {
  readonly databaseName: string;
  readonly storeName: string;
  readonly keyPath: string;
  readonly buildError?: (operation: RecordOperation, cause: unknown) => unknown;
}

export interface RecordStore {
  readonly list: (abandonment?: AbortSignal) => Promise<unknown[]>;
  readonly put: (records: readonly unknown[], abandonment?: AbortSignal) => Promise<void>;
  readonly remove: (key: string, abandonment?: AbortSignal) => Promise<void>;
}

const DATABASE_VERSION = 1;
const MOST_ATTEMPTS = 3;

const lastTurns = new WeakMap<DatabaseFactoryLike, Map<string, Promise<unknown>>>();

function readBrowserDatabase(): DatabaseFactoryLike | undefined {
  return typeof indexedDB === 'undefined' ? undefined : indexedDB;
}

function awaitAbandonment(abandonment: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve) => {
    abandonment?.addEventListener('abort', () => resolve());
  });
}

function takeTurn<Result>(
  factory: DatabaseFactoryLike,
  databaseName: string,
  run: () => Promise<Result>,
  abandonment: AbortSignal | undefined,
): Promise<Result> {
  const turns = lastTurns.get(factory) ?? new Map<string, Promise<unknown>>();
  lastTurns.set(factory, turns);
  const previousTurn = turns.get(databaseName) ?? Promise.resolve();
  const answer = previousTurn.then(run);
  const isOver = previousTurn
    .then(() => Promise.race([answer, awaitAbandonment(abandonment)]))
    .catch(() => undefined);
  turns.set(databaseName, isOver);
  return answer;
}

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

function awaitWrite(transaction: TransactionLike): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.addEventListener('complete', () => resolve());
    transaction.addEventListener('abort', () =>
      reject(transaction.error ?? new Error('indexeddb-write-failed')),
    );
  });
}

function awaitRecords(transaction: TransactionLike, storeName: string): Promise<unknown[]> {
  return new Promise((resolve, reject) => {
    const request = transaction.objectStore(storeName).getAll();
    request.addEventListener('success', () => resolve(request.result));
    request.addEventListener('error', () =>
      reject(request.error ?? new Error('indexeddb-read-failed')),
    );
  });
}

async function replayInterrupted<Result>(
  attempt: () => Promise<Result>,
  attemptsLeft = MOST_ATTEMPTS,
): Promise<Result> {
  try {
    return await attempt();
  } catch (error) {
    if (attemptsLeft === 1) throw error;
  }
  return await replayInterrupted(attempt, attemptsLeft - 1);
}

/**
 * @Blueprint adapter-browser-database
 * @BlueprintName The One Browser Database Adapter
 * @BlueprintUsage Use as the only file that names `indexedDB`. Every site opens its records with `openRecordStore(settings)` from `@borso/shared/persistence/browser/record-store`, and `borso/no-browser-storage-outside-adapter` refuses the name anywhere else in a site, in a `domain/` folder and in `packages/shared`.
 * @BlueprintDescription The module finds the database itself and exports neither it, nor a connection, nor a transaction, so a caller has no abort to interpret. A phone that suspends the app aborts the transaction in progress, with or without a reason, and the page learns it once the storage runs again. That abort is one transaction rolled back, never a broken database, so each operation is replayed at once on a new connection, three attempts in all. The operations of one database run in their order in a tab, however many times it is opened, so a replayed write never lands after a later removal. A caller that stops waiting aborts the signal it gave: the operation starts nothing more and lets the next one run. Only the third failure reaches the caller, with the browser's reason, through `buildError` when the app names its own errors.
 * @DependsOnExternal browser-indexeddb
 */
export function openRecordStore(settings: RecordStoreSettings): RecordStore {
  const factory = readBrowserDatabase();
  const { databaseName, storeName, buildError = (_operation, cause) => cause } = settings;

  async function nameFailure<Result>(
    operation: RecordOperation,
    start: () => Promise<Result>,
  ): Promise<Result> {
    try {
      return await start();
    } catch (error) {
      throw buildError(operation, error);
    }
  }

  async function inOrder<Result>(
    operation: RecordOperation,
    run: (connection: DatabaseLike) => Promise<Result>,
    abandonment: AbortSignal | undefined,
  ): Promise<Result> {
    if (factory === undefined) throw buildError('open', new Error('indexeddb-absent'));
    const attempt = async (): Promise<Result> => {
      abandonment?.throwIfAborted();
      const connection = await nameFailure('open', () => openDatabase(factory, settings));
      try {
        abandonment?.throwIfAborted();
        return await nameFailure(operation, async () => run(connection));
      } finally {
        connection.close();
      }
    };
    return await takeTurn(factory, databaseName, () => replayInterrupted(attempt), abandonment);
  }

  const write = (
    change: (store: ObjectStoreLike) => void,
    abandonment: AbortSignal | undefined,
  ): Promise<void> =>
    inOrder(
      'write',
      (connection) => {
        const transaction = connection.transaction(storeName, 'readwrite');
        change(transaction.objectStore(storeName));
        return awaitWrite(transaction);
      },
      abandonment,
    );

  return {
    list: (abandonment) =>
      inOrder(
        'read',
        (connection) => awaitRecords(connection.transaction(storeName, 'readonly'), storeName),
        abandonment,
      ),
    put: (records, abandonment) =>
      write((store) => {
        for (const record of records) store.put(record);
      }, abandonment),
    remove: (key, abandonment) => write((store) => store.delete(key), abandonment),
  };
}

export function hasBrowserDatabase(): boolean {
  return readBrowserDatabase() !== undefined;
}
