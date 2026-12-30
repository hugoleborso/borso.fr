import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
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

function abortForConflict(transaction: IDBTransaction): void {
  const store = transaction.objectStore(NOTES.storeName);
  store.add({ id: 'twice', note: '' });
  store.add({ id: 'twice', note: '' });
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
  it('puts events by id and lists the valid ones back', async () => {
    const factory = new IDBFactory();
    await putStoredEvents(factory, NOTES, [
      { id: 'b', note: 'second' },
      { id: 'a', note: 'first' },
    ]);
    await putStoredEvents(factory, NOTES, [{ id: 'a', note: 'replaced' }]);
    await expect(listStoredEvents(factory, NOTES)).resolves.toEqual([
      { id: 'a', note: 'replaced' },
      { id: 'b', note: 'second' },
    ]);
  });

  it('names its own error for each failed operation', async () => {
    const failure = await readFailure(listStoredEvents(undefined, NOTES));
    expect(failure).toMatchObject({ message: 'notes failed to open' });
  });

  it('writes once more when the browser aborts a write without a reason', async () => {
    const factory = buildFactoryAbortingWrites(1);
    await putStoredEvents(factory, NOTES, [{ id: 'a', note: 'kept' }]);
    await expect(listStoredEvents(factory, NOTES)).resolves.toEqual([{ id: 'a', note: 'kept' }]);
  });

  it('gives up when the browser aborts the second try too', async () => {
    const factory = buildFactoryAbortingWrites(2);
    const failure = await readFailure(putStoredEvents(factory, NOTES, [{ id: 'a', note: 'lost' }]));
    expect(failure).toMatchObject({ message: 'notes failed to write' });
  });

  it('tries once a write the browser refuses for a reason, and keeps the reason', async () => {
    const factory = buildFactoryAbortingWrites(1, abortForConflict);
    const failure = await readFailure(putStoredEvents(factory, NOTES, [{ id: 'a', note: 'lost' }]));
    expect(failure).toMatchObject({
      message: 'notes failed to write',
      cause: { cause: { name: 'ConstraintError' } },
    });
    expect(vi.mocked(factory).open.mock.calls).toHaveLength(1);
  });
});
