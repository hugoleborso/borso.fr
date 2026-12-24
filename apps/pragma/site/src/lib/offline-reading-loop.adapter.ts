/** @Feature shell */

import { selectRetryDelay } from './live-invalidation.core';
import type { OfflineReadingOutcome } from './queries/offline-reading.queries';

export interface OfflineReadingLoopSettings {
  readonly load: (staleTime: number) => Promise<OfflineReadingOutcome>;
  readonly isMemberPresent: () => boolean;
  readonly retryStaleTime: number;
}

// @FollowsBlueprint machine-singleton
export function createOfflineReadingLoop({
  load,
  isMemberPresent,
  retryStaleTime,
}: OfflineReadingLoopSettings): (staleTime: number) => void {
  let failedAttempts = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;

  async function run(staleTime: number): Promise<void> {
    const outcome = await load(staleTime);
    clearTimeout(retry);
    const isEverythingRead = outcome === 'done';
    if (isEverythingRead) {
      failedAttempts = 0;
      return;
    }
    if (!isMemberPresent()) return;
    retry = setTimeout(() => void run(retryStaleTime), selectRetryDelay(failedAttempts));
    failedAttempts += 1;
  }

  return (staleTime) => void run(staleTime);
}
