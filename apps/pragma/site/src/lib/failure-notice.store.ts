import {
  type MutationCacheNotifyEvent,
  type MutationMeta,
  notifyManager,
  type Query,
  type QueryCacheNotifyEvent,
  type QueryClient,
} from '@tanstack/react-query';
import {
  type ChangeOutcome,
  type FailedChange,
  type FailedChangeKey,
  isReadFailureToTell,
  recordOutcome,
} from './failure-notice.core';

export interface FailureNoticeStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly hasFailedRead: () => boolean;
  readonly readFailedChange: () => FailedChangeKey | null;
  readonly dismissFailedChanges: () => void;
}

interface WatchedChange {
  readonly mutationId: number;
  readonly options: { readonly scope?: { readonly id: string } };
  readonly state: { readonly variables: unknown } & Pick<ChangeOutcome, 'status' | 'error'>;
  readonly meta: MutationMeta | undefined;
}

const lastErrors = new WeakMap<object, unknown>();
const attachedObservers = new WeakMap<object, Set<unknown>>();

function observersOf(change: object): Set<unknown> {
  const attached = attachedObservers.get(change) ?? new Set();
  attachedObservers.set(change, attached);
  return attached;
}

function noteScreenThere(event: MutationCacheNotifyEvent): void {
  if (event.type !== 'observerAdded') return;
  observersOf(event.mutation).add(event.observer);
}

function noteScreenGone(event: MutationCacheNotifyEvent): void {
  if (event.type !== 'observerRemoved') return;
  observersOf(event.mutation).delete(event.observer);
}

function isFailureToTell(query: Query): boolean {
  return isReadFailureToTell({
    ...query.state,
    isShown: query.isActive(),
    error: query.state.error ?? lastErrors.get(query),
    marks: query.observers.map(({ options }) => options.meta?.isSaidByScreen),
  });
}

function createFailureNoticeStore(client: QueryClient): FailureNoticeStore {
  const listeners = new Set<() => void>();
  let failedChanges: readonly FailedChange[] = [];

  const tellListeners = (): void => {
    for (const listener of listeners) notifyManager.schedule(listener);
  };

  const noteRead = ({ query }: QueryCacheNotifyEvent): void => {
    const error: unknown = query.state.error ?? lastErrors.get(query);
    lastErrors.set(query, error);
    tellListeners();
  };

  const noteOutcome = (change: WatchedChange): void => {
    const { mutationId, options, state, meta } = change;
    failedChanges = recordOutcome(
      failedChanges,
      { mutationId, scopeId: options.scope?.id, variables: state.variables },
      {
        status: state.status,
        error: state.error,
        isScreenThere: observersOf(change).size > 0,
        isSaidByScreen: meta?.isSaidByScreen,
      },
    );
    tellListeners();
  };

  const noteChange = (event: MutationCacheNotifyEvent): void => {
    if (event.type !== 'updated') return;
    noteOutcome(event.mutation);
  };

  client.getQueryCache().subscribe(noteRead);
  for (const note of [noteScreenThere, noteScreenGone, noteChange]) {
    client.getMutationCache().subscribe(note);
  }

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    hasFailedRead: () => client.getQueryCache().getAll().some(isFailureToTell),
    readFailedChange: () => failedChanges.at(-1)?.messageKey ?? null,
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
