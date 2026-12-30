import { buildQueryClient } from '@borso/shared/query-cache/query-client';

// @FollowsBlueprint browser-edge-module
export const queryClient = buildQueryClient({ retry: false, refetchOnWindowFocus: false });
