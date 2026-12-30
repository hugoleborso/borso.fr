import { type DefaultOptions, QueryClient } from '@tanstack/react-query';

export function buildQueryClient(queries: NonNullable<DefaultOptions['queries']>): QueryClient {
  return new QueryClient({
    defaultOptions: { queries, mutations: { retry: 0, networkMode: 'always' } },
  });
}
