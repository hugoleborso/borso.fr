import { ApiError } from '../api.client';
import { readBandListName } from '../band/band-lists.core';
import { isRetryableStatus, NetworkDropError } from '../read-batch.core';
import { selectRetryDelay } from '../live-invalidation.core';

export const STALE_ON_EVERY_VISIT_MS = 0;

export interface ReadState {
  readonly queryKey: readonly unknown[];
  readonly state: { readonly error: unknown; readonly errorUpdateCount: number };
}

function isLeftUnanswered({ queryKey, state: { error } }: ReadState): boolean {
  if (error instanceof NetworkDropError) return true;
  const isServerDown = error instanceof ApiError && isRetryableStatus(error.status);
  return isServerDown && readBandListName(queryKey) !== null;
}

export interface ReturnRead extends ReadState {
  readonly state: ReadState['state'] & { readonly status: string };
  readonly isStale: () => boolean;
}

// @FollowsBlueprint core-decision
export function isReadAgainOnReturn(read: ReturnRead, isKeptLive: boolean): boolean {
  if (isLeftUnanswered(read)) return true;
  return !isKeptLive && read.state.status === 'success' && read.isStale();
}

// @FollowsBlueprint core-decision
export function selectNetworkRetryDelay(read: ReadState, isMemberPresent: boolean): number | false {
  if (!isMemberPresent || !isLeftUnanswered(read)) return false;
  return selectRetryDelay(read.state.errorUpdateCount - 1);
}
