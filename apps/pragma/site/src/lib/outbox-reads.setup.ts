import type { Query, QueryFunctionContext } from '@tanstack/react-query';
import { outbox } from './api.client';
import { selectWrittenRootsBehind } from './queries/query-read-roots.core';

// @FollowsBlueprint machine-singleton
export async function waitForKeptChanges<Data>(
  read: (context: QueryFunctionContext) => Data | Promise<Data>,
  context: QueryFunctionContext,
  query: Pick<Query, 'state'>,
): Promise<Data> {
  if (query.state.data !== undefined) {
    await outbox.whenNothingWaits(selectWrittenRootsBehind(context.queryKey[0]));
  }
  return await read(context);
}
