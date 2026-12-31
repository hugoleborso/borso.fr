import {
  type DatabaseFactoryLike,
  openRecordStore,
  type RecordOperation,
} from '@borso/shared/persistence/browser/record-store';

export type EventStoreOperation = RecordOperation;

export interface EventStoreDefinition<Event> {
  readonly databaseName: string;
  readonly storeName: string;
  readonly listValid: (values: readonly unknown[]) => Event[];
  readonly buildError: (operation: EventStoreOperation, cause: unknown) => Error;
}

const KEY_PATH = 'id';

function openStore<Event>(
  factory: DatabaseFactoryLike | undefined,
  { databaseName, storeName, buildError }: EventStoreDefinition<Event>,
) {
  return openRecordStore(factory, { databaseName, storeName, keyPath: KEY_PATH, buildError });
}

// @FollowsBlueprint adapter-storage-keyed-by-record
export async function listStoredEvents<Event>(
  factory: DatabaseFactoryLike | undefined,
  definition: EventStoreDefinition<Event>,
): Promise<Event[]> {
  return definition.listValid(await openStore(factory, definition).list());
}

export async function putStoredEvents<Event>(
  factory: DatabaseFactoryLike | undefined,
  definition: EventStoreDefinition<Event>,
  events: readonly Event[],
): Promise<void> {
  if (events.length === 0) return;
  await openStore(factory, definition).put(events);
}
