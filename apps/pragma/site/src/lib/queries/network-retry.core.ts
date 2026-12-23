import { NetworkDropError } from '../read-batch.core';
import { selectRetryDelay } from '../live-invalidation.core';

export interface ReadState {
  readonly state: { readonly error: unknown; readonly errorUpdateCount: number };
}

// @FollowsBlueprint core-decision
export function selectNetworkRetryDelay(
  { state }: ReadState,
  isMemberPresent: boolean,
): number | false {
  if (!isMemberPresent || !(state.error instanceof NetworkDropError)) return false;
  return selectRetryDelay(state.errorUpdateCount);
}
