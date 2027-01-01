import {
  type MutationCacheNotifyEvent,
  notifyManager,
  type Query,
  type QueryCacheNotifyEvent,
  type QueryClient,
  replaceEqualDeep,
} from '@tanstack/react-query';
import { dismissBandRefusal } from './band/band.setup';
import type { ToldRefusal } from './band/told-refusals.core';
import { onBandRefusalsChange, readBandRefusals } from './band/told-refusals.store';
import { isBrowserOnline, subscribeToOnlineStatus } from './online-status.hook';
import { isErrorOfTheCut } from './needs-network.utils';
import { isRefusalQuiet, keepRefusalQuiet, letRefusalBeTold } from './kept-refusal.store';
import { isServerSilentSince, onServerSilenceChange, readTicketCut } from './server-silence.store';
import {
  type ChangeOutcome,
  type FailedChange,
  type FailedChangeKey,
  listReadFailures,
  listUnsaid,
  readKeptRefusals,
  recordOutcome,
  isHeldForScreen,
  isUntoldOnScreen,
  type FailedReadKey,
  type SaidFailures,
  selectFailedReadKey,
  selectUntoldChange,
} from './failure-notice.core';

export interface FailureNoticeStore {
  readonly isNetworkFailing: () => boolean;
  readonly readFailedRead: () => FailedReadKey | null;
  readonly readFailedChange: () => FailedChangeKey | null;
  readonly readAgain: () => void;
  readonly dismissFailedChanges: () => void;
}

interface WatchedChange {
  readonly mutationId: number;
  readonly options: { readonly scope?: { readonly id: string } };
  readonly state: ChangeOutcome & { readonly variables: unknown };
}

const listeners = new Set<() => void>();
const saidChanges = new WeakSet<object>();
const claims = new Set<readonly unknown[]>();
const claimBySentence = new WeakMap<object, readonly object[]>();
const NOTHING_SAID: SaidFailures = new Set();
const claimed: SaidFailures = {
  has: (error) => [...claims].some((errors) => errors.includes(error)),
};
let sceneNoticeCount = 0;
let memberScreenCount = 0;
const lastErrors = new WeakMap<object, unknown>();
const errorsOfTheCut = new WeakMap<object, unknown>();

export function standInForPageNotice(): () => void {
  sceneNoticeCount += 1;
  tellListeners();
  return () => {
    sceneNoticeCount -= 1;
    tellListeners();
  };
}

export function noteMemberScreen(): () => void {
  memberScreenCount += 1;
  tellListeners();
  return () => {
    memberScreenCount -= 1;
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
  const leaveBand = onBandRefusalsChange(listener);
  return () => {
    listeners.delete(listener);
    leaveBand();
  };
}

export function subscribeNetworkFailing(listener: () => void): () => void {
  const leaveFailures = subscribeFailures(listener);
  const leaveServer = onServerSilenceChange(listener);
  return () => {
    leaveFailures();
    leaveServer();
  };
}

function tellListenersNow(): void {
  for (const listener of listeners) listener();
}

export function claimFailures(sentence: object, errors: unknown): () => void {
  const news = listUnsaid(errors, NOTHING_SAID);
  const claim = [...(news.length === 0 ? (claimBySentence.get(sentence) ?? []) : news)];
  claimBySentence.set(sentence, claim);
  claims.add(claim);
  for (const error of claim) saidChanges.add(error);
  for (const key of readKeptRefusals(claim)) keepRefusalQuiet(key);
  tellListenersNow();
  return () => {
    claims.delete(claim);
    for (const key of readKeptRefusals(listUnsaid(claim, claimed))) letRefusalBeTold(key);
    tellListenersNow();
  };
}

export function dropFailure(error: unknown): void {
  const dropped = listUnsaid(error, NOTHING_SAID);
  for (const failure of dropped) saidChanges.add(failure);
  for (const key of readKeptRefusals(dropped)) dismissBandRefusal(key);
  tellListenersNow();
}

let toldRefusals: readonly ToldRefusal[] = [];

export function readToldRefusals(): readonly ToldRefusal[] {
  const told = readBandRefusals().filter(({ key }) => !isRefusalQuiet(key));
  toldRefusals = replaceEqualDeep(toldRefusals, told);
  return toldRefusals;
}

function readLastError(query: { readonly state: { readonly error: unknown } }): unknown {
  return query.state.error ?? lastErrors.get(query);
}

function listQueryFailures(query: Query): readonly unknown[] {
  const error = readLastError(query);
  const read = {
    ...query.state,
    isShown: isUntoldOnScreen(query, readBandRefusals()),
    isHeld: isHeldForScreen(query.state.data, query),
    isCutOff: errorsOfTheCut.get(query) === error,
    isOffline: !isBrowserOnline(),
    isOnMemberScreen: memberScreenCount > 0,
  };
  return listReadFailures(read, error, claimed);
}

function leaveCutToOfflineBanner(query: object): void {
  const error = lastErrors.get(query);
  const isOfTheCut = isErrorOfTheCut(error, isBrowserOnline());
  if (!isOfTheCut) return;
  errorsOfTheCut.set(query, error);
}

function noteRead({ query }: QueryCacheNotifyEvent): void {
  lastErrors.set(query, readLastError(query));
  leaveCutToOfflineBanner(query);
  tellListeners();
}

function createFailureNoticeStore(client: QueryClient): FailureNoticeStore {
  let failedChanges: readonly FailedChange[] = [];

  const noteOutcome = ({ mutationId, options, state }: WatchedChange): void => {
    const change = { mutationId, scopeId: options.scope?.id, variables: state.variables };
    failedChanges = recordOutcome(failedChanges, change, state);
    for (const key of readKeptRefusals(listUnsaid(state.error, claimed))) letRefusalBeTold(key);
    tellListeners();
  };

  const noteChange = (event: MutationCacheNotifyEvent): void => {
    if (event.type !== 'updated') return;
    noteOutcome(event.mutation);
  };

  client.getQueryCache().subscribe(noteRead);
  subscribeToOnlineStatus(() => {
    for (const query of client.getQueryCache().getAll()) leaveCutToOfflineBanner(query);
    tellListeners();
  });
  client.getMutationCache().subscribe(noteChange);

  return {
    isNetworkFailing: () =>
      [
        readTicketCut(),
        ...client.getQueryCache().findAll({ type: 'active' }).map(readLastError),
      ].some(isServerSilentSince),
    readFailedRead: () =>
      selectFailedReadKey(client.getQueryCache().getAll().flatMap(listQueryFailures)),
    readFailedChange: () => selectUntoldChange(failedChanges, saidChanges),
    readAgain: () => {
      void client.refetchQueries({ predicate: (query) => listQueryFailures(query).length > 0 });
    },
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
