import { NetworkDropError } from '../read-batch.core';
import { selectRetryDelay } from '../live-invalidation.core';

export interface ReadState {
  readonly state: { readonly error: unknown; readonly errorUpdateCount: number };
}

export function isDroppedByNetwork({ state }: ReadState): boolean {
  return state.error instanceof NetworkDropError;
}

// @FollowsBlueprint core-decision
export function selectNetworkRetryDelay(read: ReadState, isMemberPresent: boolean): number | false {
  if (!isMemberPresent || !isDroppedByNetwork(read)) return false;
  return selectRetryDelay(read.state.errorUpdateCount);
}
