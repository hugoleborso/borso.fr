import { QueryClient } from '@tanstack/react-query';
import { vi } from 'vitest';
import { createFakeRecordDatabase } from '../fake-record-database.test-utils';
import type { BandAlert } from './band-alert.core';
import { startBandChanges } from './band-changes.setup';
import { startBandCollections } from './band-collections.setup';
import type { BandChangeRequests } from './change-runner.setup';
import type { StorageFailure } from './change-storage.adapter';
import { type FakeSong, MEMBER_ID, TEST_CHANGES } from './fake-band-server.test-utils';
import { openRefusedChanges } from './refused-changes.setup';

export function createBandClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false, networkMode: 'always' } } });
}

export const ignoreStreaksUnread = (): void => undefined;

export interface PhoneSettings {
  readonly queryClient?: QueryClient;
  readonly database?: ReturnType<typeof createFakeRecordDatabase>;
  readonly locks?: Parameters<typeof startBandChanges>[0]['locks'];
  readonly readMemberId?: () => string | null;
  readonly requests?: BandChangeRequests;
}

export async function openPhone({
  queryClient = createBandClient(),
  database = createFakeRecordDatabase('key'),
  locks,
  readMemberId = () => MEMBER_ID,
  requests = TEST_CHANGES,
}: PhoneSettings = {}) {
  const failures: StorageFailure[] = [];
  const alerts: BandAlert[] = [];
  vi.stubGlobal('indexedDB', database);
  const opened = startBandCollections(queryClient, ignoreStreaksUnread);
  const refusals = openRefusedChanges();
  const changes = startBandChanges({
    queryClient,
    memberId: MEMBER_ID,
    readMemberId,
    opened,
    requests,
    refusals,
    alert: (alert) => alerts.push(alert),
    locks,
    report: (failure) => failures.push(failure),
  });
  await changes.whenReady();
  const { songs } = opened.collections;
  return {
    queryClient,
    database,
    opened,
    refusals,
    changes,
    failures,
    alerts,
    listTitles: () => songs.toArray.map(({ title }) => title).toSorted(),
    editSong: (id: string, fields: Partial<FakeSong>) =>
      changes.change({
        request: 'editSong',
        show: () => void songs.update(id, (draft) => void Object.assign(draft, fields)),
      }),
    deleteSong: (id: string) =>
      changes.change({ request: 'deleteSong', show: () => void songs.delete(id) }),
    close: async () => {
      const whenStopped = changes.stop();
      opened.close();
      refusals.close();
      await whenStopped;
    },
  };
}
