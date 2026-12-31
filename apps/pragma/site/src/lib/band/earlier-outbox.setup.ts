/** @DependsOnExternal browser-local-storage */

import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { KEPT_API_ROOTS } from '@domain/kept-write.core';
import type { DatabaseFactoryLike } from '@borso/shared/persistence/browser/record-store';
import type { BandChanges } from './band-changes.setup';
import type { StorageFailure } from './change-storage.adapter';
import {
  isOutboxEmptied,
  readEarlierNotes,
  readEarlierOutbox,
  toRefusedChange,
} from './earlier-change.core';
import { openKeptRecords } from './kept-records.adapter';
import type { RefusedChanges } from './refused-changes.setup';

const RECORDS = { databaseName: 'pragma-outbox', storeName: 'changes', keyPath: 'key' } as const;
const ALERTS_NOTE = 'pragma.outbox-alerts';

function listNoteNames(kind: 'left' | 'gone' | 'stalled'): string[] {
  return KEPT_API_ROOTS.map((root) => `pragma.outbox-${kind}.${root}`);
}

function readNotes(kind: 'left' | 'gone') {
  return readEarlierNotes(listNoteNames(kind).map((name) => deviceStorage.getItem(name)));
}

function forgetNotes(): void {
  const names = (['left', 'gone', 'stalled'] as const).flatMap(listNoteNames);
  for (const name of [ALERTS_NOTE, ...names]) deviceStorage.removeItem(name);
}

export interface HandOver {
  readonly factory: DatabaseFactoryLike | undefined;
  readonly memberId: string;
  readonly changes: Pick<
    BandChanges,
    'canWriteOnDisk' | 'listWaitingKeys' | 'handOver' | 'describeEarlierThings'
  >;
  readonly refusals: Pick<RefusedChanges, 'add'>;
  readonly report: (failure: StorageFailure) => void;
}

// @FollowsBlueprint machine-singleton
export async function handOverEarlierOutbox(settings: HandOver): Promise<void> {
  const { factory, memberId, changes, refusals, report } = settings;
  if (factory === undefined || !changes.canWriteOnDisk()) return;
  const disk = openKeptRecords(factory, RECORDS);
  const stored = await disk.list();
  const isUnread = stored.kind === 'refused';
  if (isUnread) {
    report({ kind: 'not-read', key: null, error: stored.error });
    return;
  }
  if (stored.records.length === 0) return;
  const handedOverKeys = await changes.listWaitingKeys();
  const goneKeys = readNotes('gone').map(({ key }) => key);
  const { waiting, refused, done } = readEarlierOutbox(stored.records, memberId, {
    left: readNotes('left'),
    doneKeys: new Set([...goneKeys, ...handedOverKeys]),
  });
  const now = Date.now();
  const copies = [
    ...done.map(({ key }) => ({ key, whenCopied: Promise.resolve(true) })),
    ...waiting.map((change) => ({
      key: change.key,
      whenCopied: changes.handOver(change).kept,
    })),
    ...refused.map((change) => ({
      key: change.key,
      whenCopied: refusals.add(toRefusedChange(change, changes.describeEarlierThings(change), now)),
    })),
  ];
  const removals = copies.map(async ({ key, whenCopied }) => {
    const isCopied = await whenCopied;
    if (!isCopied) return false;
    const removal = await disk.remove(key);
    return removal.kind === 'done';
  });
  const areRemoved = await Promise.all(removals);
  const isEmptied = isOutboxEmptied(areRemoved, stored.records.length);
  if (isEmptied) forgetNotes();
}
