/**
 * @DependsOnExternal browser-indexeddb
 * @Feature takes
 */

import { TAKE_CONTENT_TYPES, TAKE_SOURCES } from '@domain/take-upload.core';
import { z } from 'zod';
import {
  type DatabaseFactoryLike,
  openRecordStore,
  readBrowserDatabase,
} from '@borso/shared/persistence/browser/record-store';
import { isQuotaExceededError, type QueuedTake } from './take-queue.core';

export type { DatabaseFactoryLike };

export interface QueuedTakeEntry {
  readonly take: QueuedTake;
  readonly audio: Blob;
}

export type TakeQueueWriteOutcome =
  | { readonly kind: 'queued' }
  | { readonly kind: 'quota-exceeded'; readonly error: unknown }
  | { readonly kind: 'failed'; readonly error: unknown };

export interface TakeQueueStorage {
  readonly list: () => Promise<QueuedTakeEntry[]>;
  readonly save: (entry: QueuedTakeEntry) => Promise<TakeQueueWriteOutcome>;
  readonly remove: (takeId: string) => Promise<void>;
}

const DATABASE_NAME = 'pragma-takes';
const STORE_NAME = 'queued-takes';
const KEY_PATH = 'id';

const storedTakeSchema = z.object({
  id: z.string(),
  songId: z.string(),
  sessionId: z.string().nullable(),
  recordedAt: z.string(),
  durationSeconds: z.number(),
  contentType: z.enum(TAKE_CONTENT_TYPES),
  byteLength: z.number(),
  source: z.enum(TAKE_SOURCES),
  upload: z
    .object({ uploadUrl: z.string(), objectKey: z.string(), expiresAt: z.string() })
    .nullable(),
  isUploaded: z.boolean(),
  wasDeferred: z.boolean(),
  hasFailed: z.boolean(),
  isFromPracticeMode: z.boolean().default(false),
  audio: z.instanceof(Blob),
});

function toStoredRecord(entry: QueuedTakeEntry): Record<string, unknown> {
  return { ...entry.take, audio: entry.audio };
}

function toEntry(record: unknown): QueuedTakeEntry[] {
  const storedTake = storedTakeSchema.safeParse(record);
  if (!storedTake.success) return [];
  const { audio, ...take } = storedTake.data;
  return [{ take, audio }];
}

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export function openTakeQueueStorage(factory: DatabaseFactoryLike): TakeQueueStorage {
  const records = openRecordStore(factory, {
    databaseName: DATABASE_NAME,
    storeName: STORE_NAME,
    keyPath: KEY_PATH,
  });

  return {
    list: async () => (await records.list()).flatMap(toEntry),
    save: async (entry) => {
      try {
        await records.put([toStoredRecord(entry)]);
        return { kind: 'queued' };
      } catch (error) {
        const isDeviceFull = isQuotaExceededError(error);
        return isDeviceFull ? { kind: 'quota-exceeded', error } : { kind: 'failed', error };
      }
    },
    remove: records.remove,
  };
}

export function createMemoryTakeQueueStorage(): TakeQueueStorage {
  const storedEntries = new Map<string, QueuedTakeEntry>();
  return {
    list: () => Promise.resolve([...storedEntries.values()]),
    save: (entry) => {
      storedEntries.set(entry.take.id, entry);
      return Promise.resolve({ kind: 'queued' });
    },
    remove: (takeId) => {
      storedEntries.delete(takeId);
      return Promise.resolve();
    },
  };
}

export function readBrowserTakeQueueStorage(): TakeQueueStorage {
  const factory = readBrowserDatabase();
  return factory === undefined ? createMemoryTakeQueueStorage() : openTakeQueueStorage(factory);
}
