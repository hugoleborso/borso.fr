import {
  hashKey,
  type Query,
  type QueryClient,
  type QueryFunctionContext,
  type QueryKey,
} from '@tanstack/react-query';
import { outbox } from './api.client';
import { applyKeptChanges, isReadingUnsentRow } from './kept-changes-over-read.core';
import type { KeptChange } from './outbox.core';
import { isLeftUnread } from './queries/read-failure.core';
import { selectWrittenRootsBehind } from './queries/query-read-roots.core';

type Read<Data> = (context: QueryFunctionContext) => Data | Promise<Data>;

async function whenShown(client: QueryClient, key: QueryKey): Promise<void> {
  const queryHash = hashKey(key);
  await new Promise<void>((resolve) => {
    const stopListening = client.getQueryCache().subscribe((event) => {
      const isStored = event.type === 'updated' && event.action.type === 'success';
      if (!isStored || event.query.queryHash !== queryHash) return;
      stopListening();
      resolve();
    });
  });
}

async function readBesideKeptChanges<Data>(
  read: Read<Data>,
  context: QueryFunctionContext,
  roots: readonly string[],
): Promise<Data> {
  const seen = new Map<string, KeptChange>();
  const noteWaiting = (): void => {
    const ofThisList = outbox.listWaiting().filter((change) => roots.includes(change.root));
    for (const change of ofThisList) seen.set(change.key, change);
  };
  noteWaiting();
  const stopWatching = outbox.subscribe(noteWaiting);
  const answer = await Promise.resolve(read(context)).finally(stopWatching);
  if (seen.size === 0) return answer;
  const { client, queryKey } = context;
  void Promise.all([whenShown(client, queryKey), outbox.whenNothingWaits(roots)]).then(
    async () => await client.invalidateQueries({ queryKey, exact: true }),
  );
  return applyKeptChanges(answer, [...seen.values()]);
}

// @FollowsBlueprint machine-singleton
export async function waitForKeptChanges<Data>(
  read: Read<Data>,
  context: QueryFunctionContext,
  query: Pick<Query, 'state'>,
): Promise<Data> {
  const roots = selectWrittenRootsBehind(context.queryKey[0]);
  const isFirstRead = query.state.data === undefined;
  const isRowUnsent = isReadingUnsentRow(context.queryKey, outbox.listWaiting());
  if (isFirstRead && !isRowUnsent) return await readBesideKeptChanges(read, context, roots);
  await outbox.whenNothingWaits(roots);
  return await read(context);
}

// @FollowsBlueprint machine-singleton
export function readAgainWhenLeftUnread(client: QueryClient): void {
  client.getQueryCache().subscribe(({ type, query: { queryHash, state } }) => {
    if (type !== 'updated' || !isLeftUnread(state)) return;
    const leftUnread = {
      type: 'active',
      predicate: (query: Query) => query.queryHash === queryHash && isLeftUnread(query.state),
    } as const;
    void Promise.resolve().then(async () => await client.refetchQueries(leftUnread));
  });
}
