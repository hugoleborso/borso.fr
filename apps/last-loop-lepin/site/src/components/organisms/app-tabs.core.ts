import type { NavigationItemState, RouteName } from '../../routes/route.core';

export type AppTab = 'course' | 'live' | 'archives' | 'account';

export const APP_TABS: readonly AppTab[] = ['course', 'live', 'archives', 'account'];

const HOME_PATH = '/';

export const PATH_BY_TAB: Readonly<Record<AppTab, string>> = {
  course: HOME_PATH,
  live: HOME_PATH,
  archives: '/archives',
  account: '/compte',
};

// @FollowsBlueprint core-lookup-table
const TAB_BY_ROUTE: Readonly<Record<RouteName, AppTab | null>> = {
  spectator: 'course',
  shotgun: 'course',
  payment: 'course',
  confirmation: 'course',
  waiver: 'course',
  runner: 'live',
  archives: 'archives',
  'archived-race': 'archives',
  account: 'account',
  team: 'account',
  'team-join': 'account',
  receipt: 'account',
  admin: 'account',
  privacy: null,
  'not-found': null,
};

export function selectActiveTab(route: RouteName, isRacing: boolean): AppTab | null {
  if (route === 'spectator' && isRacing) return 'live';
  return TAB_BY_ROUTE[route];
}

export function selectAppTabState(activeTab: AppTab | null, tab: AppTab): NavigationItemState {
  return activeTab === tab ? 'active' : 'inactive';
}
