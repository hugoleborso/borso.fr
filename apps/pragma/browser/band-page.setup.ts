import { openRecordStore } from '@borso/shared/persistence/browser/record-store';
import { readBand, startBand } from '@site/lib/band/band.setup';
import { type FakeSong, MEMBER_ID, TEST_CHANGES } from '@site/lib/band/fake-band-server.test-utils';
import type { EarlierChange } from '@site/lib/band/earlier-change.core';
import { queryCachePersistOptions, queryClient } from '@site/lib/query-client.setup';
import { rememberSessionMarker, rememberSessionMember } from '@site/lib/session-marker.adapter';
import {
  persistQueryClientRestore,
  persistQueryClientSubscribe,
} from '@tanstack/react-query-persist-client';
import { z } from 'zod';

const WAITING_CHANGES = {
  databaseName: 'pragma-changes',
  storeName: 'changes',
  keyPath: 'key',
} as const;

const waitingChanges = openRecordStore(indexedDB, WAITING_CHANGES);
const earlierOutbox = openRecordStore(indexedDB, {
  ...WAITING_CHANGES,
  databaseName: 'pragma-outbox',
});

const keptChangeSchema = z.object({
  text: z
    .string()
    .transform((kept): unknown => JSON.parse(kept))
    .pipe(z.object({ metadata: z.object({ serverErrors: z.number().default(0) }) })),
});

async function leaveInEarlierOutbox(changes: readonly EarlierChange[]): Promise<void> {
  for (const change of changes) await earlierOutbox.put([change]);
}

async function countKeptServerErrors(): Promise<number> {
  const records = z.array(keptChangeSchema).parse(await waitingChanges.list());
  return Math.max(0, ...records.map(({ text }) => text.metadata.serverErrors));
}

async function open(): Promise<void> {
  rememberSessionMarker();
  rememberSessionMember(MEMBER_ID);
  const options = { queryClient, ...queryCachePersistOptions };
  await persistQueryClientRestore(options);
  persistQueryClientSubscribe(options);
  await startBand(queryClient, MEMBER_ID, TEST_CHANGES);
}

function edit(id: string, fields: Partial<FakeSong>): void {
  const { changes, collections } = readBand();
  const { answered } = changes.change({
    request: 'editSong',
    show: () => void collections.songs.update(id, (draft) => void Object.assign(draft, fields)),
  });
  answered.catch(() => undefined);
}

const page = {
  open,
  edit,
  listTitles: () => readBand().collections.songs.toArray.map(({ title }) => title),
  countWaiting: async () => (await waitingChanges.list()).length,
  countKeptServerErrors,
  leaveInEarlierOutbox,
  countInEarlierOutbox: async () => (await earlierOutbox.list()).length,
  listRefused: () =>
    readBand()
      .refusals.listOf(MEMBER_ID)
      .map(({ status }) => status),
  returnOnline: () => void globalThis.dispatchEvent(new Event('online')),
};

export type BandPage = typeof page;

Object.assign(globalThis, { bandPage: page });
