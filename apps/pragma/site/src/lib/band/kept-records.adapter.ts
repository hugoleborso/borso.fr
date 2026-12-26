/** @DependsOnExternal browser-indexeddb */

import {
  type DatabaseFactoryLike,
  openRecordStore,
  type RecordStoreSettings,
} from '../indexed-records.adapter';
import { DeadlineError, withinDeadline } from './deadline.utils';

const LONGEST_STORAGE_WAIT_MS = 2_000;
const NO_RECORDS: readonly unknown[] = [];

export type RecordOutcome =
  | { readonly kind: 'done'; readonly records: readonly unknown[] }
  | { readonly kind: 'refused'; readonly records: readonly unknown[]; readonly error: unknown };

export interface KeptRecords {
  readonly list: () => Promise<RecordOutcome>;
  readonly put: (record: unknown) => Promise<RecordOutcome>;
  readonly remove: (key: string) => Promise<RecordOutcome>;
}

function refuse(error: unknown): RecordOutcome {
  return { kind: 'refused', records: NO_RECORDS, error };
}

function answerAbsent(): Promise<RecordOutcome> {
  return Promise.resolve(refuse(new Error('indexeddb-absent')));
}

const ABSENT_RECORDS: KeptRecords = {
  list: answerAbsent,
  put: answerAbsent,
  remove: answerAbsent,
};

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export function openKeptRecords(
  factory: DatabaseFactoryLike | undefined,
  settings: RecordStoreSettings,
): KeptRecords {
  return factory === undefined ? ABSENT_RECORDS : openRecords(factory, settings);
}

function openRecords(factory: DatabaseFactoryLike, settings: RecordStoreSettings): KeptRecords {
  let store = openRecordStore(factory, settings);

  async function attempt(operation: () => Promise<readonly unknown[]>): Promise<RecordOutcome> {
    try {
      const records = await withinDeadline(operation(), LONGEST_STORAGE_WAIT_MS);
      return { kind: 'done', records };
    } catch (error) {
      store = openRecordStore(factory, settings);
      return refuse(error);
    }
  }

  async function attemptTwice(
    operation: () => Promise<readonly unknown[]>,
  ): Promise<RecordOutcome> {
    const first = await attempt(operation);
    const isWorthAnotherTry = first.kind === 'refused' && !(first.error instanceof DeadlineError);
    return isWorthAnotherTry ? await attempt(operation) : first;
  }

  return {
    list: () => attemptTwice(() => store.list()),
    put: (record) => attemptTwice(() => store.put(record).then(() => NO_RECORDS)),
    remove: (key) => attemptTwice(() => store.remove(key).then(() => NO_RECORDS)),
  };
}

export function readBrowserDatabase(): DatabaseFactoryLike | undefined {
  return typeof indexedDB === 'undefined' ? undefined : indexedDB;
}
