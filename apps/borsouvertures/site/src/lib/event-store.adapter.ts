import {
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

function openStore<Event>({ databaseName, storeName, buildError }: EventStoreDefinition<Event>) {
  return openRecordStore({ databaseName, storeName, keyPath: KEY_PATH, buildError });
}

// @FollowsBlueprint adapter-storage-keyed-by-record
export async function listStoredEvents<Event>(
  definition: EventStoreDefinition<Event>,
): Promise<Event[]> {
  return definition.listValid(await openStore(definition).list());
}

export async function putStoredEvents<Event>(
  definition: EventStoreDefinition<Event>,
  events: readonly Event[],
): Promise<void> {
  if (events.length === 0) return;
  await openStore(definition).put(events);
}
