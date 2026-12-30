// @vitest-environment jsdom
import { type Query, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import english from '../i18n/en.json';
import { i18next } from '../i18n/i18n';
import type { RegistrationDto } from '../lib/race.types';
import { WaiverText } from '../components/organisms/WaiverText';
import { AccountPage } from './AccountPage';
import { AdminPage } from './AdminPage';
import { ShotgunPage } from './ShotgunPage';
import { TeamJoinPage } from './TeamJoinPage';

const SLUG = 'lepin-2027';
const FAR_FUTURE = '2099-05-15T04:00:00.000Z';
const EDITION_PATH = '/api/editions/current';
const ACCOUNT_PATH = '/api/auth/me';
const CONFIGURATION_PATH = '/api/auth/config';
const REGISTRATION_PATH = '/api/me/registration';
const PROFILE_PATH = '/api/me/profile';
const WAIVER_PATH = '/api/waiver/current';
const TEAM_PATH = '/api/teams/3L-7K2Q';

const HOLDING: RegistrationDto = {
  requestId: 'request-1',
  editionSlug: SLUG,
  kind: 'solo',
  role: 'solo',
  status: 'holding',
  rank: 1,
  waitlistPosition: null,
  deadline: null,
  requestedAt: '2020-01-17T11:00:01.000Z',
  paymentStatus: 'unpaid',
  paymentMethod: 'transfer',
  paymentReference: '3L-7K2Q',
  transferDeclaredAt: null,
  paidAt: null,
  paymentInstructions: null,
  amountDueCents: 4_000,
  waiver: { currentVersion: '1', acceptedVersion: null, acceptedAt: null },
  team: null,
  bibLabel: null,
  runnerSlug: null,
  whatsappUrl: null,
};

const ANSWERS: Readonly<Record<string, unknown>> = {
  [EDITION_PATH]: {
    edition: { slug: SLUG, displayName: 'Last Loop', startsAt: FAR_FUTURE, endsAt: FAR_FUTURE },
  },
  [`/api/editions/${SLUG}/registration`]: {
    registration: {
      editionSlug: SLUG,
      shotgunOpensAt: '2020-01-17T11:00:00.000Z',
      soloSeats: 50,
      relaySeats: 0,
      soloSeatsLeft: 49,
      relaySeatsLeft: 0,
      relayTeamSize: 4,
      priceCents: 4_000,
      relayPriceCents: null,
      requiresLicenceOrPps: false,
      stations: [],
    },
  },
  [`/api/standings/${SLUG}`]: { standings: { ranked: [], relayRanked: [] } },
  [ACCOUNT_PATH]: {
    account: { id: 'a1', email: 'dora@example.test', displayName: 'Dora', isOrganiser: false },
  },
  [CONFIGURATION_PATH]: { googleClientId: null, testSignIn: false },
  [REGISTRATION_PATH]: { registration: null },
  [PROFILE_PATH]: {
    profile: {
      birthDate: null,
      emergencyContactName: null,
      emergencyContactPhone: null,
      phone: null,
      licenceOrPpsNumber: null,
    },
  },
  [WAIVER_PATH]: { waiver: { version: '1', sha256: 'a'.repeat(64), text: 'Le règlement' } },
  [TEAM_PATH]: {
    team: {
      name: 'Les Lacustres',
      code: '3L-7K2Q',
      members: [],
      completeness: { size: 4, memberCount: 1, signedCount: 0 },
    },
  },
};

const SIGNED_OUT = { [ACCOUNT_PATH]: { account: null } };
const account = { name: 'the account page', page: <AccountPage /> };
const shotgun = { name: 'the shotgun page', page: <ShotgunPage /> };
const teamJoin = { name: 'the team page', page: <TeamJoinPage teamCode="3L-7K2Q" /> };
const admin = { name: 'the organiser page', page: <AdminPage /> };
const waiver = { name: 'the rules', page: <WaiverText /> };

const CASES = [
  {
    ...account,
    path: ACCOUNT_PATH,
    answers: SIGNED_OUT,
    kept: english.account.password['submit-sign-in'],
  },
  {
    ...account,
    path: CONFIGURATION_PATH,
    answers: SIGNED_OUT,
    kept: english.account['google-not-configured'],
  },
  {
    ...account,
    path: REGISTRATION_PATH,
    answers: { [REGISTRATION_PATH]: { registration: HOLDING } },
    kept: english.account.registration.tab,
  },
  {
    ...account,
    path: PROFILE_PATH,
    answers: { [REGISTRATION_PATH]: { registration: HOLDING } },
    kept: english.account.registration.tab,
  },
  {
    ...shotgun,
    path: ACCOUNT_PATH,
    answers: SIGNED_OUT,
    kept: english.account.password['sign-in'],
  },
  { ...shotgun, path: REGISTRATION_PATH, answers: {}, kept: english.shotgun.tabs.details },
  { ...shotgun, path: PROFILE_PATH, answers: {}, kept: english.shotgun.tabs.details },
  {
    ...shotgun,
    path: EDITION_PATH,
    answers: { [EDITION_PATH]: { edition: null } },
    kept: english.shotgun['no-edition'],
  },
  { ...teamJoin, path: ACCOUNT_PATH, answers: SIGNED_OUT, kept: english.team['join-sign-in'] },
  { ...teamJoin, path: REGISTRATION_PATH, answers: {}, kept: english.shotgun.tabs.details },
  { ...teamJoin, path: PROFILE_PATH, answers: {}, kept: english.shotgun.tabs.details },
  { ...teamJoin, path: TEAM_PATH, answers: {}, kept: 'Les Lacustres' },
  {
    ...admin,
    path: ACCOUNT_PATH,
    answers: SIGNED_OUT,
    kept: english.account['google-not-configured'],
  },
  { ...waiver, path: WAIVER_PATH, answers: {}, kept: 'Le règlement' },
];

function hasFailed(query: Query): boolean {
  return query.state.status === 'error' && query.state.data !== undefined;
}

function refuseConnection(): Response {
  throw new TypeError('Failed to fetch');
}

async function openThenLose(
  page: React.ReactNode,
  path: string,
  answers: object,
  fail: () => Response = refuseConnection,
) {
  const everyAnswer: Readonly<Record<string, unknown>> = { ...ANSWERS, ...answers };
  const connection = { isLost: false };
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://test');
    if (connection.isLost && pathname === path) return Promise.resolve(fail());
    return Promise.resolve(Response.json(everyAnswer[pathname] ?? {}));
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{page}</QueryClientProvider>);
  return async () => {
    await waitFor(() => expect(client.isFetching()).toBe(0));
    connection.isLost = true;
    await act(async () => {
      await client.refetchQueries({ type: 'active' });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(client.getQueryCache().findAll({ predicate: hasFailed })).toHaveLength(1);
  };
}

// @FollowsBlueprint test-component-render
describe('a page whose refresh fails over what it has already read', () => {
  beforeEach(async () => {
    await i18next.changeLanguage('en');
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each(CASES)(
    'keeps $name as it was when $path fails',
    async ({ page, path, answers, kept }) => {
      const loseTheRefresh = await openThenLose(page, path, answers);
      expect((await screen.findAllByText(kept)).length).toBeGreaterThan(0);
      await waitFor(() => expect(document.querySelector('[aria-busy="true"]')).toBeNull());
      const before = document.body.textContent;
      await loseTheRefresh();
      expect(document.body.textContent).toBe(before);
    },
  );

  it('keeps the team on screen, and does not say it unknown, once the server no longer finds it', async () => {
    const loseTheTeam = await openThenLose(teamJoin.page, TEAM_PATH, {}, () =>
      Response.json({ error: 'team-not-found' }, { status: 404 }),
    );
    expect(await screen.findByText('Les Lacustres')).toBeDefined();
    await loseTheTeam();
    expect(screen.getByText('Les Lacustres')).toBeDefined();
    expect(screen.queryByText(english.team['join-not-found'])).toBeNull();
  });

  it('keeps what a runner has typed in the shotgun form', async () => {
    const loseTheRefresh = await openThenLose(<ShotgunPage />, REGISTRATION_PATH, {});
    await userEvent.click(await screen.findByRole('tab', { name: /My details/ }));
    const label = english.profile['emergency-name'];
    await userEvent.type(await screen.findByLabelText(label), 'Dominique');
    await loseTheRefresh();
    expect(screen.getByLabelText<HTMLInputElement>(label).value).toBe('Dominique');
  });
});
