import { QueryClient } from '@tanstack/react-query';

const STALE_TIME_MILLISECONDS = 5_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: STALE_TIME_MILLISECONDS, retry: 1 },
    mutations: { retry: 0, networkMode: 'always' },
  },
});
