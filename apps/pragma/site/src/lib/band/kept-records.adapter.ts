/** @DependsOnExternal browser-indexeddb */

import {
  type DatabaseFactoryLike,
  openRecordStore,
  type RecordStoreSettings,
} from '@borso/shared/persistence/browser/record-store';
import { DeadlineError } from './deadline.utils';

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

function withinDeadlineOnScreen<Result>(operation: Promise<Result>): Promise<Result> {
  return new Promise((resolve, reject) => {
    const page = typeof document === 'undefined' ? null : document;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const expire = (): void =>
      reject(new DeadlineError(`no answer after ${String(LONGEST_STORAGE_WAIT_MS)} ms`));
    const restart = (): void => {
      clearTimeout(timer);
      const isHidden = page?.visibilityState === 'hidden';
      if (!isHidden) timer = setTimeout(expire, LONGEST_STORAGE_WAIT_MS);
    };
    restart();
    page?.addEventListener('visibilitychange', restart);
    void operation.then(resolve, reject).finally(() => {
      clearTimeout(timer);
      page?.removeEventListener('visibilitychange', restart);
    });
  });
}

async function attempt(
  operation: (abandonment: AbortSignal) => Promise<readonly unknown[]>,
): Promise<RecordOutcome> {
  const wait = new AbortController();
  try {
    const records = await withinDeadlineOnScreen(operation(wait.signal));
    return { kind: 'done', records };
  } catch (error) {
    wait.abort(error);
    return { kind: 'refused', records: NO_RECORDS, error };
  }
}

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export function openKeptRecords(
  factory: DatabaseFactoryLike | undefined,
  settings: RecordStoreSettings,
): KeptRecords {
  const store = openRecordStore(factory, settings);

  return {
    list: () => attempt((abandonment) => store.list(abandonment)),
    put: (record) =>
      attempt((abandonment) => store.put([record], abandonment).then(() => NO_RECORDS)),
    remove: (key) =>
      attempt((abandonment) => store.remove(key, abandonment).then(() => NO_RECORDS)),
  };
}
