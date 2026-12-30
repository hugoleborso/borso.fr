import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-error';
import { authKeys } from '../../lib/queries/auth';
import { editionSettingsKeys } from '../../lib/queries/edition-settings.queries';
import { editionKeys } from '../../lib/queries/editions';
import { followKeys } from '../../lib/queries/follows.queries';
import { passageKeys } from '../../lib/queries/passages.queries';
import { pushKeys } from '../../lib/queries/push.queries';
import { registrationKeys } from '../../lib/queries/registration.queries';
import { runnerKeys } from '../../lib/queries/runners';
import { standingKeys } from '../../lib/queries/standings';
import type { RouteName } from '../../routes/route.core';
import {
  type CachedRead,
  isFirstReadFailed,
  selectFirstReadFailure,
} from './first-read-failure.core';

const SLUG = 'lepin-2027';
const GENERIC = 'registration.error.generic';
const SERVER_ERROR = new ApiError(500, null);
const NOT_FOUND = new ApiError(404, null);

const ACCOUNT = authKeys.signedInAccount();
const CURRENT = editionKeys.current();
const MINE = registrationKeys.mine(SLUG);

const failedRead = (queryKey: CachedRead['queryKey'], error: Error = SERVER_ERROR): CachedRead => ({
  queryKey,
  state: { data: undefined, error, errorUpdateCount: 1 },
});
const readAgain = (queryKey: CachedRead['queryKey']): CachedRead => ({
  queryKey,
  state: { data: undefined, error: null, errorUpdateCount: 1 },
});
const waitingRead = (queryKey: CachedRead['queryKey']): CachedRead => ({
  queryKey,
  state: { data: undefined, error: null, errorUpdateCount: 0 },
});
const pageAt = (name: RouteName, editionSlug = '', isSignedOut = false) => ({
  route: { name, editionSlug },
  isSignedOut,
});

describe('isFirstReadFailed', () => {
  it.each([
    { state: 'waits for its first answer', data: undefined, errorUpdateCount: 0, isFailed: false },
    { state: 'failed with nothing read', data: undefined, errorUpdateCount: 1, isFailed: true },
    { state: 'failed after an answer', data: null, errorUpdateCount: 1, isFailed: false },
  ])('answers $isFailed for a read that $state', ({ data, errorUpdateCount, isFailed }) => {
    expect(isFirstReadFailed({ data, errorUpdateCount })).toBe(isFailed);
  });
});

describe('selectFirstReadFailure', () => {
  it('names the first read that failed with nothing to show', () => {
    const lost = failedRead(CURRENT, new TypeError('Failed to fetch'));
    expect(
      selectFirstReadFailure(
        null,
        [waitingRead(MINE), lost, failedRead(ACCOUNT)],
        pageAt('account'),
      ),
    ).toBe('self-punch.no-connection');
  });

  it('names nothing when a later read fails over an answer', () => {
    const kept = {
      queryKey: ACCOUNT,
      state: { data: { account: null }, error: SERVER_ERROR, errorUpdateCount: 1 },
    };
    expect(selectFirstReadFailure(GENERIC, [kept], pageAt('account'))).toBeNull();
  });

  it('keeps the sentence shown while the failed read is read again', () => {
    expect(selectFirstReadFailure(GENERIC, [readAgain(ACCOUNT)], pageAt('account'))).toBe(GENERIC);
    expect(selectFirstReadFailure(null, [readAgain(ACCOUNT)], pageAt('account'))).toBeNull();
  });

  it('drops the sentence once only first reads wait', () => {
    expect(selectFirstReadFailure(GENERIC, [waitingRead(MINE)], pageAt('account'))).toBeNull();
  });

  it.each([
    { read: 'edition', key: editionKeys.detail(SLUG) },
    { read: 'runner', key: runnerKeys.detail(SLUG, 'alice') },
    { read: 'team', key: registrationKeys.team('3L-7K2Q') },
  ])('leaves an unknown $read to its page and names any other failure of it', ({ key }) => {
    const page = pageAt('runner', SLUG);
    expect(selectFirstReadFailure(GENERIC, [failedRead(key, NOT_FOUND)], page)).toBeNull();
    expect(selectFirstReadFailure(null, [failedRead(key)], page)).toBe(GENERIC);
  });

  it('names what no page says is missing', () => {
    const read = failedRead(MINE, new ApiError(404, { error: 'edition-not-found' }));
    expect(selectFirstReadFailure(null, [read], pageAt('payment'))).toBe(
      'registration.error.edition-not-found',
    );
  });

  it.each<{ route: RouteName; keys: readonly CachedRead['queryKey'][] }>([
    { route: 'shotgun', keys: [pushKeys.subscription('d1'), followKeys.forEdition(SLUG)] },
    { route: 'spectator', keys: [ACCOUNT, MINE] },
    { route: 'archives', keys: [ACCOUNT, CURRENT, standingKeys.podium(SLUG)] },
    { route: 'archived-race', keys: [ACCOUNT] },
    { route: 'runner', keys: [ACCOUNT] },
    { route: 'waiver', keys: [registrationKeys.waiver(), CURRENT] },
    { route: 'privacy', keys: [ACCOUNT, CURRENT] },
    { route: 'not-found', keys: [ACCOUNT, CURRENT] },
  ])('leaves out what $route reads without', ({ route, keys }) => {
    for (const key of keys) {
      expect(selectFirstReadFailure(null, [failedRead(key)], pageAt(route))).toBeNull();
    }
  });

  it.each<{ route: RouteName; keys: readonly CachedRead['queryKey'][] }>([
    {
      route: 'spectator',
      keys: [CURRENT, standingKeys.events(SLUG), passageKeys.forEdition(SLUG)],
    },
    { route: 'archives', keys: [editionKeys.list()] },
    { route: 'archived-race', keys: [standingKeys.forEdition(SLUG)] },
    { route: 'runner', keys: [CURRENT, standingKeys.forEdition(SLUG)] },
    { route: 'shotgun', keys: [ACCOUNT, CURRENT, MINE, registrationKeys.unclaimed(SLUG)] },
    { route: 'admin', keys: [ACCOUNT, registrationKeys.admin(SLUG), runnerKeys.roster(SLUG)] },
  ])('names what $route cannot show without', ({ route, keys }) => {
    for (const key of keys) {
      expect(selectFirstReadFailure(null, [failedRead(key)], pageAt(route))).toBe(GENERIC);
    }
  });

  it('leaves out the current edition where the address names one', () => {
    expect(selectFirstReadFailure(null, [failedRead(CURRENT)], pageAt('runner', SLUG))).toBeNull();
  });

  it.each<RouteName>([
    'admin',
    'account',
    'payment',
    'confirmation',
    'receipt',
    'team',
    'team-join',
  ])('asks a signed-out visitor of %s for nothing but the sign-in', (route) => {
    const signedOut = pageAt(route, '', true);
    for (const key of [CURRENT, editionSettingsKeys.public(SLUG), registrationKeys.waiver()]) {
      expect(selectFirstReadFailure(null, [failedRead(key)], signedOut)).toBeNull();
      expect(selectFirstReadFailure(null, [failedRead(key)], pageAt(route))).toBe(GENERIC);
    }
    expect(selectFirstReadFailure(null, [failedRead(authKeys.configuration())], signedOut)).toBe(
      GENERIC,
    );
  });

  it('still needs the edition on the shotgun page of a signed-out visitor', () => {
    expect(selectFirstReadFailure(null, [failedRead(CURRENT)], pageAt('shotgun', '', true))).toBe(
      GENERIC,
    );
  });
});
