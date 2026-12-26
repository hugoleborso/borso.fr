import type { Mutation, QueryClient } from '@tanstack/react-query';
import { keepLaterChanges } from '@borso/shared/query-cache/later-changes';
import { isBandDataQuery } from '../components/organisms/session-gate.core';
import { hasSessionMarker } from './session-marker.adapter';

// @FollowsBlueprint machine-singleton
export function limitRollback(mutation: Mutation<unknown, unknown>, client: QueryClient): void {
  keepLaterChanges(mutation, client, (_client, filters) => void client.invalidateQueries(filters));
  const { onError } = mutation.options;
  if (onError === undefined || hasSessionMarker()) return;
  mutation.setOptions({
    ...mutation.options,
    onError: (...refusal) => {
      const queries = client.getQueryCache().getAll();
      const shown = new Set(queries.filter((query) => query.state.data !== undefined));
      const rollback = onError(...refusal);
      client.removeQueries({
        predicate: (query) => !shown.has(query) && isBandDataQuery(query.queryKey),
      });
      return rollback;
    },
  });
}
