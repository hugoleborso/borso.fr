import type { QueryClient } from '@tanstack/react-query';
import { onServerAnswer } from '../api.client';
import { createListeners } from '../listeners.utils';
import { BAND_CHANGE_REQUESTS } from '../queries/change-requests.queries';
import { signedInMemberQueryOptions } from '../queries/me.queries';
import { hasSessionMarker, readSessionMember } from '../session-marker.adapter';
import { type BandChanges, startBandChanges } from './band-changes.setup';
import { type BandCollections, startBandCollections } from './band-collections.setup';
import { askToKeepStorage } from './band-rows.adapter';
import { readTabLocks } from './change-leader.adapter';
import type { BandChangeRequests } from './change-runner.setup';
import type { StorageFailure } from './change-storage.adapter';
import { readBrowserDatabase } from './kept-records.adapter';
import { handOverEarlierOutbox } from './earlier-outbox.setup';
import { noteEachWholeRead } from './last-sync.setup';
import { openRefusedChanges, type RefusedChanges } from './refused-changes.setup';

export interface Band {
  readonly memberId: string;
  readonly collections: BandCollections;
  readonly changes: BandChanges;
  readonly refusals: RefusedChanges;
}

export type BandStatus = 'stopped' | 'starting' | 'started';

interface OpenedBand extends Band {
  readonly handOver: () => Promise<void>;
  readonly close: () => Promise<void>;
}

interface Running {
  readonly memberId: string;
  opened: OpenedBand | null;
  isStarted: boolean;
  whenStarted: Promise<void>;
}

const news = createListeners<BandStatus>();
const storageFailures = createListeners<StorageFailure>();
const phone: { running: Running | null; whenClosed: Promise<void> } = {
  running: null,
  whenClosed: Promise.resolve(),
};

export const onBandStatusChange = news.add;
export const onStorageFailure = storageFailures.add;

function openBand(
  queryClient: QueryClient,
  memberId: string,
  requests: BandChangeRequests,
): OpenedBand {
  const opened = startBandCollections(queryClient);
  const refusals = openRefusedChanges();
  const changes = startBandChanges({
    queryClient,
    memberId,
    readMemberId: readSessionMember,
    opened,
    requests,
    refusals,
    factory: readBrowserDatabase(),
    locks: readTabLocks(),
    report: storageFailures.emit,
  });
  const stopListening = onServerAnswer(changes.noteServerAnswer);
  const stopNoting = noteEachWholeRead(queryClient, memberId);
  return {
    memberId,
    collections: opened.collections,
    changes,
    refusals,
    handOver: async () =>
      await handOverEarlierOutbox({
        factory: readBrowserDatabase(),
        memberId,
        changes,
        refusals,
        report: storageFailures.emit,
      }),
    close: async () => {
      stopListening();
      stopNoting();
      const whenChangesStopped = changes.stop();
      opened.close();
      refusals.close();
      await whenChangesStopped;
    },
  };
}

// @FollowsBlueprint machine-singleton
export function stopBand(): void {
  const stopping = phone.running;
  if (stopping === null) return;
  phone.running = null;
  if (stopping.opened !== null) phone.whenClosed = stopping.opened.close();
  news.emit(readBandStatus());
}

// @FollowsBlueprint machine-singleton
export function startBand(
  queryClient: QueryClient,
  memberId: string,
  requests: BandChangeRequests = BAND_CHANGE_REQUESTS,
): Promise<void> {
  if (phone.running?.memberId === memberId) return phone.running.whenStarted;
  stopBand();
  const starting: Running = {
    memberId,
    opened: null,
    isStarted: false,
    whenStarted: Promise.resolve(),
  };
  phone.running = starting;
  const open = async (): Promise<void> => {
    await phone.whenClosed;
    if (phone.running !== starting) return;
    starting.opened = openBand(queryClient, memberId, requests);
    const { changes, handOver } = starting.opened;
    await changes
      .whenReady()
      .then(handOver)
      .catch((error: unknown) => {
        storageFailures.emit({ kind: 'not-read', key: null, error });
      });
    if (phone.running !== starting) return;
    starting.isStarted = true;
    news.emit(readBandStatus());
  };
  starting.whenStarted = open();
  news.emit(readBandStatus());
  return starting.whenStarted;
}

export function startSessionBand(queryClient: QueryClient): void {
  if (!hasSessionMarker()) return;
  const memberId = readSessionMember();
  if (memberId === null) {
    void queryClient.query(signedInMemberQueryOptions()).catch(() => undefined);
    return;
  }
  void askToKeepStorage();
  void startBand(queryClient, memberId);
}

export function readBandStatus(): BandStatus {
  if (phone.running === null) return 'stopped';
  return phone.running.isStarted ? 'started' : 'starting';
}

export function readBand(): Band {
  const opened = phone.running?.opened;
  if (opened === null || opened === undefined) throw new Error('the band is not started');
  return opened;
}
