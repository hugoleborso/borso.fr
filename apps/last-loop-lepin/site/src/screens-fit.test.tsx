import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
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
  TeamDto,
} from './lib/race.types';
import { UNCLAIMED_REQUESTS_STORAGE_KEY } from './lib/unclaimed-request.utils';

vi.mock('./components/organisms/CourseMap', () => ({
  CourseMap: ({ onPickRunner }: { readonly onPickRunner?: (runnerSlug: string) => void }) => (
    <button type="button" onClick={() => onPickRunner?.('bruno')}>
      marker of Bruno
    </button>
  ),
}));
vi.mock('./observability/sentry', () => ({ recordAnalyticsEvent: () => undefined }));

const { App } = await import('./App');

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
  readonly registration?: RegistrationDto | null;
  readonly profile?: typeof EMPTY_PROFILE | typeof FILLED_PROFILE;
  readonly team?: TeamDto;
  readonly unclaimed?: readonly object[];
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
    standings: { ranked: RANKED, relayRanked: [], raceEnded: false, fastestLap: [] },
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
    [/^\/api\/editions\/[^/]+\/registration$/, { registration: SETTINGS }],
    [/^\/api\/editions\/[^/]+\/passages$/, { passages: [] }],
    [/^\/api\/editions\/[^/]+\/runners$/, { runners: RANKED.map((entry) => entry.runner) }],
    [/^\/api\/editions\/[^/]+\/runners\/[^/]+\/punches$/, { punches }],
    [/^\/api\/editions\/[^/]+\/runners\/[^/]+$/, { runner: RANKED[0]?.runner }],
    [/^\/api\/editions\/lepin-2025$/, { edition: editions[5] }],
    [/^\/api\/editions\/[^/]+$/, { edition }],
    [/^\/api\/standings\/[^/]+$/, standings],
    [/^\/api\/standings\/[^/]+\/events$/, { loopFinishes: [], runnersOut: [] }],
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
                displayName: 'Alice',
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
    [/^\/api\/shotgun-requests\/lookup$/, { unclaimedRequests: world.unclaimed ?? [] }],
    [/^\/api\/admin\/registrations$/, { registrations: [ROW] }],
    [/^\/api\/admin\/editions\/[^/]+\/settings$/, { settings: ADMIN_SETTINGS }],
    [/^\/api\/follows\/[^/]+$/, { runnerSlugs: [] }],
  ];
  return answers.find(([pattern]) => pattern.test(pathname))?.[1];
}

function open(pathname: string, world: World = {}): void {
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input, 'http://localhost');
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
}

function listScrollers(): readonly string[] {
  return [...document.querySelectorAll('[class*="overflow"]')]
    .filter((element) => /overflow-(y-)?(auto|scroll)/.test(element.className))
    .filter(
      (element) => element.closest('[class*="max-lg:hidden"],[class*="hidden lg:flex"]') === null,
    )
    .map((element) => element.tagName.toLowerCase());
}

const tap = async (role: string, name: string | RegExp) =>
  userEvent.click(await screen.findByRole(role, { name }));

function listTabs(name: string): readonly (string | null)[] {
  return within(screen.getByRole('tablist', { name }))
    .getAllByRole('tab')
    .map((tab) => tab.textContent);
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

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.history.pushState(null, '', '/');
  });

  it('1. holds every page in the height of the screen, with the privacy link in the header', () => {
    open('/r/nobody');
    const main = screen.getByRole('main');
    expect(main.parentElement?.className).toContain('h-dvh');
    expect(main.className).toContain('min-h-0');
    expect(screen.queryByRole('contentinfo')).toBeNull();
    const link = within(screen.getByRole('banner')).getByRole('link', { name: 'Confidentialité' });
    expect(link.getAttribute('href')).toBe('/confidentialite');
  });

  it('2. opens the waiver above the form and gives the form back with what was typed', async () => {
    open('/shotgun', { account: 'runner' });
    await userEvent.type(await screen.findByLabelText("Nom du contact d'urgence"), 'Dominique');
    await tap('link', 'Lire le règlement');
    const viewer = await screen.findByRole('dialog', { name: 'Règlement et décharge' });
    expect(viewer.querySelectorAll('[data-text-viewer]')).toHaveLength(1);
    expect(within(viewer).getAllByRole('button')).toHaveLength(1);
    await userEvent.click(within(viewer).getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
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

  it('6. hides the bottom navigation on an archived race and keeps the replay bar in the page', async () => {
    open('/archives/lepin-2025');
    const replayBar = await screen.findByRole('region', {
      name: french['archived-race']['replay-label'],
    });
    expect(replayBar.className).not.toContain('fixed');
    expect(replayBar.closest('[data-hides-bottom-navigation]')).not.toBeNull();
    expect(listScrollers()).toEqual([]);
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
    await userEvent.type(screen.getByLabelText("Nom du contact d'urgence"), 'Dominique');
    await tap('tab', 'Dossard');
    await tap('button', 'Compléter mes infos · 3');
    expect(screen.getByLabelText<HTMLInputElement>("Nom du contact d'urgence").value).toBe(
      'Dominique',
    );
  });

  it('11. replaces the shotgun card with the sign-in panel, and back', async () => {
    open('/shotgun');
    await tap('button', 'Se connecter');
    expect(await screen.findByTestId('password-sign-in-submit')).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Shotgun' })).toBeNull();
    await tap('button', 'Retour');
    expect(screen.getByRole('heading', { level: 1, name: 'Shotgun' })).toBeDefined();
  });

  it('12. leaves only the receipts and one button after a click', async () => {
    const clicks = ['c1', 'c2'].map((requestId, index) => ({
      requestId,
      editionSlug: SLUG,
      kind: 'solo',
      status: 'holding',
      rank: index + 3,
      waitlistPosition: null,
      claimDeadline: fromNow(0.1),
      claimToken: `token-${requestId}`,
    }));
    localStorage.setItem(UNCLAIMED_REQUESTS_STORAGE_KEY, JSON.stringify(clicks));
    open('/shotgun', { unclaimed: clicks });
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
    await tap('tab', /^Mes infos/);
    expect(screen.getByLabelText("Nom du contact d'urgence")).toBeDefined();
    expect(listScrollers()).toEqual([]);
  });

  it('15. splits the account of a registered runner in two tabs', async () => {
    open('/compte', { account: 'runner', registration: CONFIRMED, profile: FILLED_PROFILE });
    expect(await screen.findByTestId('paid-ticket')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Déconnexion' })).toBeNull();
    await tap('tab', 'Compte');
    expect(screen.getByRole('button', { name: 'Déconnexion' })).toBeDefined();
    expect(screen.queryByTestId('paid-ticket')).toBeNull();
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

  it('17. keeps the note that names the issuer on a receipt without its edition row', async () => {
    open('/recu', { account: 'runner', registration: CONFIRMED, profile: FILLED_PROFILE });
    expect(await screen.findByText(/émis par les organisateurs/)).toBeDefined();
    expect(screen.queryByText('Édition')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 }).className).toContain('text-[28px]');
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
    expect(grid?.className).toContain('grid-cols-4');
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
});
