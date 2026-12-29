import { describe, expect, it } from 'vitest';
import { type AccountPageReads, describeAccountPage } from './account-page.core';

const UNREAD = { data: undefined };
const READ = { data: { profile: null } };
const REGISTERED: AccountPageReads = {
  account: { data: { account: { id: 'lou' } } },
  registration: { data: { registration: { status: 'holding' } } },
  profile: READ,
};

// @FollowsBlueprint test-pure-unit
describe('describeAccountPage', () => {
  it('waits for the account, then offers the sign-in to a visitor, whatever is kept of another', () => {
    expect(describeAccountPage({ ...REGISTERED, account: UNREAD })).toEqual({
      layout: 'unread',
      isSummaryShown: false,
    });
    expect(describeAccountPage({ ...REGISTERED, account: { data: { account: null } } })).toEqual({
      layout: 'signed-out',
      isSummaryShown: false,
    });
  });

  it('splits the page in tabs for a registered runner whose profile is read', () => {
    expect(describeAccountPage(REGISTERED)).toEqual({ layout: 'tabs', isSummaryShown: true });
    expect(describeAccountPage({ ...REGISTERED, profile: UNREAD })).toEqual({
      layout: 'stacked',
      isSummaryShown: false,
    });
  });

  it('stacks the account and the summary of a person without a registration', () => {
    const registration = { data: { registration: null } };
    expect(describeAccountPage({ ...REGISTERED, registration })).toEqual({
      layout: 'stacked',
      isSummaryShown: true,
    });
  });

  it('shows no summary before the registration is read', () => {
    expect(describeAccountPage({ ...REGISTERED, registration: UNREAD })).toEqual({
      layout: 'stacked',
      isSummaryShown: false,
    });
  });
});
