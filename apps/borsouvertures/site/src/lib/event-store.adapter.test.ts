import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type EventStoreDefinition,
  listStoredEvents,
  putStoredEvents,
} from './event-store.adapter';

interface NotedEvent {
  id: string;
  note: string;
}

function isNotedEvent(value: unknown): value is NotedEvent {
  return typeof value === 'object' && value !== null && 'id' in value && 'note' in value;
}

const NOTES: EventStoreDefinition<NotedEvent> = {
  databaseName: 'notes',
  storeName: 'note',
  listValid: (values) => values.filter((value) => isNotedEvent(value)),
  buildError: (operation, cause) => new Error(`notes failed to ${operation}`, { cause }),
};

async function readFailure(operation: Promise<unknown>): Promise<unknown> {
  return operation.then(
    () => 'resolved',
    (error: unknown) => error,
  );
}

function abortWithoutReason(transaction: IDBTransaction): void {
  queueMicrotask(() => transaction.abort());
}

function abortForUnknownError(transaction: IDBTransaction): void {
  const unknown = new DOMException('no in-progress transaction', 'UnknownError');
  queueMicrotask(() => {
    vi.spyOn(transaction, 'error', 'get').mockReturnValue(unknown);
    transaction.abort();
  });
}

function buildFactoryAbortingWrites(
  abortedWrites: number,
  abort: (transaction: IDBTransaction) => void = abortWithoutReason,
): IDBFactory {
  const factory = new IDBFactory();
  let abortsLeft = abortedWrites;
  const openDatabase = factory.open.bind(factory);
  vi.spyOn(factory, 'open').mockImplementation((name, version) => {
    const request = openDatabase(name, version);
    request.addEventListener('success', () => {
      const database = request.result;
      const startTransaction = database.transaction.bind(database);
      vi.spyOn(database, 'transaction').mockImplementation((stores, mode) => {
        const transaction = startTransaction(stores, mode);
        if (mode === 'readwrite' && abortsLeft > 0) {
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

// @FollowsBlueprint test-pure-unit
describe('an event store', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('puts events by id and lists the valid ones back', async () => {
    const factory = new IDBFactory();
    vi.stubGlobal('indexedDB', factory);
    await putStoredEvents(NOTES, [
      { id: 'b', note: 'second' },
      { id: 'a', note: 'first' },
    ]);
    await putStoredEvents(NOTES, [{ id: 'a', note: 'replaced' }]);
    await expect(listStoredEvents(NOTES)).resolves.toEqual([
      { id: 'a', note: 'replaced' },
      { id: 'b', note: 'second' },
    ]);
  });

  it('opens no database to put no event', async () => {
    const factory = new IDBFactory();
    const open = vi.spyOn(factory, 'open');
    vi.stubGlobal('indexedDB', factory);
    await putStoredEvents(NOTES, []);
    expect(open).not.toHaveBeenCalled();
  });

  it('names its own error for each failed operation', async () => {
    const failure = await readFailure(listStoredEvents(NOTES));
    expect(failure).toMatchObject({ message: 'notes failed to open' });
  });

  it.each([
    ['without a reason', abortWithoutReason],
    ['with an unknown error', abortForUnknownError],
  ])('writes again when the browser aborts a write %s', async (_reason, abort) => {
    const factory = buildFactoryAbortingWrites(2, abort);
    vi.stubGlobal('indexedDB', factory);
    await putStoredEvents(NOTES, [{ id: 'a', note: 'kept' }]);
    await expect(listStoredEvents(NOTES)).resolves.toEqual([{ id: 'a', note: 'kept' }]);
  });

  it('keeps the last of two writes of one event when the first is interrupted', async () => {
    const factory = buildFactoryAbortingWrites(1);
    vi.stubGlobal('indexedDB', factory);
    await Promise.all([
      putStoredEvents(NOTES, [{ id: 'a', note: 'old' }]),
      putStoredEvents(NOTES, [{ id: 'a', note: 'new' }]),
    ]);
    await expect(listStoredEvents(NOTES)).resolves.toEqual([{ id: 'a', note: 'new' }]);
  });

  it('gives up at the third interruption and keeps its reason', async () => {
    const factory = buildFactoryAbortingWrites(3, abortForUnknownError);
    vi.stubGlobal('indexedDB', factory);
    const failure = await readFailure(putStoredEvents(NOTES, [{ id: 'a', note: 'lost' }]));
    expect(failure).toMatchObject({
      message: 'notes failed to write',
      cause: { name: 'UnknownError' },
    });
  });
});
