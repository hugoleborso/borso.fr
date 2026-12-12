import { ApiError } from './api-error';

const THROTTLED_STATUS = 503;
const MAX_THROTTLED_RETRIES = 8;
const MIN_RETRY_DELAY_MS = 200;
const RETRY_DELAY_SPREAD_MS = 800;

// @FollowsBlueprint utils-pure-module
export function shouldRetryThrottledClick(failureCount: number, error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === THROTTLED_STATUS &&
    failureCount < MAX_THROTTLED_RETRIES
  );
}

export function pickThrottledRetryDelay(random: () => number): number {
  return MIN_RETRY_DELAY_MS + Math.floor(random() * RETRY_DELAY_SPREAD_MS);
}
