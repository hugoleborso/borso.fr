import {
  applyUpdate,
  type OptimisticWrite,
  takeBackWrite,
  type Update,
} from './optimistic-write.core';
import { type Undo, undoOwnChange, undoWholeValue } from './undo-own-change.core';

export { undoWholeValue };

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

const lastWriteOf = new WeakMap<CachedQuery, OptimisticWrite>();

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
  const query = queryClient.getQueryCache().find({ queryKey, exact: true });
  const wasStale = query?.state.isInvalidated === true;
  queryClient.setQueryData(queryKey, update);
  if (wasStale) query.invalidate();
}

/**
 * @Blueprint query-write-that-can-be-undone
 * @BlueprintName Optimistic Cache Write That Can Be Undone
 * @BlueprintUsage Use for every cache write in `onMutate`. Return the function it gives in the context, and call it in `onError`.
 * @BlueprintDescription `onMutate` runs at once while the request waits for the ones before it, so several predictions sit in the cache together. Restoring the state read before one of them would also erase each one written since, and a row the server accepted would stay missing until the next read. The function returned here takes back only what this write changed, and leaves what was written after it. It also takes the change out of what each later write remembers, so two refusals in a row end on the first value. While nothing but such writes touched the entry, the later ones are played again from the state before the refused one, so a later write of the same value stays. An entry the write created is reset. Pass `undoWholeValue` when each request sends the whole value.
 */
export function writeOptimistically<Data>(
  queryClient: QueryCacheAccess,
  queryKey: readonly unknown[],
  update: Update<Data>,
  undo: Undo = undoOwnChange,
): () => void {
  const before = queryClient.getQueryData(queryKey);
  writeKeepingStaleness<Data>(queryClient, queryKey, update);
  const query = queryClient.getQueryCache().find({ queryKey, exact: true });
  if (query === undefined) return () => undefined;
  const write: OptimisticWrite = {
    before,
    written: queryClient.getQueryData(queryKey),
    undo,
    replay: (state: Data | undefined) => applyUpdate(update, state),
    next: undefined,
  };
  const previous = lastWriteOf.get(query);
  if (previous !== undefined) previous.next = write;
  lastWriteOf.set(query, write);
  return () => {
    const undone = takeBackWrite(write, queryClient.getQueryData(queryKey));
    if (undone === undefined) void queryClient.resetQueries({ queryKey, exact: true });
    else writeKeepingStaleness<unknown>(queryClient, queryKey, undone);
  };
}
