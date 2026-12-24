import { applyUpdate, type Update } from './optimistic-write.core';

interface ExactKey {
  readonly queryKey: readonly unknown[];
  readonly exact: true;
}

interface CachedQuery {
  readonly state: { readonly isInvalidated: boolean };
  readonly invalidate: () => void;
}

export interface QueryCacheAccess {
  readonly getQueryCache: () => {
    readonly find: (filters: ExactKey) => CachedQuery | undefined;
  };
  readonly getQueryData: (queryKey: readonly unknown[]) => unknown;
  readonly setQueryData: (queryKey: readonly unknown[], update: unknown) => unknown;
  readonly resetQueries: (filters: ExactKey) => Promise<void>;
}

interface CacheWrite {
  before: unknown;
  replay(before: unknown): unknown;
  next: CacheWrite | undefined;
}

interface History {
  readonly lastWrite: CacheWrite;
  readonly written: unknown;
}

const historyOf = new WeakMap<CachedQuery, History>();

function append(query: CachedQuery, write: CacheWrite, written: unknown): void {
  const history = historyOf.get(query);
  if (history !== undefined) history.lastWrite.next = write;
  historyOf.set(query, { lastWrite: write, written });
}

function recordRead(query: CachedQuery, now: unknown): void {
  const history = historyOf.get(query);
  if (history === undefined || history.written === now) return;
  append(query, { before: history.written, replay: () => now, next: undefined }, now);
}

function replayWithout(refused: CacheWrite): unknown {
  let state = refused.before;
  for (let write = refused.next; write !== undefined; write = write.next) {
    write.before = state;
    state = write.replay(state);
  }
  return state;
}

function store(queryClient: QueryCacheAccess, queryKey: readonly unknown[], update: unknown) {
  const query = queryClient.getQueryCache().find({ queryKey, exact: true });
  const wasStale = query?.state.isInvalidated === true;
  queryClient.setQueryData(queryKey, update);
  if (wasStale) query.invalidate();
  return queryClient.getQueryCache().find({ queryKey, exact: true });
}

/**
 * @Blueprint query-write-keeping-staleness
 * @BlueprintName Cache Write That Keeps Another Member's Staleness
 * @BlueprintUsage Use for every `setQueryData` a mutation makes on a key a stale message can invalidate, in `onSuccess`. `onMutate` writes through `writeOptimistically`, which keeps the staleness too.
 * @BlueprintDescription `setQueryData` records a fresh fetch, so it clears the invalidation a stale message set and stamps the entry as just loaded. A member who writes after another member's write would then keep the other member's change hidden behind a list marked fresh, across a reload too, since the persisted cache keeps that freshness. Writing through this function puts the invalidation back when the entry already had it, with `Query.invalidate`, which marks the entry stale without refetching, so the write never triggers the read-after-write `GET` the optimistic blueprints refuse.
 */
export function writeKeepingStaleness<Data>(
  queryClient: QueryCacheAccess,
  queryKey: readonly unknown[],
  update: Update<Data>,
): void {
  writeOptimistically<Data>(queryClient, queryKey, update);
}

/**
 * @Blueprint query-write-that-can-be-undone
 * @BlueprintName Optimistic Cache Write That Can Be Undone
 * @BlueprintUsage Use for every cache write in `onMutate`. Return the function it gives in the context, and call it in `onError`.
 * @BlueprintDescription `onMutate` runs at once while the request waits for the ones before it, so several predictions sit in the cache together. Restoring the state read before one of them would also erase each one written since, and a row the server accepted would stay missing until the next read. The function returned here plays the later writes again from the state before the refused one, the predictions and the stored answers alike, so only the refused change leaves. An entry the write created is reset. Give an update that reads nothing but its argument: one that closes over a value read from the cache would play the refused change again.
 */
export function writeOptimistically<Data>(
  queryClient: QueryCacheAccess,
  queryKey: readonly unknown[],
  update: Update<Data>,
): () => void {
  const before = queryClient.getQueryData(queryKey);
  const query = store(queryClient, queryKey, update);
  if (query === undefined) return () => undefined;
  recordRead(query, before);
  const write: CacheWrite = {
    before,
    replay: (state: Data | undefined) => applyUpdate(update, state),
    next: undefined,
  };
  append(query, write, queryClient.getQueryData(queryKey));
  return () => {
    recordRead(query, queryClient.getQueryData(queryKey));
    write.replay = (state) => state;
    const state = replayWithout(write);
    if (state === undefined) void queryClient.resetQueries({ queryKey, exact: true });
    else store(queryClient, queryKey, state);
    const lastWrite = historyOf.get(query)?.lastWrite ?? write;
    historyOf.set(query, { lastWrite, written: queryClient.getQueryData(queryKey) });
  };
}
