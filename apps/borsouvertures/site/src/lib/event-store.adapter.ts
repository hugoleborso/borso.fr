export type EventStoreOperation = 'open' | 'read' | 'write';

export interface EventStoreDefinition<Event> {
  readonly databaseName: string;
  readonly storeName: string;
  readonly listValid: (values: readonly unknown[]) => Event[];
  readonly buildError: (operation: EventStoreOperation, cause: unknown) => Error;
}

const DATABASE_VERSION = 1;
const KEY_PATH = 'id';
const ABORTED = 'The IndexedDB transaction was aborted';

class AbortedWithoutReasonError extends Error {}

function requestDatabase<Event>(
  factory: IDBFactory,
  definition: EventStoreDefinition<Event>,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(definition.databaseName, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(definition.storeName, { keyPath: KEY_PATH });
    };
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(new Error('IndexedDB refused to open the database', { cause: request.error }));
    };
  });
}

async function openDatabase<Event>(
  factory: IDBFactory | undefined,
  definition: EventStoreDefinition<Event>,
): Promise<IDBDatabase> {
  try {
    if (factory === undefined) throw new Error('This browser has no IndexedDB');
    return await requestDatabase(factory, definition);
  } catch (error) {
    throw definition.buildError('open', error);
  }
}

function runTransaction<Value>(
  database: IDBDatabase,
  storeName: string,
  mode: IDBTransactionMode,
  startRequest: (store: IDBObjectStore) => IDBRequest<Value>,
): Promise<Value> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, mode);
    const request = startRequest(transaction.objectStore(storeName));
    transaction.oncomplete = () => {
      resolve(request.result);
    };
    transaction.onabort = () => {
      const { error } = transaction;
      reject(
        error === null
          ? new AbortedWithoutReasonError(ABORTED)
          : new Error(ABORTED, { cause: error }),
      );
    };
  });
}

type Attempt<Value> =
  | { readonly isDone: true; readonly value: Value; readonly error: null }
  | { readonly isDone: false; readonly error: unknown };

async function tryOnFreshConnection<Event, Value>(
  factory: IDBFactory | undefined,
  definition: EventStoreDefinition<Event>,
  mode: IDBTransactionMode,
  startRequest: (store: IDBObjectStore) => IDBRequest<Value>,
): Promise<Attempt<Value>> {
  const database = await openDatabase(factory, definition);
  try {
    const value = await runTransaction(database, definition.storeName, mode, startRequest);
    return { isDone: true, value, error: null };
  } catch (error) {
    return { isDone: false, error };
  } finally {
    database.close();
  }
}

async function runStoreOperation<Event, Value>(
  factory: IDBFactory | undefined,
  definition: EventStoreDefinition<Event>,
  operation: Exclude<EventStoreOperation, 'open'>,
  mode: IDBTransactionMode,
  startRequest: (store: IDBObjectStore) => IDBRequest<Value>,
): Promise<Value> {
  const attempt = () => tryOnFreshConnection(factory, definition, mode, startRequest);
  const first = await attempt();
  const last = first.error instanceof AbortedWithoutReasonError ? await attempt() : first;
  if (!last.isDone) throw definition.buildError(operation, last.error);
  return last.value;
}

// @FollowsBlueprint adapter-storage-keyed-by-record
export async function listStoredEvents<Event>(
  factory: IDBFactory | undefined,
  definition: EventStoreDefinition<Event>,
): Promise<Event[]> {
  const stored: unknown[] = await runStoreOperation(
    factory,
    definition,
    'read',
    'readonly',
    (store) => store.getAll(),
  );
  return definition.listValid(stored);
}

export async function putStoredEvents<Event>(
  factory: IDBFactory | undefined,
  definition: EventStoreDefinition<Event>,
  events: readonly Event[],
): Promise<void> {
  const [firstEvent, ...laterEvents] = events;
  if (firstEvent === undefined) return;
  await runStoreOperation(factory, definition, 'write', 'readwrite', (store) =>
    laterEvents.reduce((_previousRequest, event) => store.put(event), store.put(firstEvent)),
  );
}
