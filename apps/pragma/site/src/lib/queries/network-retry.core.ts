import { NetworkDropError } from '../read-batch.core';
import { selectRetryDelay } from '../live-invalidation.core';

export interface ReadState {
  readonly state: { readonly error: unknown; readonly errorUpdateCount: number };
}

export function isDroppedByNetwork({ state }: ReadState): boolean {
  return state.error instanceof NetworkDropError;
}

export interface ReturnRead extends ReadState {
  readonly state: ReadState['state'] & { readonly status: string };
  readonly isStale: () => boolean;
}

// @FollowsBlueprint core-decision
export function isReadAgainOnReturn(read: ReturnRead, isKeptLive: boolean): boolean {
  if (isDroppedByNetwork(read)) return true;
  return !isKeptLive && read.state.status === 'success' && read.isStale();
}

// @FollowsBlueprint core-decision
export function selectNetworkRetryDelay(read: ReadState, isMemberPresent: boolean): number | false {
  if (!isMemberPresent || !isDroppedByNetwork(read)) return false;
  return selectRetryDelay(read.state.errorUpdateCount - 1);
}
