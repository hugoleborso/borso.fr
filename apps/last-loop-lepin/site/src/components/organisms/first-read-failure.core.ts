import { hasRead } from '@borso/shared/query-cache/query-read';
import { partialMatchKey, type QueryKey } from '@tanstack/react-query';
import { isNotFoundError } from '../../lib/api-error.utils';
import { listWhen } from '../../lib/optional.utils';
import { authKeys } from '../../lib/queries/auth';
import { editionSettingsKeys } from '../../lib/queries/edition-settings.queries';
import { editionKeys } from '../../lib/queries/editions';
import { followKeys } from '../../lib/queries/follows.queries';
import { pushKeys } from '../../lib/queries/push.queries';
import { registrationKeys } from '../../lib/queries/registration.queries';
import { runnerKeys } from '../../lib/queries/runners';
import { standingKeys } from '../../lib/queries/standings';
import type { Route, RouteName } from '../../routes/route.core';
import { type RegistrationErrorKey, selectRegistrationErrorKey } from './registration-status.core';

export interface PageFacts {
  readonly route: Pick<Route, 'name' | 'editionSlug'>;
  readonly isSignedOut: boolean;
}

export interface CachedRead {
  readonly queryKey: QueryKey;
  readonly state: {
    readonly data: unknown;
    readonly error: unknown;
    readonly errorUpdateCount: number;
  };
}

const EVERY_READ: QueryKey = [];

const SECONDARY_ON_EVERY_PAGE: readonly QueryKey[] = [pushKeys.all, followKeys.all];

const SECONDARY_BY_ROUTE: Readonly<Record<RouteName, readonly QueryKey[]>> = {
  spectator: [authKeys.all, registrationKeys.all],
  admin: [],
  archives: [authKeys.all, editionKeys.current(), standingKeys.all],
  'archived-race': [authKeys.all],
  account: [],
  runner: [authKeys.all],
  shotgun: [],
  payment: [],
  confirmation: [],
  receipt: [],
  team: [],
  'team-join': [],
  waiver: [EVERY_READ],
  privacy: [EVERY_READ],
  'not-found': [EVERY_READ],
};

const ROUTES_BEHIND_SIGN_IN: ReadonlySet<RouteName> = new Set([
  'admin',
  'account',
  'payment',
  'confirmation',
  'receipt',
  'team',
  'team-join',
]);

const READS_BEHIND_SIGN_IN: readonly QueryKey[] = [
  editionKeys.all,
  editionSettingsKeys.all,
  registrationKeys.all,
];

const READS_WHOSE_PAGE_SAYS_ABSENT: readonly QueryKey[] = [
  editionKeys.details(),
  runnerKeys.details(),
  registrationKeys.teams(),
];

function isAmong(read: CachedRead, families: readonly QueryKey[]): boolean {
  return families.some((family) => partialMatchKey(read.queryKey, family));
}

function listSecondaryReads({ route, isSignedOut }: PageFacts): readonly QueryKey[] {
  return [
    ...SECONDARY_ON_EVERY_PAGE,
    ...SECONDARY_BY_ROUTE[route.name],
    ...listWhen(route.editionSlug !== '', editionKeys.current()),
    ...listWhen(isSignedOut && ROUTES_BEHIND_SIGN_IN.has(route.name), READS_BEHIND_SIGN_IN).flat(),
  ];
}

function hasFailed(read: CachedRead): boolean {
  const { error } = read.state;
  if (error === null) return false;
  return !(isNotFoundError(error) && isAmong(read, READS_WHOSE_PAGE_SAYS_ABSENT));
}

export function isFirstReadFailed(read: {
  readonly data: unknown;
  readonly errorUpdateCount: number;
}): boolean {
  return !hasRead(read) && read.errorUpdateCount > 0;
}

export type FirstReadKey = RegistrationErrorKey | 'common.unread' | 'common.unread-offline';

const KEY_BESIDE_THE_BUTTON: Partial<Record<RegistrationErrorKey, FirstReadKey>> = {
  'registration.error.generic': 'common.unread',
  'self-punch.no-connection': 'common.unread-offline',
};

function selectSentenceKey(error: unknown): FirstReadKey {
  const key = selectRegistrationErrorKey(error);
  return KEY_BESIDE_THE_BUTTON[key] ?? key;
}

// @FollowsBlueprint core-message-selection
export function selectFirstReadFailure(
  shownKey: FirstReadKey | null,
  reads: readonly CachedRead[],
  page: PageFacts,
): FirstReadKey | null {
  const secondary = listSecondaryReads(page);
  const failedOnce = reads.filter(
    (read) => isFirstReadFailed(read.state) && !isAmong(read, secondary),
  );
  const failed = failedOnce.find(hasFailed);
  if (failed !== undefined) return selectSentenceKey(failed.state.error);
  return failedOnce.some(({ state }) => state.error === null) ? shownKey : null;
}
