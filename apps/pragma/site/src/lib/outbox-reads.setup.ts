import type { Query, QueryFunctionContext } from '@tanstack/react-query';
import { outbox } from './api.client';
import { selectWrittenRootsBehind } from './queries/query-read-roots.core';

type Read<Data> = (context: QueryFunctionContext) => Data | Promise<Data>;

async function readBesideKeptChanges<Data>(
  read: Read<Data>,
  context: QueryFunctionContext,
  roots: readonly string[],
): Promise<Data> {
  const isChangeWaiting = (): boolean =>
    outbox.read().waitingRoots.some((root) => roots.includes(root));
  const wasChangeWaiting = isChangeWaiting();
  const firstAnswer = await read(context);
  if (!wasChangeWaiting) return firstAnswer;
  if (!isChangeWaiting()) return await read(context);
  const { client, queryKey } = context;
  void outbox
    .whenNothingWaits(roots)
    .then(async () => await client.invalidateQueries({ queryKey, exact: true }));
  return firstAnswer;
}

// @FollowsBlueprint machine-singleton
export async function waitForKeptChanges<Data>(
  read: Read<Data>,
  context: QueryFunctionContext,
  query: Pick<Query, 'state'>,
): Promise<Data> {
  const roots = selectWrittenRootsBehind(context.queryKey[0]);
  if (query.state.data === undefined) return await readBesideKeptChanges(read, context, roots);
  await outbox.whenNothingWaits(roots);
  return await read(context);
}
