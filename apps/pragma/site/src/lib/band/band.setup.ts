import type { BandCollectionName } from '@domain/read-group.core';
import type { QueryClient } from '@tanstack/react-query';
import { onServerAnswer } from '../api.client';
import { createListeners } from '../listeners.utils';
import { BAND_CHANGE_REQUESTS, type BandChangeName } from '../queries/change-requests.queries';
import { signedInMemberQueryOptions } from '../queries/signed-in-member.queries';
import { hasSessionMarker, readSessionMember } from '../session-marker.adapter';
import { type BandChanges, startBandChanges } from './band-changes.setup';
import { createThingFinder, type NamedRow } from './changed-things.setup';
import type { BandChange } from './change-waiter.utils';
import { type BandCollections, startBandCollections } from './band-collections.setup';
import type { AnsweredFields } from './band-lists.core';
import type { BandRow } from './band-lists.setup';
import { askToKeepStorage } from './band-rows.adapter';
import { readTabLocks } from './change-leader.adapter';
import type { BandChangeRequests } from './change-runner.setup';
import type { StorageFailure } from './change-storage.adapter';
import { handOverEarlierOutbox } from './earlier-outbox.setup';
import { refuseChangeOfGoneRow } from './gone-row-change.setup';
import { type BandAlert } from './band-alert.core';
import { forgetHeldLists } from './held-lists.adapter';
import { watchHeldLists } from './held-lists.setup';
import { readLastSync } from './last-sync.adapter';
import { noteEachSync } from './last-sync.setup';
import { followBandRefusals } from './told-refusals.store';
import { nameWhatAuthorSaw, type SeenByAuthor } from './refused-changes.core';
import { openRefusedChanges, type RefusedChanges } from './refused-changes.setup';

interface RowPatch<Patch> {
  readonly patch: Patch;
  readonly draw: () => void;
  readonly seen: SeenByAuthor<NoInfer<Patch>>;
  readonly input?: object;
}

export interface Band {
  readonly memberId: string;
  readonly collections: BandCollections;
  readonly changes: BandChanges;
  readonly refusals: RefusedChanges;
}

export type BandStatus = 'stopped' | 'starting' | 'started';

interface OpenedBand extends Band {
  readonly noteRefusalShown: (key: string) => void;
  readonly dismissRefusal: (key: string) => void;
  readonly noteStillInSync: () => void;
  readonly isReadSinceReturn: (name: BandCollectionName) => boolean;
  readonly nameLeftRow: (row: NamedRow) => string | null;
  readonly isRowLacking: (row: NamedRow) => boolean;
  readonly keepAnswered: (collection: BandCollectionName, rows: readonly object[]) => Promise<void>;
  readonly mergeAnswered: (
    collection: BandCollectionName,
    fields: readonly AnsweredFields[],
  ) => Promise<void>;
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
const waitingNews = createListeners<null>();
const alerts = createListeners<BandAlert>();
const storageFailures = createListeners<StorageFailure>();
const streaksUnread = createListeners<Error>();
const phone: { running: Running | null; whenClosed: Promise<void> } = {
  running: null,
  whenClosed: Promise.resolve(),
};

export const onBandStatusChange = news.add;
export const onStorageFailure = storageFailures.add;
export const raiseBandAlert = alerts.emit;
export const onWaitingCountChange = waitingNews.add;

export interface BandReports {
  readonly storageFailed: (failure: StorageFailure) => void;
  readonly alerted: (alert: BandAlert) => void;
  readonly streaksUnread: (error: Error) => void;
}

export function reportBandFailures(reports: BandReports): void {
  storageFailures.add(reports.storageFailed);
  alerts.add(reports.alerted);
  streaksUnread.add(reports.streaksUnread);
}

function openBand(
  queryClient: QueryClient,
  memberId: string,
  requests: BandChangeRequests,
): OpenedBand {
  const stopWatchingLists = watchHeldLists(queryClient, alerts.emit);
  const opened = startBandCollections(queryClient, streaksUnread.emit);
  const refusals = openRefusedChanges();
  const changes = startBandChanges({
    queryClient,
    memberId,
    readMemberId: readSessionMember,
    opened,
    requests,
    refusals,
    alert: alerts.emit,
    locks: readTabLocks(),
    report: storageFailures.emit,
  });
  const stopListening = onServerAnswer(changes.noteServerAnswer);
  const syncNotes = noteEachSync(queryClient, memberId);
  const stopCounting = changes.onWaitingChange(() => waitingNews.emit(null));
  const telling = followBandRefusals({
    queryClient,
    refusals,
    memberId,
    requests,
    rowsByName: opened.rowsByName,
  });
  return {
    memberId,
    collections: opened.collections,
    changes,
    refusals,
    noteRefusalShown: telling.noteShown,
    dismissRefusal: telling.dismiss,
    noteStillInSync: syncNotes.noteStillInSync,
    isReadSinceReturn: syncNotes.isReadSinceReturn,
    nameLeftRow: createThingFinder(opened).nameLeftRow,
    isRowLacking: ({ collection, key }) => {
      const rows = opened.rowsByName.get(collection);
      const isKept = rows?.presenceOf(key) === 'held';
      return !isKept && rows?.find(key) === undefined && rows?.findLeft(key) === undefined;
    },
    keepAnswered: async (collection, rows) =>
      await opened.rowsByName.get(collection)?.keepAnswered(rows),
    mergeAnswered: async (collection, fields) =>
      await opened.rowsByName.get(collection)?.mergeAnswered(fields),
    handOver: async () =>
      await handOverEarlierOutbox({
        memberId,
        changes,
        refusals,
        report: storageFailures.emit,
      }),
    close: async () => {
      stopListening();
      stopWatchingLists();
      forgetHeldLists();
      syncNotes.stop();
      telling.stop();
      const whenChangesStopped = changes.stop();
      opened.close();
      refusals.close();
      stopCounting();
      waitingNews.emit(null);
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

export function changeBand(
  request: BandChangeName,
  show: () => void,
  input?: unknown,
  about?: NamedRow,
): BandChange {
  return readBand().changes.change({ request, show, input, about });
}

export function askBand(request: BandChangeName, about: NamedRow, input: unknown): BandChange {
  return readBand().changes.change({ request, show: null, about, input });
}

export async function keepAnsweredRows(
  collection: BandCollectionName,
  rows: readonly object[],
): Promise<void> {
  await phone.running?.opened?.keepAnswered(collection, rows);
}

export async function mergeAnsweredFields<Name extends 'setlists' | 'songs'>(
  collection: Name,
  fields: readonly (AnsweredFields & Partial<BandRow<Name>>)[],
): Promise<void> {
  await phone.running?.opened?.mergeAnswered(collection, fields);
}

export async function whenWaitingBandChangesLeft(): Promise<void> {
  await readBand().changes.whenWaitingLeft();
}

export async function whenNextBandChangeIsKept(): Promise<void> {
  const changes = phone.running?.opened?.changes;
  await (changes?.whenNextKept() ?? new Promise<never>(() => undefined));
}

export function changeBandRow<Patch extends object>(
  request: BandChangeName,
  collection: BandCollectionName,
  key: string,
  { patch, draw, seen, input }: RowPatch<Patch>,
): BandChange {
  const { collections, memberId, refusals } = readBand();
  const isGone = !collections[collection].has(key);
  if (isGone) {
    const name = phone.running?.opened?.nameLeftRow({ collection, key }) ?? null;
    const typed: object = patch;
    const change = { request, collection, key, name, fields: { ...typed } };
    return refuseChangeOfGoneRow(refusals, memberId, change);
  }
  return changeBand(request, draw, nameWhatAuthorSaw(input, seen));
}

export function isBandRowLacking(row: NamedRow): boolean {
  return phone.running?.opened?.isRowLacking(row) === true;
}

export function isBandListReadSinceReturn(name: BandCollectionName): boolean {
  return phone.running?.opened?.isReadSinceReturn(name) === true;
}

export function dismissBandRefusal(key: string): void {
  phone.running?.opened?.dismissRefusal(key);
}

export function noteBandRefusalShown(key: string): void {
  phone.running?.opened?.noteRefusalShown(key);
}

export function noteBandStillInSync(): void {
  phone.running?.opened?.noteStillInSync();
}

export function countWaitingBandChanges(isOnline: boolean): number {
  return phone.running?.opened?.changes.countWaiting(isOnline) ?? 0;
}

export function readBandLastSync(): number | null {
  const memberId = readSessionMember();
  return memberId === null ? null : (readLastSync(memberId)?.getTime() ?? null);
}

export function sendBandRefusalAgain(key: string): void {
  const opened = phone.running?.opened;
  const refused = opened?.refusals.collection.get(key);
  if (refused !== undefined) void opened?.changes.sendAgain(refused);
}
