import type { Mutation, QueryClient, QueryFilters } from '@tanstack/react-query';
import { hasLaterChange, isReadAgain, isRolledBack } from './later-changes.core';

type AnyMutation = Mutation<unknown, unknown>;

function readAgainOnceSettled(client: QueryClient, filters: QueryFilters): void {
  const unsubscribe = client.getMutationCache().subscribe(({ type }) => {
    if (type !== 'updated') return;
    if (client.isMutating() > 0) return;
    void client.invalidateQueries(filters).then(() => {
      const reads = client.getQueryCache().findAll(filters);
      const areStale = reads.map((query) => query.state.isInvalidated);
      const isDone = isReadAgain({ changesInFlight: client.isMutating(), areStale });
      if (isDone) unsubscribe();
    });
  });
}

// @FollowsBlueprint machine-singleton
export function keepLaterChanges(
  mutation: AnyMutation,
  client: QueryClient,
  readAgain: typeof readAgainOnceSettled = readAgainOnceSettled,
): void {
  const { onError } = mutation.options;
  if (onError === undefined) return;
  if (!hasLaterChange(mutation, client.getMutationCache().getAll())) return;
  mutation.setOptions({
    ...mutation.options,
    onError: (...refusal) => {
      const queries = client.getQueryCache().getAll();
      const shown = queries.map((query) => ({ query, state: query.state }));
      const rollback = onError(...refusal);
      const rolledBack = shown.filter(({ query, state }) => isRolledBack(state, query.state));
      for (const { query, state } of rolledBack) {
        const { fetchStatus, fetchMeta } = query.state;
        query.setState({ ...state, fetchStatus, fetchMeta });
      }
      const hashes = new Set(rolledBack.map(({ query }) => query.queryHash));
      readAgain(client, { predicate: (query) => hashes.has(query.queryHash) });
      return rollback;
    },
  });
}
