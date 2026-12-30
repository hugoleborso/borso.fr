import { buildQueryClient } from '@borso/shared/query-cache/query-client';

const GAME_STATE_STALE_TIME_MS = 2_000;

export const queryClient = buildQueryClient({ staleTime: GAME_STATE_STALE_TIME_MS, retry: 1 });
