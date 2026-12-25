import type { Mutation, Query, QueryClient } from '@tanstack/react-query';
import { isBandDataQuery } from '../components/organisms/session-gate.core';
import { writeKeepingStaleness } from './queries/cache-write.queries';
import { hasSessionMarker } from './session-marker.adapter';

type AnyMutation = Mutation<unknown, unknown>;

const STATUSES_ON_SCREEN: ReadonlySet<string> = new Set(['pending', 'success']);

function hasLaterChange(mutation: AnyMutation, client: QueryClient): boolean {
  const all = client.getMutationCache().getAll();
  const later = all.filter((other) => other.mutationId > mutation.mutationId);
  return later.some(({ state }) => STATUSES_ON_SCREEN.has(state.status));
}

function putBack(client: QueryClient, shown: ReadonlyMap<Query, unknown>): void {
  const rolledBack = new Set(
    [...shown.keys()].filter((query) => query.state.data !== shown.get(query)),
  );
  for (const query of rolledBack) {
    writeKeepingStaleness(client, query.queryKey, shown.get(query));
  }
  void client.invalidateQueries({ predicate: (query) => rolledBack.has(query) });
}

function forgetRestored(client: QueryClient, shown: ReadonlyMap<Query, unknown>): void {
  client.removeQueries({
    predicate: (query) => !shown.has(query) && isBandDataQuery(query.queryKey),
  });
}

// @FollowsBlueprint machine-singleton
export function limitRollback(mutation: AnyMutation, client: QueryClient): void {
  const { onError } = mutation.options;
  const isSessionEnded = !hasSessionMarker();
  const isFollowed = hasLaterChange(mutation, client);
  if (onError === undefined || (!isSessionEnded && !isFollowed)) return;
  mutation.setOptions({
    ...mutation.options,
    onError: (...refusal) => {
      const queries = client.getQueryCache().getAll();
      const shown = new Map(
        queries
          .filter((query) => query.state.data !== undefined)
          .map((query) => [query, query.state.data]),
      );
      const rollback = onError(...refusal);
      if (isFollowed) putBack(client, shown);
      if (isSessionEnded) forgetRestored(client, shown);
      return rollback;
    },
  });
}
