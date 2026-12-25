import type { QueryState } from '@tanstack/react-query';

type ReadFailure = Pick<QueryState, 'status' | 'error'>;

// @FollowsBlueprint core-decision
export function selectReadFailure(state: ReadFailure | undefined): ReadFailure | null {
  if (state?.status !== 'error') return null;
  return { status: state.status, error: state.error };
}

export function isLeftUnread(state: Pick<QueryState, 'status' | 'fetchStatus'>): boolean {
  return state.status === 'pending' && state.fetchStatus === 'idle';
}
