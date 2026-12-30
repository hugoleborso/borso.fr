// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import english from '../../i18n/en.json';
import { i18next } from '../../i18n/i18n';

vi.mock('./CourseMap', () => ({ CourseMap: () => null }));

const SLUG = 'lepin-2027';
const FAR_FUTURE = '2099-05-15T04:00:00.000Z';
const EDITION = '/api/editions/current';
const NAMED_EDITION = `/api/editions/${SLUG}`;
const SETTINGS = `/api/editions/${SLUG}/registration`;
const ACCOUNT = '/api/auth/me';
const CONFIGURATION = '/api/auth/config';
const REGISTRATION = '/api/me/registration';
const PROFILE = '/api/me/profile';
const WAIVER = '/api/waiver/current';
const STANDINGS = `/api/standings/${SLUG}`;
const ROSTER = `/api/editions/${SLUG}/runners`;
const RUNNER = `${ROSTER}/alice`;
const EDITION_LIST = '/api/editions';
const TEAM = '/api/teams/3L-7K2Q';

const generic = english.registration.error.generic;
const retry = english.common.action.retry;

const edition = {
  slug: SLUG,
  displayName: 'Last Loop',
  startsAt: FAR_FUTURE,
  endsAt: FAR_FUTURE,
  status: 'setup',
  gpx: {
    distanceMeters: 5_800,
    elevationGainMeters: 250,
    trackJson: { points: [] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
};
const accountOf = (isOrganiser: boolean) => ({
  account: { id: 'a1', email: 'dora@example.test', displayName: 'Dora', isOrganiser },
});
const SIGNED_OUT = { [ACCOUNT]: { account: null } };
const ORGANISER = { [ACCOUNT]: accountOf(true) };

const ANSWERS: Readonly<Record<string, unknown>> = {
  [EDITION]: { edition },
  [NAMED_EDITION]: { edition },
  [EDITION_LIST]: { editions: [] },
  [SETTINGS]: {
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
  [STANDINGS]: {
    standings: { ranked: [], relayRanked: [], fastestLap: [], raceEnded: false },
    mostRecentCorrectionAt: null,
  },
  [ROSTER]: { runners: [] },
  [RUNNER]: { runner: { slug: 'alice', displayName: 'Alice', bib: 1, photoUrl: null } },
  [`${RUNNER}/punches`]: { punches: [] },
  [ACCOUNT]: accountOf(false),
  [CONFIGURATION]: { googleClientId: null, testSignIn: false },
  [REGISTRATION]: { registration: null },
  [PROFILE]: { profile: null },
  [WAIVER]: { waiver: { version: '1', sha256: 'a'.repeat(64), text: 'Le règlement' } },
  [TEAM]: {
    team: {
      name: 'Les Lacustres',
      code: '3L-7K2Q',
      members: [],
      completeness: { size: 4, memberCount: 1, signedCount: 0 },
    },
  },
};

interface Server {
  readonly client: QueryClient;
  readonly refuse: (path: string, status: number) => void;
  readonly hold: (path: string) => void;
  readonly mend: () => void;
}

function openAt(address: string, answers: object, refused: Readonly<Record<string, number>>) {
  const everyAnswer: Readonly<Record<string, unknown>> = { ...ANSWERS, ...answers };
  const statusByPath = new Map(Object.entries(refused));
  const held = new Set<string>();
  const releases: (() => void)[] = [];
  const mended = new Promise<void>((resolve) => {
    releases.push(resolve);
  });
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://test');
    if (held.has(pathname)) await mended;
    const status = statusByPath.get(pathname);
    if (status === 0) throw new TypeError('Failed to fetch');
    if (status !== undefined) return Response.json({ error: 'internal' }, { status });
    return Response.json(everyAnswer[pathname] ?? {});
  });
  globalThis.history.pushState(null, '', address);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  );
  const server: Server = {
    client,
    refuse: (path, status) => {
      statusByPath.set(path, status);
    },
    hold: (path) => {
      held.add(path);
    },
    mend: () => {
      statusByPath.clear();
      for (const release of releases) release();
    },
  };
  return server;
}

async function untilRead(client: QueryClient): Promise<void> {
  await waitFor(() => expect(client.isFetching()).toBe(0));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

const FAILED_FIRST_READS = [
  { page: '/compte', path: ACCOUNT, answers: SIGNED_OUT },
  { page: '/compte', path: CONFIGURATION, answers: SIGNED_OUT },
  { page: '/compte', path: EDITION, answers: {} },
  { page: '/compte', path: REGISTRATION, answers: {} },
  { page: '/compte', path: PROFILE, answers: {} },
  { page: '/admin', path: ACCOUNT, answers: SIGNED_OUT },
  { page: '/admin', path: CONFIGURATION, answers: SIGNED_OUT },
  { page: '/admin', path: EDITION, answers: ORGANISER },
  { page: '/shotgun', path: ACCOUNT, answers: SIGNED_OUT },
  { page: '/shotgun', path: EDITION, answers: {} },
  { page: '/shotgun', path: EDITION, answers: SIGNED_OUT },
  { page: '/shotgun', path: SETTINGS, answers: {} },
  { page: '/shotgun', path: REGISTRATION, answers: {} },
  { page: '/shotgun', path: PROFILE, answers: {} },
  { page: '/shotgun', path: WAIVER, answers: SIGNED_OUT },
  { page: '/', path: EDITION, answers: {} },
  { page: '/', path: SETTINGS, answers: {} },
  { page: '/archives', path: EDITION_LIST, answers: {} },
  { page: `/archives/${SLUG}`, path: NAMED_EDITION, answers: {} },
  { page: '/r/alice', path: EDITION, answers: {} },
  { page: '/r/alice', path: RUNNER, answers: {} },
  { page: `/r/${SLUG}/alice`, path: STANDINGS, answers: {} },
  { page: '/paiement', path: ACCOUNT, answers: {} },
  { page: '/confirmation', path: EDITION, answers: {} },
  { page: '/recu', path: REGISTRATION, answers: {} },
  { page: '/equipe', path: REGISTRATION, answers: {} },
  { page: '/e/7K2Q', path: TEAM, answers: {} },
  { page: '/e/7K2Q', path: ACCOUNT, answers: SIGNED_OUT },
];

interface QuietCase {
  readonly why: string;
  readonly page: string;
  readonly answers?: object;
  readonly refused: Readonly<Record<string, number>>;
  readonly alerts: number;
}

const SAID_OR_SECONDARY: readonly QuietCase[] = [
  { why: 'the runner is unknown', page: '/r/alice', refused: { [RUNNER]: 404 }, alerts: 0 },
  {
    why: 'the race is unknown',
    page: `/archives/${SLUG}`,
    refused: { [NAMED_EDITION]: 404 },
    alerts: 0,
  },
  { why: 'the team is unknown', page: '/e/7K2Q', refused: { [TEAM]: 404 }, alerts: 1 },
  { why: 'the race reads without the account', page: '/', refused: { [ACCOUNT]: 500 }, alerts: 0 },
  {
    why: 'the runner reads without the account',
    page: '/r/alice',
    refused: { [ACCOUNT]: 500 },
    alerts: 0,
  },
  {
    why: 'the address names the edition',
    page: `/r/${SLUG}/alice`,
    refused: { [EDITION]: 500 },
    alerts: 0,
  },
  {
    why: 'the archives read without the bar above them',
    page: '/archives',
    refused: { [ACCOUNT]: 500, [EDITION]: 500 },
    alerts: 0,
  },
  {
    why: 'the privacy policy reads nothing',
    page: '/confidentialite',
    refused: { [ACCOUNT]: 500, [EDITION]: 500 },
    alerts: 0,
  },
  {
    why: 'the visitor has to sign in first',
    page: '/paiement',
    answers: SIGNED_OUT,
    refused: { [EDITION]: 500 },
    alerts: 0,
  },
];

// @FollowsBlueprint test-component-render
describe('a page whose first reading fails', () => {
  beforeEach(async () => {
    await i18next.changeLanguage('en');
    localStorage.clear();
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.open = false;
    };
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    globalThis.history.pushState(null, '', '/');
  });

  it.each(FAILED_FIRST_READS)(
    'says it once on $page when $path fails, and reads again on a press',
    async ({ page, path, answers }) => {
      const server = openAt(page, answers, { [path]: 500 });

      expect((await screen.findByRole('alert')).textContent).toBe(generic);
      await untilRead(server.client);
      expect(screen.getAllByRole('alert')).toHaveLength(1);

      server.mend();
      await userEvent.click(screen.getByRole('button', { name: retry }));

      await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
      expect(screen.queryByRole('button', { name: retry })).toBeNull();
    },
  );

  it('draws the page once the second reading succeeds', async () => {
    const server = openAt('/compte', SIGNED_OUT, { [ACCOUNT]: 500 });
    await screen.findByRole('alert');
    server.mend();
    await userEvent.click(screen.getByRole('button', { name: retry }));
    expect(await screen.findByLabelText(english.account.password.email)).toBeDefined();
  });

  it('names a lost connection', async () => {
    openAt('/compte', {}, { [ACCOUNT]: 0 });
    expect((await screen.findByRole('alert')).textContent).toBe(
      english['self-punch']['no-connection'],
    );
  });

  it('keeps the sentence and holds the button while it reads again', async () => {
    const server = openAt('/compte', SIGNED_OUT, { [ACCOUNT]: 500 });
    await screen.findByRole('alert');
    server.hold(ACCOUNT);
    await userEvent.click(screen.getByRole('button', { name: retry }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.getByRole('alert').textContent).toBe(generic);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: retry }).disabled).toBe(true);
    server.mend();
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('offers the button again when the second reading fails too', async () => {
    const server = openAt('/compte', {}, { [ACCOUNT]: 500 });
    await userEvent.click(await screen.findByRole('button', { name: retry }));
    await untilRead(server.client);
    expect(screen.getByRole('alert').textContent).toBe(generic);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: retry }).disabled).toBe(false);
  });

  it.each(SAID_OR_SECONDARY)(
    'says nothing of its own on $page because $why',
    async ({ page, refused, alerts, answers = {} }) => {
      const server = openAt(page, answers, refused);
      await untilRead(server.client);
      expect(screen.queryByRole('button', { name: retry })).toBeNull();
      expect(screen.queryAllByRole('alert')).toHaveLength(alerts);
    },
  );

  it.each([
    { page: '/compte', path: ACCOUNT },
    { page: '/shotgun', path: REGISTRATION },
    { page: '/admin', path: ACCOUNT },
  ])('says nothing on $page when a later reading of $path fails', async ({ page, path }) => {
    const server = openAt(page, ORGANISER, {});
    await untilRead(server.client);
    const before = document.body.textContent;
    server.refuse(path, 500);
    await act(async () => {
      await server.client.refetchQueries({ type: 'active' });
    });
    await untilRead(server.client);
    expect(
      server.client.getQueryCache().findAll({ predicate: ({ state }) => state.status === 'error' }),
    ).toHaveLength(1);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.body.textContent).toBe(before);
  });

  it('offers to read the rules again in their own viewer', async () => {
    const server = openAt('/reglement', {}, { [WAIVER]: 500 });
    expect((await screen.findByRole('alert')).textContent).toBe(english.waiver.unavailable);
    server.mend();
    await userEvent.click(screen.getByRole('button', { name: retry }));
    expect(await screen.findByText('Le règlement')).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
