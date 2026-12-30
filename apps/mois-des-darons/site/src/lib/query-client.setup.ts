import { buildQueryClient } from '@borso/shared/query-cache/query-client';

const STALE_TIME_MILLISECONDS = 5_000;

export const queryClient = buildQueryClient({ staleTime: STALE_TIME_MILLISECONDS, retry: 1 });
