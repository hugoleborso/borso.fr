import {
  type MutationCacheNotifyEvent,
  notifyManager,
  type Query,
  type QueryCacheNotifyEvent,
  type QueryClient,
} from '@tanstack/react-query';
import { outbox } from './api.client';
import { isRefusalQuiet, keepRefusalQuiet, letRefusalBeTold } from './kept-refusal.store';
import type { RefusedChange } from './outbox.core';
import {
  type ChangeOutcome,
  type FailedChange,
  type FailedChangeKey,
  isReadFailureToTell,
  listUnsaid,
  readKeptRefusals,
  recordOutcome,
  selectUntoldChange,
} from './failure-notice.core';

export interface FailureNoticeStore {
  readonly hasFailedRead: () => boolean;
  readonly readFailedChange: () => FailedChangeKey | null;
  readonly dismissFailedChanges: () => void;
}

interface WatchedChange {
  readonly mutationId: number;
  readonly options: { readonly scope?: { readonly id: string } };
  readonly state: ChangeOutcome & { readonly variables: unknown };
}

const listeners = new Set<() => void>();
const saidFailures = new WeakSet<object>();
let sceneNoticeCount = 0;
const lastErrors = new WeakMap<object, unknown>();

export function standInForPageNotice(): () => void {
  sceneNoticeCount += 1;
  tellListeners();
  return () => {
    sceneNoticeCount -= 1;
    tellListeners();
  };
}

export function hasSceneNotice(): boolean {
  return sceneNoticeCount > 0;
}

function tellListeners(): void {
  for (const listener of listeners) notifyManager.schedule(listener);
}

export function subscribeFailures(listener: () => void): () => void {
  listeners.add(listener);
  const leaveOutbox = outbox.subscribe(listener);
  return () => {
    listeners.delete(listener);
    leaveOutbox();
  };
}

export function noteFailureSaid(errors: unknown): void {
  const news = listUnsaid(errors, saidFailures);
  for (const error of news) saidFailures.add(error);
  for (const key of readKeptRefusals(news)) {
    keepRefusalQuiet(key);
    void outbox.dismissRefusal(key);
  }
  for (const listener of news.length === 0 ? [] : listeners) listener();
}

let toldRefusals: readonly RefusedChange[] = [];

export function readToldRefusals(): readonly RefusedChange[] {
  const told = outbox.read().refused.filter(({ key }) => !isRefusalQuiet(key));
  const isUnchanged =
    told.length === toldRefusals.length &&
    told.every((refusal, index) => refusal === toldRefusals[index]);
  if (!isUnchanged) toldRefusals = told;
  return toldRefusals;
}

function isFailureToTell(query: Query): boolean {
  const read = { ...query.state, isShown: query.isActive() };
  return isReadFailureToTell(read, query.state.error ?? lastErrors.get(query), saidFailures);
}

function noteRead({ query }: QueryCacheNotifyEvent): void {
  const error: unknown = query.state.error ?? lastErrors.get(query);
  lastErrors.set(query, error);
  tellListeners();
}

function createFailureNoticeStore(client: QueryClient): FailureNoticeStore {
  let failedChanges: readonly FailedChange[] = [];

  const noteOutcome = ({ mutationId, options, state }: WatchedChange): void => {
    const change = { mutationId, scopeId: options.scope?.id, variables: state.variables };
    failedChanges = recordOutcome(failedChanges, change, state);
    for (const key of readKeptRefusals(listUnsaid(state.error, saidFailures)))
      letRefusalBeTold(key);
    tellListeners();
  };

  const noteChange = (event: MutationCacheNotifyEvent): void => {
    if (event.type !== 'updated') return;
    noteOutcome(event.mutation);
  };

  client.getQueryCache().subscribe(noteRead);
  client.getMutationCache().subscribe(noteChange);

  return {
    hasFailedRead: () => client.getQueryCache().getAll().some(isFailureToTell),
    readFailedChange: () => selectUntoldChange(failedChanges, saidFailures),
    dismissFailedChanges: () => {
      failedChanges = [];
      tellListeners();
    },
  };
}

const storeByClient = new WeakMap<QueryClient, FailureNoticeStore>();

// @FollowsBlueprint external-store-module
export function failureNoticeOf(client: QueryClient): FailureNoticeStore {
  const known = storeByClient.get(client);
  if (known !== undefined) return known;
  const created = createFailureNoticeStore(client);
  storeByClient.set(client, created);
  return created;
}
