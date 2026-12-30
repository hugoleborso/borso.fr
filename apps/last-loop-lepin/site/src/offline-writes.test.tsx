// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import french from './i18n/fr.json';
import { i18next } from './i18n/i18n';
import { listPresent } from './lib/optional.utils';
import { queryClient } from './lib/query-client.setup';
import type {
  EditionSettingsDto,
  RaceEditionDto,
  RankedRunnerDto,
  RegistrationDto,
} from './lib/race.types';

vi.mock('./components/organisms/CourseMap', () => ({ CourseMap: () => null }));
vi.mock('./lib/text-room.adapter', () => ({
  measureTextWidth: () => Infinity,
  watchTextRoom: () => vi.fn(),
}));
vi.mock('./observability/sentry', () => ({ recordAnalyticsEvent: () => undefined }));

const { App } = await import('./App');

const HOUR_MS = 3_600_000;
const SLUG = 'lepin-2027';
const NOT_FOLLOWED = `Alice · ${french.follow.failed}`;
const NO_CONNECTION = french['self-punch']['no-connection'];
const ALICE_NO_CONNECTION = `Alice · ${NO_CONNECTION}`;
const ALICE_INTERRUPTED = `Alice · ${french['self-punch'].interrupted}`;
const GENERIC_FAILURE = french.registration.error.generic;
const START_RACE = french.admin.setup['start-action'];
const fromNow = (hours: number) => new Date(Date.now() + hours * HOUR_MS).toISOString();

const LIVE_EDITION: RaceEditionDto = {
  slug: SLUG,
  displayName: 'Last Loop Lépin 2027',
  startsAt: fromNow(-1.5),
  endsAt: fromNow(14),
  sunriseAt: fromNow(-1),
  sunsetAt: fromNow(12),
  intervalMinutes: 60,
  status: 'live',
  gpx: {
    distanceMeters: 5_800,
    elevationGainMeters: 250,
    trackJson: { points: [] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
};
const SETUP_EDITION: RaceEditionDto = { ...LIVE_EDITION, status: 'setup' };
const ENDED_EDITION: RaceEditionDto = { ...LIVE_EDITION, endsAt: fromNow(-0.1) };

const SETTINGS: EditionSettingsDto = {
  editionSlug: SLUG,
  shotgunOpensAt: null,
  soloSeats: 20,
  relaySeats: 4,
  relayTeamSize: 4,
  priceCents: 4_000,
  relayPriceCents: 10_000,
  requiresLicenceOrPps: true,
  stations: [],
  organiserEmails: [],
  payeeIban: null,
  weroHandle: null,
  whatsappUrl: null,
};

const RACING_RUNNER: RankedRunnerDto = {
  runner: {
    editionSlug: SLUG,
    slug: 'alice',
    displayName: 'Alice',
    photoKey: null,
    photoUrl: null,
    bib: 1,
  },
  rank: 1,
  status: { kind: 'in-race', lastLoop: 1 },
  lastLoopDurationMs: 3_000_000,
  lastFinishedAt: fromNow(-0.6),
};
const RUNNER_OUT: RankedRunnerDto = {
  ...RACING_RUNNER,
  status: { kind: 'dnf', outAtLoop: 1, reason: 'late' },
};

const PUNCH = {
  id: 'p1',
  editionSlug: SLUG,
  runnerSlug: 'alice',
  loopIndex: 1,
  finishedAt: fromNow(-0.6),
  voidedAt: null,
};

const UNSIGNED_REGISTRATION: RegistrationDto = {
  requestId: 'r1',
  editionSlug: SLUG,
  kind: 'solo',
  role: 'solo',
  status: 'holding',
  rank: 1,
  waitlistPosition: null,
  deadline: fromNow(48),
  requestedAt: fromNow(-1),
  paymentStatus: 'unpaid',
  paymentMethod: 'transfer',
  paymentReference: '3L-7K2Q',
  transferDeclaredAt: null,
  paidAt: null,
  paymentInstructions: {
    amountCents: 4_000,
    iban: 'FR7630006000011234567890189',
    reference: '3L-7K2Q',
    weroHandle: null,
    deadline: fromNow(48),
  },
  amountDueCents: 4_000,
  bibLabel: null,
  runnerSlug: null,
  whatsappUrl: null,
  team: null,
  waiver: { currentVersion: '2027-01', acceptedVersion: null, acceptedAt: null },
};

const WAITING_REGISTRATION: RegistrationDto = {
  ...UNSIGNED_REGISTRATION,
  status: 'waitlisted',
  waitlistPosition: 1,
  paymentInstructions: null,
};

interface World {
  readonly edition: RaceEditionDto | null;
  readonly isOrganiser: boolean;
  readonly ranked: readonly RankedRunnerDto[];
  readonly registration?: RegistrationDto;
  readonly settings?: EditionSettingsDto;
  readonly unread?: readonly string[];
}

const DRAWN_AFTER_MS = 50;

const RACE_DAY: World = { edition: LIVE_EDITION, isOrganiser: true, ranked: [RACING_RUNNER] };
const FINISHED_RACE: World = { ...RACE_DAY, edition: { ...LIVE_EDITION, status: 'finished' } };

function answerFor(pathname: string, world: World): unknown {
  const answers: Readonly<Record<string, unknown>> = {
    '/api/editions/current': { edition: world.edition },
    '/api/editions': { editions: listPresent(world.edition) },
    [`/api/standings/${SLUG}`]: {
      standings: { ranked: world.ranked, relayRanked: [], raceEnded: false, fastestLap: [] },
      mostRecentCorrectionAt: null,
    },
    '/api/auth/me': {
      account: {
        id: 'a1',
        email: 'lou@example.test',
        displayName: 'Lou',
        isOrganiser: world.isOrganiser,
      },
    },
    '/api/admin/registrations': { registrations: [] },
    [`/api/editions/${SLUG}/registration`]: { registration: world.settings ?? SETTINGS },
    '/api/me/registration': { registration: world.registration ?? null },
    '/api/me/profile': { profile: null },
    [`/api/editions/${SLUG}/runners`]: { runners: world.ranked.map((entry) => entry.runner) },
    [`/api/editions/${SLUG}/runners/alice/punches`]: { punches: [PUNCH] },
    [`/api/admin/editions/${SLUG}/settings`]:
      world.settings === undefined ? undefined : { settings: world.settings },
    [`/api/standings/${SLUG}/events`]: { loopFinishes: [], runnersOut: [] },
    [`/api/editions/${SLUG}/runners/alice`]: { runner: RACING_RUNNER.runner },
    [`/api/editions/${SLUG}`]: { edition: world.edition },
    [`/api/standings/${SLUG}/podium`]: {
      podium: [],
      loopCount: 5,
      starterCount: 4,
      standingCount: 1,
    },
    [`/api/editions/${SLUG}/passages`]: { passages: [] },
    [`/api/follows/${SLUG}`]: { runnerSlugs: [] },
  };
  return answers[pathname];
}

type LoseNetwork = () => Promise<void>;

function openWithoutNetworkForWrites(pathname: string, world: World): LoseNetwork {
  const refusals: (() => void)[] = [];
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    if ((init?.method ?? 'GET') !== 'GET') {
      return new Promise<Response>((_resolve, reject) => {
        refusals.push(() => {
          reject(new TypeError('Failed to fetch'));
        });
      });
    }
    const url = new URL(input instanceof Request ? input.url : input, 'http://localhost');
    if (world.unread?.includes(url.pathname) === true) {
      return Response.json({ error: 'unavailable' }, { status: 503 });
    }
    const body = answerFor(url.pathname, world);
    return Response.json(body ?? { error: 'not-found' }, {
      status: body === undefined ? 404 : 200,
    });
  });
  vi.stubGlobal('confirm', () => true);
  window.history.pushState(null, '', pathname);
  render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  );
  return async () => {
    await waitFor(() => {
      expect(refusals).toHaveLength(1);
    });
    await act(async () => {
      refusals.pop()?.();
      await Promise.resolve();
    });
  };
}

function refusePushPermission(
  requestPermission: () => Promise<NotificationPermission> = async () => Promise.resolve('default'),
): void {
  vi.stubGlobal('PushManager', vi.fn());
  vi.stubGlobal('Notification', {
    permission: 'default',
    requestPermission,
  });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { register: async () => Promise.resolve({}), addEventListener: () => undefined },
  });
}

const untilDrawn = async () =>
  act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, DRAWN_AFTER_MS);
    });
  });

const listRefusedReads = () =>
  queryClient.getQueryCache().findAll({ predicate: ({ state }) => state.status === 'error' });

function openThenLoseReads(pathname: string, world: World): (path: string) => Promise<void> {
  const unread: string[] = [];
  openWithoutNetworkForWrites(pathname, { ...world, unread });
  return async (path) => {
    unread.push(path);
    await act(async () => {
      await queryClient.refetchQueries();
    });
    expect(listRefusedReads().length).toBeGreaterThan(0);
    await untilDrawn();
  };
}

const openTab = async (name: string) => userEvent.click(await screen.findByRole('tab', { name }));

const tap = async (name: string | RegExp) =>
  userEvent.click(await screen.findByRole('button', { name }));

async function readAlert(): Promise<string | null> {
  return (await screen.findByRole('alert')).textContent;
}

// @FollowsBlueprint test-component-render
describe('a write the network refuses', () => {
  beforeAll(async () => {
    const { queries, ...defaults } = queryClient.getDefaultOptions();
    queryClient.setDefaultOptions({ ...defaults, queries: { ...queries, retryDelay: 0 } });
    await i18next.changeLanguage('fr');
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.open = false;
    };
  });

  beforeEach(() => {
    localStorage.clear();
    queryClient.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'serviceWorker');
    window.history.pushState(null, '', '/');
  });

  it.each([
    ['a runner', '/compte', false, french.account['sign-out']],
    ['an organiser', '/admin', true, french.admin.lock.submit],
  ])(
    'tells %s that signing out failed, until the next try',
    async (_who, pathname, isOrganiser, signOut) => {
      const loseNetwork = openWithoutNetworkForWrites(pathname, { ...RACE_DAY, isOrganiser });
      await tap(signOut);
      await loseNetwork();
      expect(await readAlert()).toBe(GENERIC_FAILURE);
      await tap(signOut);
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it('says that the race did not start, on the form that stays, until the next try', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', {
      ...RACE_DAY,
      edition: SETUP_EDITION,
    });
    await tap(french.admin.tab.setup);
    await tap(START_RACE);
    expect(screen.getByRole('button', { name: french.admin.setup.starting })).toHaveProperty(
      'disabled',
      true,
    );
    await loseNetwork();
    expect(await screen.findByRole('button', { name: START_RACE })).toBeDefined();
    expect(await readAlert()).toBe(NO_CONNECTION);
    await tap(START_RACE);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says that the race did not start on the tab opened since, until another is opened', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', {
      ...RACE_DAY,
      edition: SETUP_EDITION,
    });
    await tap(french.admin.tab.setup);
    await tap(START_RACE);
    await tap(french.admin.tab.punch);
    await loseNetwork();
    expect(await readAlert()).toBe(NO_CONNECTION);
    await tap(french.admin.tab.setup);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says that the race did not start beside the form of a new edition opened since', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', {
      ...RACE_DAY,
      edition: SETUP_EDITION,
    });
    await tap(french.admin.tab.setup);
    await tap(START_RACE);
    await userEvent.click(await screen.findByText(french.admin.setup['new-edition-title']));
    await loseNetwork();
    expect(await readAlert()).toBe(NO_CONNECTION);
  });

  it('says once that the race did not finish, and forgets it when the card of the race tries again', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', {
      ...RACE_DAY,
      ranked: [RUNNER_OUT],
    });
    await tap(french.admin.tab.setup);
    const finishButtons = () =>
      screen.findAllByRole('button', { name: french.admin.finish.action });
    const [onThePrompt] = await finishButtons();
    await userEvent.click(onThePrompt!);
    await loseNetwork();
    expect(await screen.findAllByRole('alert')).toHaveLength(1);
    const [, onTheCard] = await finishButtons();
    await userEvent.click(onTheCard!);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says that the edition was not deleted, on the form that stays', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', {
      ...RACE_DAY,
      edition: SETUP_EDITION,
    });
    await tap(french.admin.tab.setup);
    await tap(french.admin.setup.delete);
    await loseNetwork();
    expect(await screen.findByRole('button', { name: START_RACE })).toHaveProperty(
      'disabled',
      false,
    );
    expect(await readAlert()).toBe(NO_CONNECTION);
  });

  it('says that the race did not finish, on the prompt that comes back, until the next try', async () => {
    const finishRace = french.admin.finish.action;
    const loseNetwork = openWithoutNetworkForWrites('/admin', {
      ...RACE_DAY,
      ranked: [RUNNER_OUT],
    });
    await tap(finishRace);
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: finishRace })).toBeNull();
    });
    await loseNetwork();
    expect(await screen.findByRole('button', { name: finishRace })).toBeDefined();
    expect(await readAlert()).toBe(NO_CONNECTION);
    await tap(finishRace);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([french.admin.corrections['void-action'], french.admin.corrections['correct-action']])(
    'says that « %s » failed on the corrections, until the next try',
    async (action) => {
      const loseNetwork = openWithoutNetworkForWrites('/admin', RACE_DAY);
      await tap(french.admin.tab.corrections);
      await tap(/^Alice/);
      await tap(action);
      await loseNetwork();
      expect(await readAlert()).toBe(ALICE_NO_CONNECTION);
      await tap(action);
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it.each([
    ['a punch', french.admin.tab.punch, [/Alice/]],
    [
      'the cancelling of a punch',
      french.admin.tab.corrections,
      [/^Alice/, french.admin.corrections['void-action']],
    ],
    [
      'a withdrawal',
      french.admin.tab['did-not-finish'],
      [/^En course/, french.admin['did-not-finish']['withdraw-action']],
    ],
  ] as const)('says that %s failed on the tab opened since', async (_action, tab, taps) => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', RACE_DAY);
    await tap(tab);
    for (const name of taps) await tap(name);
    await tap(french.admin.tab.setup);
    await loseNetwork();
    expect(await readAlert()).toBe(ALICE_NO_CONNECTION);
  });

  it.each([
    ['« Pointage » once the end time has passed', french.admin.tab.punch, ENDED_EDITION],
    ['« Coureurs »', french.admin.tab.runners, LIVE_EDITION],
    ['« Corrections »', french.admin.tab.corrections, LIVE_EDITION],
    ['« Inscriptions » not read yet', french.admin.tab.config, LIVE_EDITION],
    ['« Inscrits »', french.admin.tab.registrations, LIVE_EDITION],
  ] as const)('says that a withdrawal failed on %s', async (_tab, openedSince, edition) => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', { ...RACE_DAY, edition });
    await tap(french.admin.tab['did-not-finish']);
    await tap(/^En course/);
    await tap(french.admin['did-not-finish']['withdraw-action']);
    await tap(openedSince);
    await loseNetwork();
    expect(await screen.findByText(ALICE_NO_CONNECTION)).toBeDefined();
  });

  it.each([french.admin.tab.setup, french.admin.tab.runners])(
    'says on « %s » that the first edition was not created',
    async (openedSince) => {
      const loseNetwork = openWithoutNetworkForWrites('/admin', {
        edition: null,
        isOrganiser: true,
        ranked: [],
      });
      await tap(french.admin.tab.setup);
      const track = Object.assign(new File(['<gpx/>'], 'lepin.gpx'), {
        text: async () => Promise.resolve('<gpx/>'),
      });
      await userEvent.upload(await screen.findByLabelText(french.admin.setup.gpx), track);
      const create = screen.getByRole('button', { name: french.admin.setup['create-action'] });
      fireEvent.submit(create.closest('form')!);
      await tap(openedSince);
      await loseNetwork();
      expect(await readAlert()).toBe(NO_CONNECTION);
    },
  );

  async function openNewPassword(): Promise<void> {
    await tap(french.admin.tab.registrations);
    await userEvent.click(await screen.findByText(french.admin.registrations['segment-password']));
  }

  async function sendNewPassword(): Promise<void> {
    const words = french.admin['password-reset'];
    await userEvent.type(await screen.findByLabelText(words.email), 'alice@example.test');
    await userEvent.type(screen.getByLabelText(words['temporary-password']), 'boucle-de-juin-2027');
    await tap(words.submit);
  }

  it('says on the tab opened since that a new password was not set', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', RACE_DAY);
    await openNewPassword();
    await sendNewPassword();
    await tap(french.admin.tab.punch);
    await loseNetwork();
    expect(await readAlert()).toBe(french.admin['password-reset'].failed);
  });

  it('says without an edition that a new password was not set, until the next try', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', {
      edition: null,
      isOrganiser: true,
      ranked: [],
    });
    await tap(french.admin.tab.registrations);
    await sendNewPassword();
    await loseNetwork();
    expect(await readAlert()).toBe(french.admin['password-reset'].failed);
    await tap(french.admin['password-reset'].submit);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says the latest failure alone when a new password, then the sign-out, fail', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', RACE_DAY);
    await openNewPassword();
    await sendNewPassword();
    await loseNetwork();
    expect(await readAlert()).toBe(french.admin['password-reset'].failed);
    await tap(french.admin.lock.submit);
    await loseNetwork();
    expect(await readAlert()).toBe(GENERIC_FAILURE);
  });

  const STANDINGS = `/api/standings/${SLUG}`;
  const EVENTS = `${STANDINGS}/events`;
  const REGISTRATIONS = '/api/admin/registrations';
  const STATIONS = `/api/editions/${SLUG}/registration`;
  const PODIUM = `${STANDINGS}/podium`;
  const ROSTER = `/api/editions/${SLUG}/runners`;
  const PASSAGES = `/api/editions/${SLUG}/passages`;
  const ALICE = `${ROSTER}/alice`;
  const ALICE_PUNCHES = `${ALICE}/punches`;
  const CURRENT_EDITION = '/api/editions/current';
  const loading = french.common.loading;
  const tabs = french.admin.tab;

  it.each([
    [tabs.punch, STANDINGS, loading, french.admin.punch.nobody],
    [tabs['did-not-finish'], STANDINGS, loading, 'En course · 0'],
    [tabs.runners, ROSTER, 'Coureurs · —', french.admin.runners.empty],
    [tabs.runners, ROSTER, loading, french.admin.runners.empty],
    [tabs.corrections, ROSTER, loading, french.admin.corrections.empty],
    [tabs.corrections, EVENTS, '—', '0 boucle'],
    [tabs.registrations, REGISTRATIONS, loading, french.admin.registrations.empty],
    [tabs.config, `/api/admin/editions/${SLUG}/settings`, loading, french.admin.config.save],
    [tabs.punch, CURRENT_EDITION, loading, french.admin['no-active-edition']],
    [tabs.setup, CURRENT_EDITION, loading, french.admin.setup['create-action']],
  ])('does not announce as none, on « %s », what is not read', async (tab, path, said, unsaid) => {
    openWithoutNetworkForWrites('/admin', { ...RACE_DAY, unread: [path] });
    await tap(tab);
    await untilDrawn();
    expect(await screen.findByText(said)).toBeDefined();
    expect(screen.queryByText(unsaid)).toBeNull();
  });

  it('does not say in the corrections that a runner has no punch while they are not read', async () => {
    openWithoutNetworkForWrites('/admin', { ...RACE_DAY, unread: [ALICE_PUNCHES] });
    await tap(tabs.corrections);
    await tap(/^Alice/);
    expect(await screen.findByText(loading)).toBeDefined();
    expect(screen.queryByText(french.admin.corrections['no-punch'])).toBeNull();
  });

  it.each([
    [tabs.runners, RACE_DAY, 'Coureurs · 1'],
    [tabs.runners, { ...RACE_DAY, ranked: [] }, french.admin.runners.empty],
    [tabs.corrections, { ...RACE_DAY, ranked: [] }, french.admin.corrections.empty],
  ])('keeps on « %s » what was read when a later read fails', async (tab, world, read) => {
    const loseRead = openThenLoseReads('/admin', world);
    await tap(tab);
    expect(await screen.findByText(read)).toBeDefined();
    await loseRead(ROSTER);
    expect(screen.getByText(read)).toBeDefined();
    expect(screen.queryByText('Coureurs · —')).toBeNull();
  });

  it('does not announce on the race page that nobody runs while the race is not read', async () => {
    openWithoutNetworkForWrites('/', { ...RACE_DAY, unread: [STANDINGS] });
    expect(
      (await screen.findByText(french.live.ticker['in-race'])).parentElement?.textContent,
    ).toBe(`${french.live.ticker['in-race']}—`);
    expect(await screen.findAllByText(loading)).toHaveLength(2);
    expect(screen.queryByText(french.live['list-empty'])).toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: french['course-card'].runner }));
    expect(screen.getAllByText(loading)).toHaveLength(3);
    expect(screen.queryByText(french['course-card']['no-runner'])).toBeNull();
  });

  it.each([EVENTS, PASSAGES, STATIONS])(
    'waits for %s before it draws the live feed',
    async (path) => {
      openWithoutNetworkForWrites('/', { ...RACE_DAY, unread: [path] });
      await userEvent.click(await screen.findByRole('tab', { name: 'Fil' }));
      await waitFor(
        () => {
          expect(listRefusedReads()).toHaveLength(1);
        },
        { timeout: 3000 },
      );
      await untilDrawn();
      expect(
        within(screen.getByRole('tabpanel', { name: 'Fil' })).getByText(loading),
      ).toBeDefined();
    },
  );

  it('does not announce that no race is archived while the editions are not read', async () => {
    openWithoutNetworkForWrites('/archives', { ...RACE_DAY, unread: ['/api/editions'] });
    await untilDrawn();
    expect(await screen.findByText(loading)).toBeDefined();
    expect(screen.queryByText(french.archives.empty)).toBeNull();
    expect(screen.queryByText(/^0 édition/)).toBeNull();
  });

  it('does not count the loops and runners of an archive while its podium is not read', async () => {
    const edition: RaceEditionDto = { ...LIVE_EDITION, status: 'finished' };
    openWithoutNetworkForWrites('/archives', { ...RACE_DAY, edition, unread: [PODIUM] });
    const standing = await screen.findByText(french.archives.standing);
    expect(standing.parentElement?.textContent).toBe(`—${french.archives.standing}`);
    expect(screen.queryByText(/partant/)).toBeNull();
  });

  it('does not count the punches of a runner while they are not read', async () => {
    openWithoutNetworkForWrites('/r/alice', { ...RACE_DAY, unread: [ALICE_PUNCHES] });
    expect(await screen.findByRole('heading', { name: 'Alice' })).toBeDefined();
    expect(await screen.findAllByText(loading)).toHaveLength(2);
    expect(screen.queryByText(/validée/)).toBeNull();
    expect(screen.queryByText(french['runner-profile']['no-loop'])).toBeNull();
  });

  it('does not announce a runner as missing when their page is not read', async () => {
    openWithoutNetworkForWrites('/r/alice', { ...RACE_DAY, unread: [ALICE] });
    expect(await screen.findByText(loading)).toBeDefined();
    await waitFor(
      () => {
        expect(listRefusedReads()).toHaveLength(1);
      },
      { timeout: 3000 },
    );
    await untilDrawn();
    expect(screen.queryByText(french['runner-profile']['not-found'])).toBeNull();
  });

  it('keeps the page of a runner when a later read fails', async () => {
    const loseRead = openThenLoseReads('/r/alice', RACE_DAY);
    expect(await screen.findByRole('heading', { name: 'Alice' })).toBeDefined();
    await loseRead(ALICE);
    expect(screen.getByRole('heading', { name: 'Alice' })).toBeDefined();
    expect(screen.queryByText(french['runner-profile']['not-found'])).toBeNull();
  });

  it.each([
    ['/r/alice', ALICE_PUNCHES, RACE_DAY, /1 validée/],
    ['/r/alice', `/api/editions/${SLUG}`, RACE_DAY, french['runner-profile']['splits-label']],
    ['/', STANDINGS, RACE_DAY, 'Alice'],
    ['/archives', PODIUM, FINISHED_RACE, /4 partant/],
    [`/archives/${SLUG}`, STANDINGS, FINISHED_RACE, 'Alice'],
    [`/archives/${SLUG}`, EVENTS, FINISHED_RACE, 'Alice'],
    [`/archives/${SLUG}`, `/api/editions/${SLUG}`, FINISHED_RACE, 'Alice'],
    ['/', CURRENT_EDITION, RACE_DAY, 'Alice'],
  ])('keeps on %s what was read of %s when a later read fails', async (page, path, world, read) => {
    const loseRead = openThenLoseReads(page, world);
    const before = (await screen.findAllByText(read)).length;
    await untilDrawn();
    await loseRead(path);
    expect(screen.queryAllByText(read).length).toBeGreaterThanOrEqual(before);
    expect(screen.queryByText(loading)).toBeNull();
    expect(screen.queryByText(french.archives['standings-unavailable'])).toBeNull();
    expect(screen.queryByText(french.registration.error.generic)).toBeNull();
  });

  it('keeps the registrations when a later read fails', async () => {
    const loseRead = openThenLoseReads('/admin', { ...RACE_DAY, ranked: [] });
    await tap(tabs.registrations);
    expect(await screen.findByText(french.admin.registrations.empty)).toBeDefined();
    await loseRead(REGISTRATIONS);
    expect(screen.getByText(french.admin.registrations.empty)).toBeDefined();
  });

  it('says that the loops of a runner are not read while the edition is not', async () => {
    openWithoutNetworkForWrites('/r/alice', { ...RACE_DAY, unread: [`/api/editions/${SLUG}`] });
    expect(await screen.findByRole('heading', { name: 'Alice' })).toBeDefined();
    await untilDrawn();
    expect(screen.getByText(loading)).toBeDefined();
  });

  it('counts nobody at a station whose passages are not read', async () => {
    const station = { id: 'col', name: 'Col du Banchet', distanceMeters: 2_000 };
    openWithoutNetworkForWrites('/admin', {
      ...RACE_DAY,
      settings: { ...SETTINGS, stations: [station] },
      unread: [PASSAGES],
    });
    await tap(tabs.punch);
    await userEvent.selectOptions(await screen.findByRole('combobox'), station.id);
    expect(await screen.findByText('—/1')).toBeDefined();
    expect(screen.getByText('À pointer · —')).toBeDefined();
    expect(screen.queryByText('0/1')).toBeNull();
  });

  it.each([PASSAGES, STATIONS])(
    'does not place a runner on the loop before %s is read',
    async (path) => {
      openWithoutNetworkForWrites('/r/alice', { ...RACE_DAY, unread: [path] });
      expect(await screen.findByRole('heading', { name: 'Alice' })).toBeDefined();
      await untilDrawn();
      expect(screen.getByText(loading)).toBeDefined();
      expect(screen.queryByRole('list', { name: /^Points de passage/ })).toBeNull();
    },
  );

  it('does not say which loop a finished race reached while its standings are not read', async () => {
    openWithoutNetworkForWrites('/', { ...FINISHED_RACE, unread: [STANDINGS] });
    expect((await screen.findByText(french.live.ticker.loop)).parentElement?.textContent).toBe(
      `${french.live.ticker.loop}—`,
    );
  });

  it.each(['/', `/archives/${SLUG}`])(
    'says that %s is loading until its race is read',
    async (page) => {
      openWithoutNetworkForWrites(page, { ...FINISHED_RACE, unread: [CURRENT_EDITION, STANDINGS] });
      expect(await screen.findByText(loading)).toBeDefined();
      expect(
        await screen.findByText(french.registration.error.generic, {}, { timeout: 3000 }),
      ).toBeDefined();
      expect(screen.queryByText(loading)).toBeNull();
    },
  );

  it('draws an archived race whose passages are not read without its feed nor the runner on the loop', async () => {
    openWithoutNetworkForWrites(`/archives/${SLUG}`, { ...FINISHED_RACE, unread: [PASSAGES] });
    expect(await screen.findAllByText('Alice')).not.toHaveLength(0);
    await untilDrawn();
    expect(screen.getAllByText(loading)).toHaveLength(1);
    await userEvent.click(screen.getByRole('tab', { name: 'Fil' }));
    expect(screen.getAllByText(loading).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Boucle 1/)).toBeNull();
  });

  it('says that a runner the server does not know is missing', async () => {
    openWithoutNetworkForWrites('/r/nobody', RACE_DAY);
    expect(
      await screen.findByText(french['runner-profile']['not-found'], {}, { timeout: 3000 }),
    ).toBeDefined();
  });

  it('says that a runner was not added', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', RACE_DAY);
    await tap(french.admin.tab.runners);
    await userEvent.click(await screen.findByText(french.admin.runners.add));
    await userEvent.type(await screen.findByLabelText(french.admin.runners.name), 'Bruno');
    await userEvent.type(screen.getByLabelText(french.admin.runners.bib), '7');
    const [, submit] = screen.getAllByText(french.admin.runners.add);
    await userEvent.click(submit!);
    await loseNetwork();
    expect(await readAlert()).toBe(NO_CONNECTION);
  });

  it('says that the settings were not saved, until the next try', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', { ...RACE_DAY, settings: SETTINGS });
    await tap(french.admin.tab.config);
    await tap(french.admin.config.save);
    await loseNetwork();
    expect(await readAlert()).toBe(NO_CONNECTION);
    await tap(french.admin.config.save);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('forgets that the settings were not saved once a field changes', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', { ...RACE_DAY, settings: SETTINGS });
    await tap(tabs.config);
    await tap(french.admin.config.save);
    await loseNetwork();
    expect(await readAlert()).toBe(NO_CONNECTION);
    await tap(/Augmenter.*olo/);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('forgets the refusal of a save sent from the form left since, and no other refusal', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', { ...RACE_DAY, settings: SETTINGS });
    await tap(tabs.config);
    await tap(french.admin.config.save);
    await tap(tabs.runners);
    await tap(tabs.config);
    await loseNetwork();
    expect(await readAlert()).toBe(NO_CONNECTION);
    await tap(/Augmenter.*olo/);
    expect(screen.queryByRole('alert')).toBeNull();
    await tap(french.admin.lock.submit);
    await loseNetwork();
    await tap(/Augmenter.*olo/);
    expect(await readAlert()).toBe(GENERIC_FAILURE);
  });

  it('does not offer to delete again an edition whose deletion has no answer yet', async () => {
    openWithoutNetworkForWrites('/admin', {
      ...RACE_DAY,
      edition: SETUP_EDITION,
      unread: ['/api/editions'],
    });
    await tap(tabs.setup);
    await tap(french.admin.setup.delete);
    expect(await screen.findByRole('button', { name: french.admin.setup.deleting })).toBeDefined();
    await tap(tabs.runners);
    await tap(tabs.setup);
    expect(await screen.findByRole('button', { name: french.admin.setup.delete })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it.each([
    ['nothing', [], 1],
    ['the passages', [PASSAGES], 0],
    ['the places', [STATIONS], 0],
  ])(
    'waits for every read before the line of places, but not for the kilometres, with %s unread',
    async (_what, unread, lines) => {
      openWithoutNetworkForWrites('/', { ...RACE_DAY, unread });
      await userEvent.click(await screen.findByRole('tab', { name: french['course-card'].runner }));
      expect(await screen.findAllByRole('button', { name: 'Suivre Alice' })).toHaveLength(2);
      await untilDrawn();
      expect(screen.queryAllByRole('list', { name: /^Points de passage/ })).toHaveLength(lines);
      expect(document.body.textContent).toMatch(/1er · 3,\d KM.*Alice3,\d km/s);
    },
  );

  it('says the latest failure alone when an action of a tab, then the sign-out, fail', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', RACE_DAY);
    await tap(french.admin.tab['did-not-finish']);
    await tap(/^En course/);
    await tap(french.admin['did-not-finish']['withdraw-action']);
    await loseNetwork();
    expect(await readAlert()).toBe(ALICE_NO_CONNECTION);
    await tap(french.admin.lock.submit);
    await loseNetwork();
    expect(await readAlert()).toBe(GENERIC_FAILURE);
  });

  it('says inside the follow sheet that a runner is not followed, until the next try', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/', { ...RACE_DAY, isOrganiser: false });
    await userEvent.click(await screen.findByRole('tab', { name: 'Coureurs' }));
    await tap(french.follow.sheet.open);
    const sheet = within(await screen.findByRole('dialog'));
    const star = () => sheet.getByRole('button', { name: 'Suivre Alice' });
    await userEvent.click(star());
    await loseNetwork();
    expect((await sheet.findByRole('alert')).textContent).toBe(NOT_FOLLOWED);
    await userEvent.click(star());
    expect(sheet.queryByRole('alert')).toBeNull();
  });

  it('opens the follow sheet without the failure of a follow pressed in the list', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/', { ...RACE_DAY, isOrganiser: false });
    await userEvent.click(await screen.findByRole('tab', { name: 'Coureurs' }));
    await tap('Suivre Alice');
    await loseNetwork();
    expect(await readAlert()).toBe(NOT_FOLLOWED);
    await tap(french.follow.sheet.open);
    await screen.findByRole('dialog');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says in the follow sheet that a follow still leaving when it opened failed', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/', { ...RACE_DAY, isOrganiser: false });
    await userEvent.click(await screen.findByRole('tab', { name: 'Coureurs' }));
    await tap('Suivre Alice');
    await tap(french.follow.sheet.open);
    await loseNetwork();
    const sheet = within(await screen.findByRole('dialog'));
    expect((await sheet.findByRole('alert')).textContent).toBe(NOT_FOLLOWED);
  });

  it.each([
    {
      page: 'the live page',
      open: '/',
      world: { ...RACE_DAY, isOrganiser: false },
      reach: async () => openTab('Coureurs'),
      bell: { role: 'button', name: french.push.bell['off-registration'] },
      action: 'Suivre Alice',
      refusal: NOT_FOLLOWED,
    },
    {
      page: 'the follow sheet',
      open: '/',
      world: { ...RACE_DAY, isOrganiser: false },
      reach: async () => {
        await openTab('Coureurs');
        await tap(french.follow.sheet.open);
      },
      bell: { role: 'switch', name: french.follow.sheet['alert-label'] },
      action: 'Suivre Alice',
      refusal: NOT_FOLLOWED,
    },
    {
      page: 'the payment page of a waiting runner',
      open: '/paiement',
      world: { ...RACE_DAY, isOrganiser: false, registration: WAITING_REGISTRATION },
      reach: async () => undefined,
      bell: { role: 'button', name: french.push.bell['off-registration'] },
      action: french.payment.withdraw,
      refusal: NO_CONNECTION,
    },
  ] as const)(
    'shows the latest failure alone between the alerts and the other action of $page',
    async ({ open, world, reach, bell, action, refusal }) => {
      refusePushPermission();
      const loseNetwork = openWithoutNetworkForWrites(open, world);
      await reach();
      const dialog = screen.queryByRole('dialog');
      const surface = within(dialog ?? document.body);
      const listAlerts = () => surface.queryAllByRole('alert').map((alert) => alert.textContent);
      const pressBell = async () => userEvent.click(await surface.findByRole(bell.role, bell));
      const act = async () => {
        const [button] = await surface.findAllByRole('button', { name: action });
        await userEvent.click(button ?? document.body);
      };
      await pressBell();
      await waitFor(() => {
        expect(listAlerts()).toEqual([french.push.failed]);
      });
      await act();
      expect(listAlerts()).toEqual([]);
      await loseNetwork();
      await waitFor(() => {
        expect(listAlerts()).toEqual([refusal]);
      });
      await pressBell();
      await waitFor(() => {
        expect(listAlerts()).toEqual([french.push.failed]);
      });
    },
  );

  it('says the latest failure alone on the live page once the follow sheet is closed', async () => {
    refusePushPermission();
    const loseNetwork = openWithoutNetworkForWrites('/', { ...RACE_DAY, isOrganiser: false });
    const listAlerts = () => screen.queryAllByRole('alert').map((alert) => alert.textContent);
    await openTab('Coureurs');
    await tap(french.push.bell['off-registration']);
    await waitFor(() => {
      expect(listAlerts()).toEqual([french.push.failed]);
    });
    await tap(french.follow.sheet.open);
    const sheet = within(await screen.findByRole('dialog'));
    await userEvent.click(sheet.getByRole('button', { name: 'Suivre Alice' }));
    await loseNetwork();
    expect((await sheet.findByRole('alert')).textContent).toBe(NOT_FOLLOWED);
    await userEvent.click(sheet.getByRole('switch'));
    await waitFor(() => {
      expect(sheet.getByRole('alert').textContent).toBe(french.push.failed);
    });
    expect(listAlerts()).toEqual([french.push.failed]);
    await userEvent.click(sheet.getByRole('button', { name: french.common.action.close }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(listAlerts()).toEqual([french.push.failed]);
  });

  it('says once on the live page that the alerts failed when the sheet closed before the answer', async () => {
    const answers: ((permission: NotificationPermission) => void)[] = [];
    refusePushPermission(
      async () =>
        new Promise((resolve) => {
          answers.push(resolve);
        }),
    );
    openWithoutNetworkForWrites('/', { ...RACE_DAY, isOrganiser: false });
    await openTab('Coureurs');
    await tap(french.follow.sheet.open);
    const sheet = within(await screen.findByRole('dialog'));
    await userEvent.click(sheet.getByRole('switch'));
    await waitFor(() => {
      expect(answers).toHaveLength(1);
    });
    await userEvent.click(sheet.getByRole('button', { name: french.common.action.close }));
    expect(screen.queryByRole('alert')).toBeNull();
    answers.pop()?.('default');
    expect(await readAlert()).toBe(french.push.failed);
    await tap('Suivre Alice');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('drops the refusal of a follow once a runner punches, and not when the question opens', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/', RACE_DAY);
    const listAlerts = () => screen.queryAllByRole('alert').map((alert) => alert.textContent);
    const openPunch = async () => tap(french.live.focus.punch);
    const closePunch = async () => tap(french['self-punch'].dismiss);
    const [star] = await screen.findAllByRole('button', { name: 'Suivre Alice' });
    await userEvent.click(star ?? document.body);
    await loseNetwork();
    expect(await readAlert()).toBe(NOT_FOLLOWED);
    await openPunch();
    await closePunch();
    expect(listAlerts()).toEqual([NOT_FOLLOWED]);
    await openPunch();
    await tap(french['self-punch']['confirm-action']);
    expect(listAlerts()).toEqual([]);
    await loseNetwork();
    expect(listAlerts()).toEqual([]);
    await closePunch();
    expect(listAlerts()).toEqual([ALICE_INTERRUPTED]);
  });

  it('says once on the live page that a punch failed when its dialog closed before the answer', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/', RACE_DAY);
    await tap(french.live.focus.punch);
    await tap(french['self-punch']['confirm-action']);
    await tap(french['self-punch'].dismiss);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    await loseNetwork();
    expect(await readAlert()).toBe(ALICE_INTERRUPTED);
    await tap(french.live.focus.punch);
    expect(screen.queryByRole('alert')).toBeNull();
    await tap(french['self-punch']['confirm-action']);
    await tap(french['self-punch'].dismiss);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('blames the server in the punch dialog, and never the runner, when a punch fails on it', async () => {
    openWithoutNetworkForWrites('/', RACE_DAY);
    const answerRead = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) =>
      init?.method === 'POST'
        ? Response.json({ error: 'internal' }, { status: 500 })
        : answerRead(input, init),
    );
    await tap(french.live.focus.punch);
    await tap(french['self-punch']['confirm-action']);
    const dialog = within(await screen.findByRole('dialog'));
    expect(await dialog.findByText(french['self-punch'].interrupted)).toBeDefined();
  });

  it('shows one failure at a time to an organiser, the latest', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', {
      ...RACE_DAY,
      ranked: [RUNNER_OUT],
    });
    await tap(french.admin.finish.action);
    await loseNetwork();
    expect(await readAlert()).toBe(NO_CONNECTION);
    await tap(french.admin.lock.submit);
    await loseNetwork();
    expect(await readAlert()).toBe(GENERIC_FAILURE);
    await tap(french.admin.finish.action);
    await loseNetwork();
    expect(await readAlert()).toBe(NO_CONNECTION);
  });

  it('replaces the failure of a punch with the one of the sign-out that follows', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/admin', RACE_DAY);
    await tap(french.admin.tab.punch);
    await tap(/^Pointer .*Alice$/);
    await loseNetwork();
    expect(await readAlert()).toBe(ALICE_NO_CONNECTION);
    await tap(french.admin.lock.submit);
    await loseNetwork();
    expect(await readAlert()).toBe(GENERIC_FAILURE);
  });

  it('says beside « Signer » that the waiver was not signed, until the next try', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/paiement', {
      edition: SETUP_EDITION,
      isOrganiser: false,
      ranked: [],
      registration: UNSIGNED_REGISTRATION,
    });
    const openTab = async (name: RegExp) =>
      userEvent.click(await screen.findByRole('tab', { name }));
    await openTab(new RegExp(french.payment['waiver-tab']));
    await userEvent.click(screen.getByRole('checkbox'));
    await tap(french.payment.sign);
    await loseNetwork();
    const panel = () => within(screen.getByRole('tabpanel'));
    expect((await panel().findByRole('alert')).textContent).toBe(NO_CONNECTION);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    await openTab(new RegExp(french.payment.transfer));
    expect(await readAlert()).toBe(NO_CONNECTION);
    await openTab(new RegExp(french.payment['waiver-tab']));
    await tap(french.payment.sign);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says beside « Retirer mon inscription » that the withdrawal failed, not beside « Signer »', async () => {
    const loseNetwork = openWithoutNetworkForWrites('/paiement', {
      edition: SETUP_EDITION,
      isOrganiser: false,
      ranked: [],
      registration: UNSIGNED_REGISTRATION,
    });
    await userEvent.click(
      await screen.findByRole('tab', { name: new RegExp(french.payment['waiver-tab']) }),
    );
    await tap(french.payment.withdraw);
    await loseNetwork();
    expect(await readAlert()).toBe(NO_CONNECTION);
    expect(within(screen.getByRole('tabpanel')).queryByRole('alert')).toBeNull();
  });
});
