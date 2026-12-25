import type { Mutation, QueryClient, QueryFilters } from '@tanstack/react-query';

type AnyMutation = Mutation<unknown, unknown>;

const STATUSES_ON_SCREEN: ReadonlySet<string> = new Set(['pending', 'success']);

function hasLaterChange(mutation: AnyMutation, client: QueryClient): boolean {
  const all = client.getMutationCache().getAll();
  const later = all.filter((other) => other.mutationId > mutation.mutationId);
  return later.some(({ state }) => STATUSES_ON_SCREEN.has(state.status));
}

function readAgainOnceSettled(client: QueryClient, filters: QueryFilters): void {
  const isStillStale = (): boolean =>
    client.isMutating() > 0 ||
    client
      .getQueryCache()
      .findAll(filters)
      .some((query) => query.state.isInvalidated);
  const unsubscribe = client.getMutationCache().subscribe(({ type }) => {
    if (type !== 'updated' || client.isMutating() > 0) return;
    void client.invalidateQueries(filters).then(() => {
      const isReadAgain = !isStillStale();
      if (isReadAgain) unsubscribe();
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
  if (onError === undefined || !hasLaterChange(mutation, client)) return;
  mutation.setOptions({
    ...mutation.options,
    onError: (...refusal) => {
      const queries = client.getQueryCache().getAll();
      const shown = queries.map((query) => ({ query, state: query.state }));
      const rollback = onError(...refusal);
      const rolledBack = shown.filter(
        ({ query, state }) =>
          state.data !== undefined && state.dataUpdateCount !== query.state.dataUpdateCount,
      );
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
