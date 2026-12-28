// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import english from './i18n/en.json';
import french from './i18n/fr.json';
import { i18next } from './i18n/i18n';
import type {
  AdminRegistrationRowDto,
  EditionSettingsDto,
  PublicRegistrationSettingsDto,
  RaceEditionDto,
  RankedRunnerDto,
  RegistrationDto,
  StationPassageDto,
  TeamDto,
} from './lib/race.types';
import type { LoopFinish } from './components/organisms/runner-focus.core';
import { UNCLAIMED_REQUESTS_STORAGE_KEY } from './lib/unclaimed-request.utils';

vi.mock('./components/organisms/CourseMap', () => ({
  CourseMap: ({ onPickRunner }: { readonly onPickRunner?: (runnerSlug: string) => void }) => (
    <button type="button" onClick={() => onPickRunner?.('bruno')}>
      marker of Bruno
    </button>
  ),
}));
vi.mock('./lib/text-room.adapter', () => ({
  measureTextWidth: () => Infinity,
  watchTextRoom: () => vi.fn(),
}));
vi.mock('./observability/sentry', () => ({ recordAnalyticsEvent: () => undefined }));

const { App } = await import('./App');

const COMPONENT_MODULES = import.meta.glob(['./**/*.tsx', '!./**/*.test.tsx']);
const HOUR_MS = 3_600_000;
const LONGEST_TEXT = 80;
const SLUG = 'lepin-2027';
const fromNow = (hours: number) => new Date(Date.now() + hours * HOUR_MS).toISOString();

const EDITION: RaceEditionDto = {
  slug: SLUG,
  displayName: 'Last Loop Lépin 2027',
  startsAt: fromNow(2_000),
  endsAt: fromNow(2_016),
  sunriseAt: fromNow(2_002),
  sunsetAt: fromNow(2_014),
  intervalMinutes: 60,
  status: 'setup',
  gpx: {
    distanceMeters: 5_800,
    elevationGainMeters: 250,
    trackJson: { points: [] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
};
const LIVE_EDITION: RaceEditionDto = {
  ...EDITION,
  status: 'live',
  startsAt: fromNow(-1.5),
  endsAt: fromNow(14),
};

const SETTINGS: PublicRegistrationSettingsDto = {
  editionSlug: SLUG,
  shotgunOpensAt: fromNow(-1),
  soloSeats: 22,
  relaySeats: 4,
  soloSeatsLeft: 5,
  relaySeatsLeft: 1,
  relayTeamSize: 4,
  priceCents: 4_000,
  relayPriceCents: 10_000,
  requiresLicenceOrPps: false,
  stations: [{ id: 'col', name: 'Col du Banchet', distanceMeters: 2_100 }],
};
const ADMIN_SETTINGS: EditionSettingsDto = {
  ...SETTINGS,
  organiserEmails: ['orga@example.test', 'autre@example.test'],
  payeeIban: null,
  weroHandle: null,
  whatsappUrl: null,
};

const FULL_TEAM: TeamDto = {
  name: 'Boucle Bang',
  code: '3L-7K2Q',
  members: ['Capucine', 'Damien', 'Inès', 'Léa'].map((displayName, index) => ({
    slotIndex: index + 1,
    displayName,
    isCaptain: index === 0,
    hasSignedWaiver: true,
  })),
  completeness: { memberCount: 4, signedCount: 4, size: 4 },
};
const OPEN_TEAM: TeamDto = {
  ...FULL_TEAM,
  members: FULL_TEAM.members.slice(0, 2),
  completeness: { memberCount: 2, signedCount: 2, size: 4 },
};

const CONFIRMED: RegistrationDto = {
  requestId: 'r1',
  editionSlug: SLUG,
  kind: 'solo',
  role: 'solo',
  status: 'confirmed',
  rank: 1,
  waitlistPosition: null,
  deadline: null,
  requestedAt: fromNow(-1),
  paymentStatus: 'paid',
  paymentMethod: 'transfer',
  paymentReference: '3L-7K2Q',
  transferDeclaredAt: null,
  paidAt: fromNow(-1),
  paymentInstructions: null,
  amountDueCents: 4_000,
  bibLabel: '#1',
  runnerSlug: 'alice',
  whatsappUrl: null,
  team: null,
  waiver: { currentVersion: '2027-01', acceptedVersion: '2027-01', acceptedAt: fromNow(-1) },
};
const HOLDING_UNSIGNED: RegistrationDto = {
  ...CONFIRMED,
  status: 'holding',
  paymentStatus: 'unpaid',
  paidAt: null,
  bibLabel: null,
  runnerSlug: null,
  deadline: fromNow(48),
  paymentInstructions: {
    amountCents: 4_000,
    iban: 'FR7630006000011234567890189',
    reference: '3L-7K2Q',
    weroHandle: null,
    deadline: fromNow(48),
  },
  waiver: { currentVersion: '2027-01', acceptedVersion: null, acceptedAt: null },
};

function buildRanked(slug: string, bib: number): RankedRunnerDto {
  return {
    runner: { editionSlug: SLUG, slug, displayName: slug, photoKey: null, photoUrl: null, bib },
    rank: bib,
    status: { kind: 'in-race', lastLoop: 1 },
    lastLoopDurationMs: 3_000_000,
    lastFinishedAt: fromNow(-0.6),
  };
}
const RANKED = [buildRanked('alice', 1), buildRanked('bruno', 2)];
const LONG_NAME = 'Maximilienne de Montgolfier-Rochechouart';
const LONGER_NAME = 'Maximilienne-Alexandrine de Montgolfier-Rochechouart';
const nameAlice = (displayName: string) =>
  RANKED.map((entry) =>
    entry.runner.slug === 'alice' ? { ...entry, runner: { ...entry.runner, displayName } } : entry,
  );
const LONG_STATION = 'Chapelle Saint-Alban de Montbel au-dessus du lac, table des ravitaillements';
const LONG_NAMED = RANKED.map((entry) =>
  entry.runner.slug === 'bruno'
    ? { ...entry, runner: { ...entry.runner, displayName: LONG_NAME } }
    : entry,
);
const FINISHER: RankedRunnerDto = {
  ...buildRanked('alice', 1),
  status: { kind: 'finisher', lastLoop: 5 },
};
const WAITLISTED: RegistrationDto = {
  ...HOLDING_UNSIGNED,
  status: 'waitlisted',
  waitlistPosition: 1,
  deadline: null,
  paymentInstructions: null,
};
const LATE_RUNNER: RankedRunnerDto = {
  ...buildRanked('chloe', 3),
  status: { kind: 'dnf', outAtLoop: 1, reason: 'late' },
};

const ROW: AdminRegistrationRowDto = {
  requestId: 'r1',
  kind: 'solo',
  status: 'holding',
  rank: 1,
  requestedAt: fromNow(-1),
  deadline: fromNow(48),
  displayName: 'Alice',
  email: 'alice@example.test',
  usesPassword: false,
  teamName: null,
  teamCompleteness: null,
  paymentReference: '3L-7K2Q',
  paymentStatus: 'unpaid',
  transferDeclaredAt: null,
  paidAt: null,
  refundedAt: null,
  hasSignedWaiver: true,
  bibLabel: null,
};

const FILLED_PROFILE = {
  birthDate: '1990-04-12',
  emergencyContactName: 'Dominique Roux',
  emergencyContactPhone: '+33 6 12 34 56 78',
  phone: null,
  licenceOrPpsNumber: null,
};
const UNCLAIMED_CLICKS = ['c1', 'c2'].map((requestId, index) => ({
  requestId,
  editionSlug: SLUG,
  kind: 'solo',
  status: 'holding',
  rank: index + 3,
  waitlistPosition: null,
  claimDeadline: fromNow(0.1),
  claimToken: `token-${requestId}`,
}));
const EMPTY_PROFILE = {
  birthDate: null,
  emergencyContactName: null,
  emergencyContactPhone: null,
  phone: null,
  licenceOrPpsNumber: null,
};

interface World {
  readonly edition?: RaceEditionDto;
  readonly account?: 'runner' | 'organiser' | null;
  readonly accountName?: string;
  readonly registration?: RegistrationDto | null;
  readonly profile?: typeof EMPTY_PROFILE | typeof FILLED_PROFILE;
  readonly team?: TeamDto;
  readonly settings?: PublicRegistrationSettingsDto;
  readonly ranked?: readonly RankedRunnerDto[];
  readonly relayRanked?: readonly RankedRunnerDto[];
  readonly unclaimed?: readonly object[];
  readonly punches?: readonly object[];
  readonly runners?: readonly object[];
  readonly passages?: readonly StationPassageDto[];
  readonly loopFinishes?: readonly LoopFinish[];
}

function answerFor(pathname: string, world: World): unknown {
  const edition = world.edition ?? EDITION;
  const account = world.account ?? null;
  const editions = Array.from({ length: 6 }, (_, index) => ({
    ...EDITION,
    slug: `lepin-${2_020 + index}`,
    displayName: `Last Loop Lépin ${2_020 + index}`,
    status: 'finished',
    startsAt: `${2_020 + index}-05-12T04:00:00.000Z`,
    endsAt: `${2_020 + index}-05-12T20:00:00.000Z`,
  }));
  const standings = {
    standings: {
      ranked: world.ranked ?? RANKED,
      relayRanked: world.relayRanked ?? [],
      raceEnded: false,
      fastestLap: [],
    },
    mostRecentCorrectionAt: null,
  };
  const punches = [1, 2, 3].map((loopIndex) => ({
    id: `p${loopIndex}`,
    editionSlug: SLUG,
    runnerSlug: 'alice',
    loopIndex,
    finishedAt: fromNow(loopIndex - 5),
    correctedAt: null,
    voidedAt: null,
    source: 'admin',
  }));
  const answers: readonly (readonly [RegExp, unknown])[] = [
    [/^\/api\/editions\/current$/, { edition }],
    [/^\/api\/editions$/, { editions }],
    [/^\/api\/editions\/[^/]+\/registration$/, { registration: world.settings ?? SETTINGS }],
    [/^\/api\/editions\/[^/]+\/passages$/, { passages: world.passages ?? [] }],
    [
      /^\/api\/editions\/[^/]+\/runners$/,
      { runners: world.runners ?? RANKED.map((entry) => entry.runner) },
    ],
    [/^\/api\/editions\/[^/]+\/runners\/[^/]+\/punches$/, { punches: world.punches ?? punches }],
    [/^\/api\/editions\/[^/]+\/runners\/[^/]+$/, { runner: (world.ranked ?? RANKED)[0]?.runner }],
    [/^\/api\/editions\/lepin-2025$/, { edition: editions[5] }],
    [/^\/api\/editions\/[^/]+$/, { edition }],
    [/^\/api\/standings\/[^/]+$/, standings],
    [
      /^\/api\/standings\/[^/]+\/events$/,
      { loopFinishes: world.loopFinishes ?? [], runnersOut: [] },
    ],
    [/^\/api\/auth\/config$/, { googleClientId: 'google', testSignIn: false }],
    [
      /^\/api\/auth\/me$/,
      {
        account:
          account === null
            ? null
            : {
                id: 'a1',
                email: 'orga@example.test',
                displayName: world.accountName ?? 'Alice',
                isOrganiser: account === 'organiser',
              },
      },
    ],
    [/^\/api\/me\/registration$/, { registration: world.registration ?? null }],
    [/^\/api\/me\/profile$/, { profile: world.profile ?? EMPTY_PROFILE }],
    [
      /^\/api\/waiver\/current$/,
      { waiver: { version: '2027-01', sha256: 'abcdef0123456789', text: 'Article 1' } },
    ],
    [/^\/api\/teams\/[^/]+$/, { team: world.team ?? OPEN_TEAM }],
    [/^\/api\/shotgun-requests$/, { registration: world.registration ?? null }],
    [/^\/api\/teams\/[^/]+\/members$/, { team: world.team ?? OPEN_TEAM }],
    [/^\/api\/me\/waiver$/, { waiver: null }],
    [/^\/api\/shotgun-requests\/lookup$/, { unclaimedRequests: world.unclaimed ?? [] }],
    [/^\/api\/admin\/editions$/, { edition }],
    [/^\/api\/admin\/registrations$/, { registrations: [ROW] }],
    [/^\/api\/admin\/editions\/[^/]+\/settings$/, { settings: ADMIN_SETTINGS }],
    [/^\/api\/admin\/media\/presign$/, { uploadUrl: 'http://localhost/upload', objectKey: 'k' }],
    [/^\/upload$/, {}],
    [/^\/api\/admin\/punches$/, { punch: punches[0] }],
    [/^\/api\/admin\/runners$/, { runner: RANKED[0]?.runner }],
    [/^\/api\/follows\/[^/]+$/, { runnerSlugs: [] }],
  ];
  return answers.find(([pattern]) => pattern.test(pathname))?.[1];
}

interface SentRequest {
  readonly line: string;
  readonly body: string;
}

function open(pathname: string, world: World = {}): readonly SentRequest[] {
  const sent: SentRequest[] = [];
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input, 'http://localhost');
    const method = init?.method ?? 'GET';
    if (method !== 'GET') {
      const sentBody = typeof init?.body === 'string' ? init.body : '';
      sent.push({ line: `${method} ${url.pathname}`, body: sentBody });
    }
    const body = answerFor(url.pathname, world);
    return Response.json(body ?? { error: 'not-found' }, {
      status: body === undefined ? 404 : 200,
    });
  });
  window.history.pushState(null, '', pathname);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  );
  return sent;
}

function listScrollers(): readonly string[] {
  return [...document.querySelectorAll('[class*="overflow"]')]
    .filter((element) => /overflow-(y-)?(auto|scroll)/.test(element.className))
    .filter(
      (element) => element.closest('[class*="max-lg:hidden"],[class*="hidden lg:flex"]') === null,
    )
    .map((element) => element.tagName.toLowerCase());
}

function listCutTexts(): readonly (string | null)[] {
  return [...document.querySelectorAll('.truncate,.text-ellipsis,[class*="line-clamp"]')].map(
    (element) => element.textContent,
  );
}

const tap = async (role: string, name: string | RegExp) =>
  userEvent.click(await screen.findByRole(role, { name }));

function listTabs(name: string): readonly (string | null)[] {
  return within(screen.getByRole('tablist', { name }))
    .getAllByRole('tab')
    .map((tab) => tab.textContent);
}

function nameStation(name: string): PublicRegistrationSettingsDto {
  return { ...SETTINGS, stations: SETTINGS.stations.map((station) => ({ ...station, name })) };
}

function openAdminTab(name: string): Promise<void> {
  return tap('button', name);
}

// @FollowsBlueprint test-component-render
describe('screens-fit', () => {
  beforeAll(async () => {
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
  });

  afterEach(async () => {
    cleanup();
    await i18next.changeLanguage('fr');
    vi.unstubAllGlobals();
    window.history.pushState(null, '', '/');
  });

  it('1. gives the logo link of the header the height of a finger', () => {
    open('/', {});
    expect(screen.getByRole('link', { name: 'Accueil' }).className).toContain('min-h-11');
  });

  it('1. holds every page in the height of the screen, with the privacy link in the header', () => {
    open('/r/nobody');
    const main = screen.getByRole('main');
    expect(main.parentElement?.className).toContain('h-svh');
    expect(main.className).toContain('min-h-0');
    expect(screen.queryByRole('contentinfo')).toBeNull();
    const link = within(screen.getByRole('banner')).getByRole('link', { name: 'Confidentialité' });
    expect(link.getAttribute('href')).toBe('/confidentialite');
  });

  it('2. opens the waiver above the form and gives the form back with what was typed', async () => {
    open('/shotgun', { account: 'runner' });
    await userEvent.type(await screen.findByLabelText("Nom du contact d'urgence"), 'Dominique');
    await tap('tab', 'Dossard');
    await tap('link', 'Lire le règlement');
    const viewer = await screen.findByRole('dialog', { name: 'Règlement et décharge' });
    expect(viewer.querySelectorAll('[data-text-viewer]')).toHaveLength(1);
    expect(within(viewer).getAllByRole('button')).toHaveLength(1);
    await userEvent.click(within(viewer).getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await tap('tab', /^Mes infos/);
    expect(screen.getByLabelText<HTMLInputElement>("Nom du contact d'urgence").value).toBe(
      'Dominique',
    );
  });

  it('2. closes a legal text opened from its address to the home page', async () => {
    open('/confidentialite');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Politique de confidentialité' }),
    ).toBeDefined();
    await tap('button', 'Fermer');
    expect(window.location.pathname).toBe('/');
  });

  it('3. lets the picture of an unknown address shrink', () => {
    open('/xyz');
    const picture = screen.getByRole('main').querySelector('img');
    expect(picture?.className).toContain('min-h-0');
    expect(listScrollers()).toEqual([]);
  });

  it('4. splits the home page of a phone between the shotgun and the course', async () => {
    open('/');
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Last Loop Lépin');
    expect(listTabs("Vue de l'édition")).toEqual(['Shotgun', 'Tracé']);
    const course = document.querySelector('#home-panel-course');
    expect(course?.className).toContain('max-lg:hidden');
    await tap('tab', 'Tracé');
    expect(course?.className).not.toContain('max-lg:hidden');
    expect(document.querySelector('#home-panel-shotgun')?.className).toContain('max-lg:hidden');
  });

  it('4. says the place on every screen, and the title of the shotgun only beside no tab', async () => {
    open('/');
    const place = await screen.findByText('Lépin-le-Lac');
    expect(place.className).not.toContain('hidden');
    const title = await screen.findByRole('heading', { name: 'Shotgun' });
    expect(title.className).toContain('max-lg:sr-only');
    cleanup();
    open('/shotgun');
    await screen.findByText(/dossards solo/);
    const pageTitle = screen.getByRole('heading', { level: 1, name: 'Shotgun' });
    expect(pageTitle.className).not.toContain('sr-only');
  });

  it('5. opens the runner tab from a marker and keeps the punch button under every tab', async () => {
    open('/', { edition: LIVE_EDITION, account: 'runner', registration: CONFIRMED });
    await tap('button', 'marker of Bruno');
    expect(screen.getByRole('tab', { name: 'Coureur' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('link', { name: 'Fiche de bruno' })).toBeDefined();
    for (const name of ['Carte', 'Dénivelé', 'Coureur']) {
      const [tab] = within(screen.getByRole('tablist', { name: 'Vue du parcours' })).getAllByRole(
        'tab',
        { name },
      );
      if (tab !== undefined) await userEvent.click(tab);
      expect(screen.getByRole('button', { name: 'Pointer ma boucle' })).toBeDefined();
    }
    expect(listScrollers()).toEqual([]);
    await tap('tab', 'Coureurs');
    expect(listScrollers()).toEqual(['ul']);
    await tap('tab', 'Fil');
    expect(listScrollers()).toEqual(['ol']);
  });

  it('5. writes a name whole and keeps the fact beside it whole', async () => {
    open('/', {
      edition: LIVE_EDITION,
      account: 'runner',
      registration: CONFIRMED,
      ranked: LONG_NAMED,
    });
    await tap('tab', 'Coureurs');
    const names = await screen.findAllByText(LONG_NAME);
    for (const name of names) expect(name.className).toContain('break-words');
    expect(listCutTexts()).toEqual([]);
    await tap('button', french.follow.sheet.open);
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByText(LONG_NAME).className).toContain('break-words');
    expect(within(sheet).getByText('2').className).toContain('w-min min-w-7');
    expect(listCutTexts()).toEqual([]);
    await userEvent.type(within(sheet).getByRole('searchbox'), 'nobody');
    expect(within(sheet).queryByRole('list')).toBeNull();
  });

  it.each<[string, (name: string) => Promise<void>]>([
    [
      'the card of a runner',
      async (name) => {
        open('/', { edition: LIVE_EDITION, ranked: nameAlice(name) });
        await tap('tab', 'Coureur');
      },
    ],
    [
      'the page of a runner',
      async (name) => {
        open('/r/alice', { edition: LIVE_EDITION, ranked: nameAlice(name) });
      },
    ],
    [
      'the sheet that punches',
      async (name) => {
        open('/', {
          edition: LIVE_EDITION,
          account: 'runner',
          registration: CONFIRMED,
          ranked: nameAlice(name),
        });
        await tap('button', 'Pointer ma boucle');
      },
    ],
    [
      'the keypad',
      async (name) => {
        open('/admin', { edition: LIVE_EDITION, account: 'organiser', ranked: nameAlice(name) });
        await tap('button', 'Clavier');
        await tap('button', 'Chiffre 1');
      },
    ],
    [
      'the account',
      async (name) => {
        open('/compte', { account: 'runner', accountName: name });
      },
    ],
    [
      'the confirmation',
      async (name) => {
        open('/confirmation', { account: 'runner', accountName: name, registration: CONFIRMED });
      },
    ],
    [
      'the chosen place',
      async (name) => {
        open('/admin', {
          edition: LIVE_EDITION,
          account: 'organiser',
          settings: nameStation(name),
        });
        await screen.findByRole('option', { name });
        await userEvent.selectOptions(screen.getByRole('combobox'), name);
      },
    ],
    [
      'the position line',
      async (name) => {
        open('/r/alice', { edition: LIVE_EDITION, settings: nameStation(name) });
      },
    ],
  ])('5. writes a name of more than 40 characters smaller on %s', async (_place, show) => {
    const listClasses = async (name: string) => {
      await show(name);
      await screen.findAllByText(name);
      const place = within(screen.queryByRole('dialog') ?? document.body);
      const classes = place.getAllByText(name).map((drawn) => drawn.className);
      cleanup();
      return classes;
    };
    const regular = await listClasses(LONG_NAME);
    const longer = await listClasses(LONGER_NAME);
    expect(regular).toHaveLength(longer.length);
    expect(longer.some((className) => !regular.includes(className))).toBe(true);
  });

  it('5. cuts no name in any component', () => {
    const files = Object.keys(COMPONENT_MODULES);
    const cutting = files.filter((file) =>
      /\b(truncate|line-clamp-\w+|text-ellipsis)\b/.test(
        readFileSync(new URL(file, import.meta.url), 'utf8'),
      ),
    );
    expect(files.length).toBeGreaterThan(50);
    expect(cutting).toEqual([]);
  });

  it('5. marks a finisher with the loop, and says the word to a screen reader', async () => {
    open('/', { edition: { ...LIVE_EDITION, status: 'finished' }, ranked: [FINISHER] });
    await tap('tab', 'Coureurs');
    const [spoken] = await screen.findAllByText('Finisher · B5');
    expect(spoken?.className).toContain('sr-only');
    expect(spoken?.parentElement?.querySelector('svg')).not.toBeNull();
    expect(screen.getAllByText('B5')[0]?.getAttribute('aria-hidden')).toBe('true');
  });

  it('5. writes whole that the relay runner is still to come', async () => {
    const team = { ...buildRanked('boucle-bang', 1), currentRunnerName: null };
    open('/', { edition: LIVE_EDITION, relayRanked: [team] });
    await tap('tab', 'Coureurs');
    await tap('button', 'Relais');
    const [pending] = await screen.findAllByText('Relayeur à venir');
    expect(pending).toBeDefined();
    expect(listCutTexts()).toEqual([]);
  });

  it('5. names the stations around the runner on the position line', async () => {
    const settings = {
      ...SETTINGS,
      stations: ['Col du Banchet', 'Bord du lac', LONG_STATION, 'Pont de la Leysse'].map(
        (name, index) => ({ id: `s${index}`, name, distanceMeters: (index + 1) * 1_000 }),
      ),
    };
    const edition = { ...LIVE_EDITION, startsAt: fromNow(-3.5) };
    const ranked = [
      { ...buildRanked('alice', 1), status: { kind: 'in-race', lastLoop: 3 } as const },
    ];
    open('/r/alice', { edition, settings, ranked });
    const next = await screen.findByText('Col du Banchet');
    expect(next.className).not.toContain('sr-only');
    expect(screen.getByText(LONG_STATION).className).toContain('sr-only');
  });

  it('5. hides the time of a point whose name is hidden, for the eye only', async () => {
    const settings = {
      ...SETTINGS,
      stations: ['Belvédère', 'Ravitaillement', LONG_STATION, 'Passerelle'].map((name, index) => ({
        id: `s${index}`,
        name,
        distanceMeters: (index + 1) * 1_000,
      })),
    };
    const passages = ['s0', 's1'].map((stationId, index) => ({
      editionSlug: SLUG,
      runnerSlug: 'alice',
      loopIndex: 2,
      stationId,
      passedAt: fromNow(-0.4 + index / 10),
      source: 'admin' as const,
    }));
    open('/', { edition: LIVE_EDITION, settings, passages });
    await tap('tab', 'Coureur');
    const line = screen.getByRole('list', { name: 'Points de passage, boucle 2' });
    const readPoint = (name: string) => {
      const label = within(line).getByText(name);
      return { label, time: label.nextElementSibling, point: label.parentElement };
    };
    for (const name of ['Départ', 'Belvédère']) {
      const { label, time, point } = readPoint(name);
      expect(label.className).toContain('sr-only');
      expect(time?.className).toContain('sr-only');
      expect(time?.textContent).toMatch(/^\d\d:\d\d$/);
      expect(point?.className).not.toContain('grow basis-[min-content]');
    }
    for (const name of ['Ravitaillement', LONG_STATION]) {
      const { label, time, point } = readPoint(name);
      expect(label.className).not.toContain('sr-only');
      expect(time?.className).not.toContain('sr-only');
      expect(point?.className).toContain('grow basis-[min-content]');
    }
  });

  it('5. says when the loop ends and the margin, and names the next station only once', async () => {
    open('/', { edition: LIVE_EDITION });
    await tap('tab', 'Coureur');
    const card = screen.getByRole('tabpanel', { name: 'Coureur' });
    expect(await within(card).findAllByText('Col du Banchet')).toHaveLength(1);
    expect(within(card).queryByText('Prochain')).toBeNull();
    const figures = within(card).getAllByRole('term');
    expect(figures.map((figure) => figure.querySelector('.sr-only')?.textContent)).toEqual([
      "Heure prévue à l'arrivée de la boucle 2",
      "Marge à l'arrivée de la boucle 2",
    ]);
    expect(figures.map((figure) => figure.querySelector('[aria-hidden]')?.textContent)).toEqual([
      'Arrivée',
      'Marge',
    ]);
    expect(within(card).getByText('10 min')).toBeDefined();
  });

  it.each<[string, World]>([
    [
      'once the race is over, for a runner a loop behind',
      {
        edition: { ...LIVE_EDITION, status: 'finished' },
        ranked: [
          buildRanked('alice', 1),
          { ...buildRanked('bruno', 2), status: { kind: 'in-race', lastLoop: 2 } },
        ],
      },
    ],
    ['for a runner who is out', { edition: LIVE_EDITION, ranked: [LATE_RUNNER] }],
    [
      'for a runner back from the loop',
      {
        edition: LIVE_EDITION,
        ranked: [{ ...buildRanked('alice', 1), status: { kind: 'in-race', lastLoop: 2 } }],
      },
    ],
  ])('5. draws no figure without a value %s', async (_state, world) => {
    open('/', world);
    await tap('tab', 'Coureur');
    const card = screen.getByRole('tabpanel', { name: 'Coureur' });
    expect(within(card).getByRole('list')).toBeDefined();
    expect(within(card).queryAllByRole('term')).toEqual([]);
    expect(card.textContent).not.toContain('—');
  });

  it('6. draws no figure without a value at the end of a replay, and no tall ticker', async () => {
    open('/archives/lepin-2025', {
      loopFinishes: [{ runnerSlug: 'alice', loopIndex: 1, finishedAt: '2025-05-12T04:50:00.000Z' }],
    });
    await tap('tab', 'Coureur');
    const card = screen.getByRole('tabpanel', { name: 'Coureur' });
    const cursor = screen.getByRole('slider');
    fireEvent.change(cursor, { target: { value: Date.parse('2025-05-12T04:10:00.000Z') } });
    expect(within(card).queryAllByRole('term')).toHaveLength(2);
    fireEvent.change(cursor, { target: { value: cursor.getAttribute('max') } });
    expect(within(card).queryAllByRole('term')).toEqual([]);
    expect(card.textContent).not.toContain('—');
    const [loop] = screen.getAllByText('Boucle');
    expect(loop?.parentElement?.className).toContain('max-lg:flex-row');
  });

  it('6. counts one finisher in the singular', async () => {
    open('/', { edition: { ...LIVE_EDITION, status: 'finished' }, ranked: [FINISHER] });
    expect(await screen.findByText('Finisher')).toBeDefined();
    expect(screen.queryByText('Finishers')).toBeNull();
  });

  it('6. writes the caption of a long name smaller', async () => {
    const out = { ...LATE_RUNNER, status: { kind: 'dnf', outAtLoop: 0, reason: 'late' } } as const;
    const readCaptionClass = async (displayName: string) => {
      open('/archives/lepin-2025', {
        ranked: [{ ...out, runner: { ...out.runner, displayName } }],
      });
      const cursor = await screen.findByRole('slider');
      fireEvent.change(cursor, { target: { value: cursor.getAttribute('max') } });
      const caption = screen.getByText(`${displayName} n'a pas pris le départ`);
      cleanup();
      return caption.className;
    };
    expect(await readCaptionClass(LONG_NAME)).toContain('font-mono leading-tight');
    expect(await readCaptionClass(LONGER_NAME)).toContain('font-display');
  });

  it('5. breaks a name of one long word in the feed, and keeps it off the lines of the follow sheet', async () => {
    const name = 'W'.repeat(120);
    open('/', {
      edition: LIVE_EDITION,
      ranked: nameAlice(name),
      loopFinishes: [
        {
          runnerSlug: 'alice',
          loopIndex: 1,
          finishedAt: fromNow(-0.6),
        },
      ],
    });
    await tap('tab', 'Fil');
    const inFeed = await screen.findByText(name, { selector: 'ol b' });
    expect(inFeed.parentElement?.className).toContain('break-words');
    await tap('tab', 'Coureurs');
    await tap('button', french.follow.sheet.open);
    const row = await screen.findByRole('button', { name: `Voir ${name} sur la carte` });
    expect(row.className).toMatch(/(^|\s)min-h-14\s.*\spy-1\.5(\s|$)/);
  });

  it('5. draws no list where no runner, team or event is found', async () => {
    open('/', {
      edition: LIVE_EDITION,
      account: 'runner',
      registration: CONFIRMED,
      ranked: [],
      relayRanked: RANKED,
    });
    await tap('tab', 'Coureurs');
    await userEvent.type(screen.getByRole('searchbox'), 'nobody');
    const runners = screen.getByRole('tabpanel', { name: 'Coureurs' });
    expect(within(runners).queryByRole('list')).toBeNull();
    expect(within(runners).getByText('Aucun coureur ici.')).toBeDefined();
    expect(listScrollers()).toEqual([]);
    await tap('button', 'Relais');
    expect(within(runners).getByText(french.live.relay.empty)).toBeDefined();
    expect(listScrollers()).toEqual([]);
    await tap('tab', 'Fil');
    await tap('button', french.live.feed.followed);
    const feed = screen.getByRole('tabpanel', { name: 'Fil' });
    expect(within(feed).getByText(french.live.feed.empty)).toBeDefined();
    expect(listScrollers()).toEqual([]);
  });

  it('8. draws no list of loop times before the first loop', async () => {
    open('/r/alice', { edition: LIVE_EDITION, punches: [] });
    expect(await screen.findByText(french['runner-profile']['no-loop'])).toBeDefined();
    expect(listScrollers()).toEqual([]);
  });

  it('23. draws no list in the admin tabs while the edition has no runner', async () => {
    open('/admin', { edition: LIVE_EDITION, account: 'organiser', runners: [] });
    await screen.findByRole('button', { name: 'Verrouiller' });
    await openAdminTab('Coureurs');
    expect(await screen.findByText(french.admin.runners.empty)).toBeDefined();
    expect(listScrollers()).toEqual([]);
    await openAdminTab('Corrections');
    expect(await screen.findByText(french.admin.corrections.empty)).toBeDefined();
    expect(listScrollers()).toEqual([]);
  });

  it('5. says that no runner is there while nobody is ranked', async () => {
    open('/', { edition: LIVE_EDITION, ranked: [] });
    await tap('tab', 'Coureur');
    expect(
      within(screen.getByRole('tabpanel', { name: 'Coureur' })).getByText('Aucun coureur ici.'),
    ).toBeDefined();
  });

  it('6. hides the bottom navigation on an archived race and keeps the replay bar in the page', async () => {
    open('/archives/lepin-2025');
    const replayBar = await screen.findByRole('region', {
      name: french['archived-race']['replay-label'],
    });
    expect(replayBar.className).not.toContain('fixed');
    expect(replayBar.closest('[data-hides-bottom-navigation]')).not.toBeNull();
    expect(listScrollers()).toEqual([]);
  });

  it('6. draws no filter with one choice, and pads the rows that have no star', async () => {
    open('/archives/lepin-2025');
    const replayBar = await screen.findByRole('region', {
      name: french['archived-race']['replay-label'],
    });
    const caption = within(replayBar).getByText(french['archived-race'].caption.start);
    expect(caption.className).toContain('min-h-[30px]');
    expect(screen.queryByRole('group', { name: french.live.feed.filter })).toBeNull();
    const [name] = await screen.findAllByText('alice');
    expect(name?.closest('li')?.className).toContain('pr-3');
    cleanup();
    open('/', { edition: LIVE_EDITION, account: 'runner', registration: CONFIRMED });
    expect(await screen.findByRole('group', { name: french.live.feed.filter })).toBeDefined();
    const [followable] = await screen.findAllByText('alice');
    expect(followable?.closest('li')?.className).not.toContain('pr-3');
  });

  it('7. scrolls the archived editions under a title that stays', async () => {
    open('/archives');
    expect(await screen.findAllByRole('heading', { level: 1 })).toHaveLength(1);
    await screen.findByText('6 éditions');
    expect(listScrollers()).toEqual(['ul']);
    const list = document.querySelector('ul[class*="overflow-y-auto"]');
    expect(list?.children).toHaveLength(6);
    expect(list?.querySelector('h1')).toBeNull();
  });

  it('8. puts the status beside the name and scrolls only the loop times', async () => {
    open('/r/alice', { edition: LIVE_EDITION });
    const badge = await screen.findByText(/^En course · B/);
    expect(badge.parentElement?.querySelector('h1')?.textContent).toBe('alice');
    await screen
      .findByText(french['runner-profile']['splits-label'], { exact: false })
      .catch(() => null);
    expect(listScrollers()).toEqual(['ol']);
  });

  it('9. shows the sign-in panel with no title', async () => {
    open('/compte');
    expect(await screen.findByTestId('password-sign-in-submit')).toBeDefined();
    expect(within(screen.getByRole('main')).queryAllByRole('heading')).toEqual([]);
  });

  it('10. opens the shotgun on what is missing and keeps the typed values across tabs', async () => {
    open('/shotgun', { account: 'runner' });
    const details = await screen.findByRole('tab', { name: /^Mes infos/ });
    expect(details.getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByRole('checkbox', { name: 'Je signe la décharge' })).toBeNull();
    await tap('tab', 'Dossard');
    expect(screen.getByRole('checkbox', { name: 'Je signe la décharge' })).toBeDefined();
    await tap('button', 'Compléter mes infos · 3');
    await userEvent.type(screen.getByLabelText("Nom du contact d'urgence"), 'Dominique');
    await tap('tab', 'Dossard');
    await tap('button', 'Compléter mes infos · 2');
    expect(screen.getByLabelText<HTMLInputElement>("Nom du contact d'urgence").value).toBe(
      'Dominique',
    );
  });

  it('10. opens on the bib once the profile is complete, for one tick and one tap', async () => {
    const sent = open('/shotgun', { account: 'runner', profile: FILLED_PROFILE });
    const bib = await screen.findByRole('tab', { name: 'Dossard' });
    expect(bib.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Mes infos' })).toBeDefined();
    const unsigned = screen.getByRole<HTMLButtonElement>('button', { name: 'Signe la décharge' });
    expect(unsigned.disabled).toBe(true);
    const waiver = screen.getByRole('checkbox', { name: 'Je signe la décharge' });
    const gap = unsigned.previousElementSibling;
    expect(gap?.getAttribute('aria-hidden')).toBe('true');
    expect(gap?.previousElementSibling?.contains(waiver)).toBe(true);
    await userEvent.click(waiver);
    await tap('button', 'Mon dossard');
    await waitFor(() => {
      expect(sent.map((request) => request.line)).toEqual([
        'PUT /api/me/profile',
        'POST /api/shotgun-requests',
        'POST /api/me/waiver',
      ]);
    });
  });

  it('10. puts the fields of the runner two per row', async () => {
    open('/shotgun', { account: 'runner' });
    const field = await screen.findByLabelText("Nom du contact d'urgence");
    const grid = field.closest('.grid');
    expect(grid?.className).toContain('grid-cols-2');
    expect(grid?.contains(screen.getByLabelText("Téléphone du contact d'urgence"))).toBe(true);
  });

  it('11. replaces the shotgun card with the sign-in panel, and back', async () => {
    open('/shotgun');
    await tap('button', 'Se connecter');
    expect(await screen.findByTestId('password-sign-in-submit')).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Shotgun' })).toBeNull();
    await tap('button', 'Retour');
    expect(screen.getByRole('heading', { level: 1, name: 'Shotgun' })).toBeDefined();
  });

  it('11. offers solo or relay signed out, and gives the choice and the team name back', async () => {
    const sent = open('/shotgun');
    await tap('button', /^Relais/);
    await userEvent.type(screen.getByLabelText("Nom de l'équipe"), 'Boucle Bang');
    await tap('button', 'Se connecter');
    await tap('button', 'Retour');
    expect(screen.getByRole('button', { name: /^Relais/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.getByLabelText<HTMLInputElement>("Nom de l'équipe").value).toBe('Boucle Bang');
    await tap('button', 'Mon dossard');
    await waitFor(() => {
      expect(sent.find(({ line }) => line === 'POST /api/shotgun-requests')?.body).toBe(
        JSON.stringify({ editionSlug: SLUG, kind: 'relay', teamName: 'Boucle Bang' }),
      );
    });
  });

  it('12. leaves only the receipts and one button after a click', async () => {
    localStorage.setItem(UNCLAIMED_REQUESTS_STORAGE_KEY, JSON.stringify(UNCLAIMED_CLICKS));
    open('/shotgun', { unclaimed: UNCLAIMED_CLICKS });
    const receipts = await screen.findByTestId('unclaimed-request');
    expect(within(receipts).getAllByRole('listitem')).toHaveLength(2);
    expect(
      within(receipts)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Se connecter']);
    expect(screen.queryByText(/dossards solo/)).toBeNull();
    expect(listScrollers()).toEqual(['ul']);
  });

  it('12. claims every click with the one button of a signed-in runner', async () => {
    localStorage.setItem(UNCLAIMED_REQUESTS_STORAGE_KEY, JSON.stringify(UNCLAIMED_CLICKS));
    const sent = open('/shotgun', { account: 'runner', unclaimed: UNCLAIMED_CLICKS });
    const receipts = await screen.findByTestId('unclaimed-request');
    expect(within(receipts).getAllByRole('button')).toHaveLength(1);
    await tap('button', 'Réclamer mon dossard');
    await waitFor(() => {
      expect(sent.map((request) => request.line)).toContain('POST /api/shotgun-requests/c1/claim');
    });
  });

  it('13. leaves only the status and its button to a registered runner', async () => {
    open('/shotgun', { account: 'runner', registration: CONFIRMED, profile: FILLED_PROFILE });
    expect(await screen.findByRole('link', { name: 'Voir mon inscription' })).toBeDefined();
    expect(screen.queryByText(/dossards solo/)).toBeNull();
  });

  it('14. splits joining a team between the roster and the details', async () => {
    open('/e/7K2Q', { account: 'runner' });
    await tap('tab', 'Équipe');
    expect(listScrollers()).toEqual(['ul']);
    expect(screen.getByRole('button', { name: /^Compléter mes infos/ })).toBeDefined();
    expect(screen.getByRole('checkbox', { name: 'Je signe la décharge' })).toBeDefined();
    await tap('tab', /^Mes infos/);
    expect(screen.getByLabelText("Nom du contact d'urgence")).toBeDefined();
    expect(screen.queryByRole('checkbox', { name: 'Je signe la décharge' })).toBeNull();
    expect(listScrollers()).toEqual([]);
  });

  it('14. opens on the team once the profile is complete, for one tick and one tap', async () => {
    const sent = open('/e/7K2Q', { account: 'runner', profile: FILLED_PROFILE });
    const team = await screen.findByRole('tab', { name: 'Équipe' });
    expect(team.getAttribute('aria-selected')).toBe('true');
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Signe la décharge' }).disabled,
    ).toBe(true);
    await tap('checkbox', 'Je signe la décharge');
    await tap('button', 'Prendre ma place');
    await waitFor(() => {
      expect(sent.map((request) => request.line)).toEqual([
        'PUT /api/me/profile',
        'POST /api/teams/3L-7K2Q/members',
        'POST /api/me/waiver',
      ]);
    });
  });

  it('14. shows the roster and the message of a full team', async () => {
    open('/e/7K2Q', { account: 'runner', profile: FILLED_PROFILE, team: FULL_TEAM });
    expect((await screen.findByTestId('team-full')).textContent).toContain('Équipe complète');
    expect(
      within(screen.getByRole('list', { name: 'Boucle Bang' })).getByText('Léa'),
    ).toBeDefined();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(listScrollers()).toEqual(['ul']);
  });

  it('14. replaces the invitation with the sign-in panel, and back', async () => {
    open('/e/7K2Q');
    await tap('button', 'Se connecter');
    expect(await screen.findByTestId('password-sign-in-submit')).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Connecte-toi pour rejoindre' })).toBeNull();
    await tap('button', 'Retour');
    expect(screen.getByRole('heading', { name: 'Connecte-toi pour rejoindre' })).toBeDefined();
  });

  it('15. splits the account of a registered runner in two tabs', async () => {
    open('/compte', { account: 'runner', registration: CONFIRMED, profile: FILLED_PROFILE });
    expect(await screen.findByTestId('paid-ticket')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Déconnexion' })).toBeNull();
    await tap('tab', 'Compte');
    expect(screen.getByRole('button', { name: 'Déconnexion' })).toBeDefined();
    expect(screen.queryByTestId('paid-ticket')).toBeNull();
  });

  it('15. puts the WhatsApp group in the row of the other links', async () => {
    const whatsappUrl = 'https://chat.whatsapp.com/lepin';
    open('/compte', {
      account: 'runner',
      registration: { ...CONFIRMED, kind: 'relay', team: FULL_TEAM, whatsappUrl },
      profile: FILLED_PROFILE,
    });
    const group = await screen.findByRole('link', { name: 'Groupe WhatsApp' });
    expect([...(group.parentElement?.children ?? [])].map((link) => link.textContent)).toEqual([
      'Mon équipe',
      'Ma fiche coureur',
      'Groupe WhatsApp',
    ]);
    expect(group.getAttribute('href')).toBe(whatsappUrl);
    expect(group.getAttribute('target')).toBe('_blank');
    expect(group.className).toContain('min-h-12');
  });

  it('16. splits the payment from the unsigned waiver, which carries a mark', async () => {
    open('/paiement', {
      account: 'runner',
      registration: HOLDING_UNSIGNED,
      profile: FILLED_PROFILE,
    });
    const waiverTab = await screen.findByRole('tab', { name: /^Règlement/ });
    expect(within(waiverTab).getByRole('img', { name: 'À compléter' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Signer' })).toBeNull();
    await userEvent.click(waiverTab);
    expect(screen.getByRole('button', { name: 'Signer' })).toBeDefined();
    expect(screen.queryByText('Libellé du virement')).toBeNull();
  });

  it('16. says each title of the payment once, on its tab or on its panel', async () => {
    open('/paiement', {
      account: 'runner',
      registration: HOLDING_UNSIGNED,
      profile: FILLED_PROFILE,
    });
    const transferPanel = await screen.findByRole('tabpanel', { name: 'Virement' });
    expect(within(transferPanel).queryByText('Virement')).toBeNull();
    expect(within(transferPanel).getByText(/^Avant /)).toBeDefined();
    await tap('tab', /^Règlement/);
    const waiverPanel = screen.getByRole('tabpanel', { name: /^Règlement/ });
    expect(within(waiverPanel).queryByRole('heading')).toBeNull();
    cleanup();
    open('/paiement', {
      account: 'runner',
      registration: { ...HOLDING_UNSIGNED, waiver: CONFIRMED.waiver },
      profile: FILLED_PROFILE,
    });
    expect(await screen.findByText('Virement')).toBeDefined();
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it('16. says only the rank on the waiting list, above the waiver to sign', async () => {
    open('/paiement', { account: 'runner', registration: WAITLISTED, profile: FILLED_PROFILE });
    const rank = await screen.findByText('Rang');
    expect(rank.parentElement?.textContent).toBe('Rang1');
    expect(screen.getByText('Je signe la décharge')).toBeDefined();
    expect(screen.queryByText('Signer le règlement')).toBeNull();
  });

  it('17. keeps the note that names the issuer on a receipt without its edition row', async () => {
    open('/recu', { account: 'runner', registration: CONFIRMED, profile: FILLED_PROFILE });
    expect(await screen.findByText(/émis par les organisateurs/)).toBeDefined();
    expect(screen.queryByText('Édition')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 }).className).toContain('type-28');
  });

  it('18. scrolls the roster of a team above the link that invites', async () => {
    open('/equipe', {
      account: 'runner',
      registration: { ...CONFIRMED, kind: 'relay', team: OPEN_TEAM },
    });
    const link = await screen.findByText("Lien d'équipe");
    expect(listScrollers()).toEqual(['ul']);
    expect(link.closest('ul')).toBeNull();
  });

  it('19. shows the seven admin tabs and the lock in one grid', async () => {
    open('/admin', { edition: LIVE_EDITION, account: 'organiser' });
    const lock = await screen.findByRole('button', { name: 'Verrouiller' });
    const grid = lock.parentElement;
    expect(grid?.className).toContain('grid-cols-[repeat(4,auto)]');
    expect(grid?.className).not.toContain('overflow');
    expect([...(grid?.children ?? [])].map((item) => item.textContent)).toEqual([
      'Pointage',
      'Coureurs',
      'DNF',
      'Corrections',
      'Inscrits',
      'Inscriptions',
      'Configuration',
      'Verrouiller',
    ]);
  });

  it('20. scrolls the bibs of the grid, and nothing on the keypad', async () => {
    open('/admin', { edition: LIVE_EDITION, account: 'organiser' });
    const place = await screen.findByRole('combobox');
    const keypad = screen.getByRole('button', { name: 'Clavier' });
    expect(place.closest('div')?.contains(keypad)).toBe(true);
    expect(listScrollers()).toEqual(['ul']);
    await userEvent.click(keypad);
    expect(listScrollers()).toEqual([]);
    expect(screen.getByRole('button', { name: 'Chiffre 1' }).className).toContain('min-h-11');
    expect(screen.getByRole('button', { name: 'Pointer' })).toBeDefined();
  });

  it('20. says once that nobody is left, on the prompt that finishes the race', async () => {
    open('/admin', { edition: LIVE_EDITION, account: 'organiser', ranked: [LATE_RUNNER] });
    expect(await screen.findByText('Plus personne en course.')).toBeDefined();
    expect(screen.queryByText('Personne en course.')).toBeNull();
    expect(screen.getByRole('region', { name: 'Pointage' })).toBeDefined();
    expect(within(screen.getByRole('main')).getAllByText('Pointage')).toHaveLength(1);
    await openAdminTab('DNF');
    await tap('button', 'En course · 0');
    expect(screen.queryByText('Personne en course.')).toBeNull();
    cleanup();
    open('/admin', { edition: LIVE_EDITION, account: 'organiser', ranked: [] });
    expect(await screen.findByText('Personne en course.')).toBeDefined();
    expect(screen.queryByText('Plus personne en course.')).toBeNull();
  });

  it('20. does not offer to finish the race while a relay team still runs', async () => {
    const world = { edition: LIVE_EDITION, account: 'organiser', ranked: [LATE_RUNNER] } as const;
    open('/admin', { ...world, relayRanked: RANKED.slice(0, 1) });
    await screen.findByRole('combobox');
    expect(screen.queryByText('Plus personne en course.')).toBeNull();
    cleanup();
    open('/admin', { ...world, relayRanked: [LATE_RUNNER] });
    expect(await screen.findByText('Plus personne en course.')).toBeDefined();
    expect(screen.getByText('2 DNF')).toBeDefined();
  });

  it('20. keeps four whole rows of keys, with the undo beside the punch button', async () => {
    open('/admin', { edition: LIVE_EDITION, account: 'organiser' });
    await userEvent.click(await screen.findByRole('button', { name: 'Clavier' }));
    const keys = screen.getByRole('button', { name: 'Chiffre 1' }).parentElement;
    expect(keys?.className).toContain('min-h-[188px]');
    await tap('button', 'Chiffre 1');
    await tap('button', 'Pointer');
    const undo = await screen.findByRole('button', { name: 'Annuler' });
    const punch = screen.getByRole('button', { name: 'Pointer' });
    expect(undo.parentElement?.parentElement).toBe(punch.parentElement);
  });

  it('20. keeps the loop whole beside the name of the last punch', async () => {
    open('/admin', { edition: LIVE_EDITION, account: 'organiser', ranked: LONG_NAMED });
    await userEvent.click(await screen.findByRole('button', { name: 'Clavier' }));
    await tap('button', 'Chiffre 2');
    expect(screen.getByText(LONG_NAME).className).toContain('break-words');
    await tap('button', 'Pointer');
    const bar = (await screen.findByRole('button', { name: 'Annuler' })).parentElement;
    const loop = within(bar ?? document.body).getByText(/^B\d+$/);
    expect(loop.parentElement?.className).toContain('inline-block');
    expect(bar?.textContent).toContain(LONG_NAME);
    expect(listCutTexts()).toEqual([]);
  });

  it('20. writes a name of more than 40 characters smaller on the last punch beside the keys', async () => {
    const readNameClass = async (name: string) => {
      open('/admin', { edition: LIVE_EDITION, account: 'organiser', ranked: nameAlice(name) });
      await tap('button', 'Clavier');
      await tap('button', 'Chiffre 1');
      await tap('button', 'Pointer');
      const drawn = (await screen.findByRole('button', { name: 'Annuler' })).previousElementSibling;
      expect(drawn?.textContent).toContain(name);
      cleanup();
      return drawn?.className;
    };
    expect(await readNameClass('Maximilienne de Montgolfier')).toContain('font-body leading-tight');
    expect(await readNameClass(LONGER_NAME)).toContain('font-display');
  });

  it('20. shows the chosen place whole', async () => {
    const [station] = SETTINGS.stations;
    open('/admin', { edition: LIVE_EDITION, account: 'organiser' });
    const place = await screen.findByRole('combobox');
    await screen.findByRole('option', { name: 'Col du Banchet' });
    await userEvent.selectOptions(place, station?.id ?? '');
    expect(place.parentElement?.firstElementChild?.textContent).toBe('Col du Banchet');
    expect(place.parentElement?.firstElementChild?.className).toContain('break-words');
  });

  it('20. keeps a name off the border of its tile', async () => {
    open('/admin', { edition: LIVE_EDITION, account: 'organiser' });
    const tile = await screen.findByRole('button', { name: /alice/ });
    expect(tile.className).toContain('px-[3px]');
    expect(tile.closest('ul')?.className).toContain('grid-cols-4 ');
  });

  it('21. separates the runners from the form that adds one', async () => {
    open('/admin', { edition: LIVE_EDITION, account: 'organiser' });
    await openAdminTab('Coureurs');
    expect(await screen.findByRole('button', { name: 'Coureurs · 2' })).toBeDefined();
    expect(listScrollers()).toEqual(['ul']);
    expect(screen.queryByLabelText('Dossard')).toBeNull();
    await tap('button', 'Ajouter');
    expect(screen.getByLabelText('Dossard')).toBeDefined();
    expect(listScrollers()).toEqual([]);
  });

  it('21. forgets the picked photo with the form that showed it', async () => {
    const sent = open('/admin', { edition: LIVE_EDITION, account: 'organiser' });
    await openAdminTab('Coureurs');
    await tap('button', 'Ajouter');
    const photo = new File(['photo'], 'alice.png', { type: 'image/png' });
    await userEvent.upload(screen.getByLabelText(french.admin.runners.photo), photo);
    await tap('button', 'Coureurs · 2');
    await tap('button', 'Ajouter');
    await userEvent.type(screen.getByLabelText(french.admin.runners.name), 'Chloé');
    await userEvent.type(screen.getByLabelText('Dossard'), '3{Enter}');
    await waitFor(() => {
      expect(sent.map((request) => request.line)).toEqual(['POST /api/admin/runners']);
    });
  });

  it('22. shows one list of runners out at a time, each with its count', async () => {
    open('/admin', { edition: LIVE_EDITION, account: 'organiser' });
    await openAdminTab('DNF');
    expect(screen.getByRole('button', { name: 'À valider · 0' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'DNF · 0' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Marquer abandon' })).toBeNull();
    await tap('button', 'En course · 2');
    expect(screen.getAllByRole('button', { name: 'Marquer abandon' })).toHaveLength(2);
    expect(listScrollers()).toEqual(['ul']);
  });

  it('21. empties the photo field once the runner it was sent with is added', async () => {
    const sent = open('/admin', { edition: LIVE_EDITION, account: 'organiser' });
    await openAdminTab('Coureurs');
    await tap('button', 'Ajouter');
    const readPhoto = () => screen.getByLabelText<HTMLInputElement>(french.admin.runners.photo);
    expect(screen.getByText(french.common['choose-file'])).toBeDefined();
    await userEvent.type(screen.getByLabelText(french.admin.runners.name), 'Chloé');
    await userEvent.type(screen.getByLabelText('Dossard'), '3');
    await userEvent.upload(readPhoto(), new File(['photo'], 'chloe.png', { type: 'image/png' }));
    expect(readPhoto().files).toHaveLength(1);
    expect(screen.getByText('chloe.png').className).toContain('break-words');
    expect(screen.queryByText(french.common['choose-file'])).toBeNull();
    await userEvent.type(screen.getByLabelText('Dossard'), '{Enter}');
    await waitFor(() => {
      expect(sent.map((request) => request.line)).toEqual([
        'POST /api/admin/media/presign',
        'PUT /upload',
        'POST /api/admin/runners',
      ]);
      expect(readPhoto().files).toHaveLength(0);
    });
  });

  it('22. confirms a late runner out, or lets them back in', async () => {
    vi.stubGlobal('confirm', () => true);
    const sent = open('/admin', {
      edition: LIVE_EDITION,
      account: 'organiser',
      ranked: [...RANKED, LATE_RUNNER],
    });
    await openAdminTab('DNF');
    await tap('button', french.admin['did-not-finish']['confirm-action']);
    await waitFor(() => {
      expect(sent.map((request) => request.line)).toEqual(['POST /api/admin/dnfs']);
    });
    await tap('button', french.admin['did-not-finish']['catch-up']);
    await tap('button', 'DNF · 1');
    await tap('button', french.admin['did-not-finish']['catch-up']);
    await waitFor(() => {
      expect(sent.map((request) => request.line)).toEqual([
        'POST /api/admin/dnfs',
        'POST /api/admin/punches/catchup',
        'POST /api/admin/punches/catchup',
      ]);
    });
  });

  it('23. scrolls the runners to correct, with one open or not', async () => {
    open('/admin', { edition: LIVE_EDITION, account: 'organiser' });
    await openAdminTab('Corrections');
    const runner = await screen.findByRole('button', { name: /^alice/ });
    expect(listScrollers()).toEqual(['ul']);
    await userEvent.click(runner);
    expect(await screen.findAllByRole('button', { name: 'Corriger' })).toHaveLength(3);
    expect(listScrollers()).toEqual(['ul']);
  });

  it('24. separates the entries from the temporary password', async () => {
    open('/admin', { account: 'organiser' });
    const counts = await screen.findByText(/confirmés ·/);
    await screen.findByText('Alice');
    expect(counts.closest('ul')).toBeNull();
    expect(listScrollers()).toEqual(['ul']);
    await tap('button', 'Mot de passe');
    expect(screen.getByLabelText('Mot de passe provisoire')).toBeDefined();
    expect(listScrollers()).toEqual([]);
  });

  it('25. splits the registration settings in four tabs under one save button', async () => {
    open('/admin', { account: 'organiser' });
    await openAdminTab('Inscriptions');
    await screen.findByRole('tab', { name: 'Postes' });
    expect(listTabs('Inscriptions')).toEqual(['Shotgun', 'Paiement', 'Postes', 'Orgas']);
    await tap('tab', 'Paiement');
    await userEvent.type(screen.getByLabelText('Prix du dossard (€)'), 'x');
    expect(
      within(screen.getByRole('tab', { name: /^Paiement/ })).getByRole('img', {
        name: 'À compléter',
      }),
    ).toBeDefined();
    for (const [name, scrollers] of [
      ['Shotgun', []],
      ['Postes', ['ul']],
      ['Orgas', ['ul']],
    ] as const) {
      await tap('tab', name);
      expect(listScrollers()).toEqual(scrollers);
      expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDefined();
    }
    await tap('tab', /^Paiement/);
    expect(screen.getByLabelText<HTMLInputElement>('Prix du dossard (€)').value).toMatch(/x$/);
  });

  it('26. separates the current edition from a new one and shows the track in the GPX label', async () => {
    open('/admin', { account: 'organiser' });
    await openAdminTab('Configuration');
    expect(screen.getByLabelText(/^GPX · 5,80 km · 250 m D\+$/)).toBeDefined();
    const [save, start, remove] = ['Mettre à jour', 'Démarrer', 'Supprimer'].map((name) =>
      screen.getByRole('button', { name }),
    );
    expect(save?.parentElement).toBe(start?.parentElement);
    expect(save?.parentElement).toBe(remove?.parentElement);
    expect(screen.queryByRole('button', { name: "Créer l'édition" })).toBeNull();
    await tap('button', 'Nouvelle édition');
    expect(screen.getByRole('button', { name: "Créer l'édition" })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Supprimer' })).toBeNull();
  });

  it.each([
    ['fr', 'Choisir un fichier', 'Nouvelle édition', 'Configuration', french],
    ['en', 'Choose a file', 'New edition', 'Setup', english],
  ])(
    '26. asks for a file and writes its whole name in the words of the app, in %s',
    async (language, choose, newEdition, setup, texts) => {
      await i18next.changeLanguage(language);
      open('/admin', { account: 'organiser' });
      await openAdminTab(setup);
      await tap('button', newEdition);
      const field = screen.getByLabelText<HTMLInputElement>(texts.admin.setup.gpx);
      expect(field.type).toBe('file');
      expect(field.className).toContain('opacity-0');
      expect(screen.getByText(choose)).toBeDefined();
      const name = 'boucle-du-lac-d-aiguebelette-version-definitive-2027.gpx';
      await userEvent.upload(field, new File(['x'.repeat(2_000)], name));
      expect(screen.queryByText(choose)).toBeNull();
      const [written, ...others] = screen.getAllByText(name, { exact: false });
      expect(written?.textContent).toBe(`${name} (2.0 kB)`);
      expect(written?.className).toContain('break-words');
      expect(others).toEqual([]);
    },
  );

  it('26. lets the same file be chosen again once the edition is created', async () => {
    const sent = open('/admin', { account: 'organiser' });
    await openAdminTab('Configuration');
    await tap('button', 'Nouvelle édition');
    const readField = () => screen.getByLabelText<HTMLInputElement>(french.admin.setup.gpx);
    const track = new File(['<gpx/>'], 'boucle.gpx');
    track.text = async () => '<gpx/>';
    await userEvent.upload(readField(), track);
    const form = readField().closest('form');
    if (form !== null) fireEvent.submit(form);
    await screen.findByText('Choisir un fichier');
    expect(sent.map(({ line }) => line)).toContain('POST /api/admin/editions');
    await userEvent.click(readField());
    expect(readField().value).toBe('');
  });

  it('26. gives the panel under a tab its name, without drawing it twice', async () => {
    open('/admin', { account: 'organiser' });
    const titles = () => within(screen.getByRole('main')).queryAllByRole('heading');
    await openAdminTab('Corrections');
    expect(
      await screen.findByRole('region', { name: french.admin.corrections.title }),
    ).toBeDefined();
    expect(titles()).toEqual([]);
    await openAdminTab('Inscrits');
    await tap('button', 'Mot de passe');
    expect(
      screen.getByRole('region', { name: french.admin['password-reset'].title }),
    ).toBeDefined();
    expect(titles()).toEqual([]);
    await openAdminTab('Configuration');
    expect(screen.getByRole('region', { name: french.admin.setup['edit-title'] })).toBeDefined();
    expect(titles()).toEqual([]);
    const [slug, name] = ['Slug', 'Nom'].map((label) => screen.getByLabelText(label));
    expect(slug?.closest('.grid')).toBe(name?.closest('.grid'));
    expect(slug?.closest('.grid')?.className).toContain('minmax(0,2fr)_minmax(0,3fr)');
    await tap('button', 'Nouvelle édition');
    expect(titles()).toEqual([]);
    cleanup();
    open('/admin', { edition: LIVE_EDITION, account: 'organiser' });
    await screen.findByRole('button', { name: 'Verrouiller' });
    await openAdminTab('Configuration');
    expect(screen.getByText('Last Loop Lépin 2027 · en course')).toBeDefined();
    expect(titles()).toEqual([]);
  });

  it('26. writes the state of the edition in the language of the reader', async () => {
    open('/admin', { edition: { ...LIVE_EDITION, status: 'finished' }, account: 'organiser' });
    await screen.findByRole('button', { name: 'Verrouiller' });
    await openAdminTab('Configuration');
    expect(screen.getByText('Last Loop Lépin 2027 · terminée')).toBeDefined();
    expect(screen.queryByText(/précédente/i)).toBeNull();
    expect(Object.values(english.admin.setup.status)).toEqual([
      'in preparation',
      'running',
      'finished',
    ]);
  });

  it('27. says every long message in 80 characters, in both languages', () => {
    for (const texts of [french, english]) {
      const messages = [
        texts['self-punch']['already-punched'],
        texts['self-punch']['already-out'],
        texts['self-punch'].rejected['not-your-bib'],
        texts.admin.finish.confirm,
        texts.admin.setup['confirm-live'],
        texts.admin.setup['confirm-setup'],
        texts.admin['did-not-finish']['catch-up-confirm'],
        texts.registration.error['runner-has-raced'],
        texts.registration.error['price-unset'],
      ];
      const tooLong = messages.filter(
        (message) => message.replaceAll(/\{\{\w+\}\}/g, '').length > LONGEST_TEXT,
      );
      expect(tooLong).toEqual([]);
    }
  });

  it('28. drops the texts that repeat what is beside them', async () => {
    open('/equipe', {
      account: 'runner',
      registration: { ...CONFIRMED, kind: 'relay', team: FULL_TEAM },
    });
    expect(await screen.findByText('4/4 signés · 4 membres')).toBeDefined();
    expect(screen.queryByText('Règlement signé par tous')).toBeNull();
    const remaining = JSON.stringify(french);
    const dropped = [
      'Prends ton dossard',
      'Ton compte coureur',
      'Règlement signé par tous',
      'Signatures manquantes',
      'Mon inscription"',
      'Coureurs inscrits',
    ];
    expect(dropped.filter((text) => remaining.includes(text))).toEqual([]);
  });

  it('28. drops the seat line once every seat is taken', async () => {
    open('/shotgun', { settings: { ...SETTINGS, soloSeatsLeft: 0, relaySeatsLeft: 0 } });
    expect((await screen.findByTestId('shotgun-full')).textContent).toContain('Complet');
    expect(screen.queryByText(/dossards solo/)).toBeNull();
  });

  it('28. says the payment reference once, in the row of the transfer', async () => {
    open('/paiement', {
      account: 'runner',
      registration: HOLDING_UNSIGNED,
      profile: FILLED_PROFILE,
    });
    expect(await screen.findByText('Libellé du virement')).toBeDefined();
    expect(screen.getAllByText('3L-7K2Q')).toHaveLength(1);
  });
});
