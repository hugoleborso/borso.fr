import type { QueryClient } from '@tanstack/react-query';
import { selectRetryDelay } from '../live-invalidation.core';
import { ChangeWaitsError } from './change-runner.setup';

const ONE_LINE = { id: 'band-changes' } as const;

// @FollowsBlueprint machine-singleton
export async function sendFromOtherTab(
  queryClient: QueryClient,
  attempt: () => Promise<void>,
): Promise<void> {
  const sending = queryClient.getMutationCache().build(queryClient, {
    mutationFn: attempt,
    scope: ONE_LINE,
    networkMode: 'online',
    retry: true,
    retryDelay: (failures: number, error: Error) => {
      const asked = error instanceof ChangeWaitsError ? error.waitMilliseconds : null;
      return asked ?? selectRetryDelay(failures);
    },
  });
  await sending.execute(undefined);
}
