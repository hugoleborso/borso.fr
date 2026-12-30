import { hasRead, type QueryRead } from '@borso/shared/query-cache/query-read';

export type AccountLayout = 'unread' | 'signed-out' | 'tabs' | 'stacked';

export interface AccountPageReads {
  readonly account: QueryRead<{ readonly account: unknown }>;
  readonly registration: QueryRead<{ readonly registration: unknown }>;
  readonly profile: QueryRead<unknown>;
}

export interface AccountPageView {
  readonly layout: AccountLayout;
  readonly isSummaryShown: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeAccountPage(reads: AccountPageReads): AccountPageView {
  if (reads.account.data === undefined) return { layout: 'unread', isSummaryShown: false };
  if (reads.account.data.account === null) return { layout: 'signed-out', isSummaryShown: false };
  const isRegistered = (reads.registration.data?.registration ?? null) !== null;
  const hasReadProfile = hasRead(reads.profile);
  return {
    layout: isRegistered && hasReadProfile ? 'tabs' : 'stacked',
    isSummaryShown: hasRead(reads.registration) && hasReadProfile,
  };
}
