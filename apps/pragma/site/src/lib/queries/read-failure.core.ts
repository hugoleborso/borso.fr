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

export interface ReadNews {
  readonly type: string;
  readonly query: { readonly state: Pick<QueryState, 'status' | 'fetchStatus'> };
}

export function isJustLeftUnread({ type, query }: ReadNews): boolean {
  return type === 'updated' && isLeftUnread(query.state);
}

export interface CachedRead {
  readonly queryHash: string;
  readonly state: Pick<QueryState, 'status' | 'fetchStatus'>;
}

export function isStillLeftUnread(read: CachedRead, leftHash: string): boolean {
  return read.queryHash === leftHash && isLeftUnread(read.state);
}
