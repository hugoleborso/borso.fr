import { QueryClient } from '@tanstack/react-query';

const GAME_STATE_STALE_TIME_MILLISECONDS = 2_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: GAME_STATE_STALE_TIME_MILLISECONDS,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: { retry: 0, networkMode: 'always' },
  },
});
