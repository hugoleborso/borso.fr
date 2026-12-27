import {
  MAXIMUM_STATION_NAME_LENGTH,
  MAXIMUM_WERO_HANDLE_LENGTH,
} from '@api/edition/edition-settings.schema';
// @FollowsBlueprint test-screen-walk
import { MAXIMUM_DISPLAY_NAME_LENGTH, MAXIMUM_EMAIL_LENGTH } from '@domain/account-limits.core';
import { MAXIMUM_EDITION_NAME_LENGTH } from '@domain/edition-limits.core';
import {
  MAXIMUM_CONTACT_NAME_LENGTH,
  MAXIMUM_LICENCE_LENGTH,
  MAXIMUM_TEAM_NAME_LENGTH,
} from '@domain/registration-limits.core';
import { MAXIMUM_RUNNER_NAME_LENGTH } from '@domain/runner-limits.core';
import {
  type Answers,
  refuse,
  type ScreenWalk,
  type WalkedScreen,
  type WalkedSheet,
  type WalkStep,
} from '../../../../scripts/screens/screen-walk.types';
import fr from '@site/i18n/fr.json';
import { ROUTE_BY_PATH, type RouteName } from '@site/routes/route.core';
import type { Answer, Api } from './api.fixture';
import {
  ARCHIVE_LIST,
  ARCHIVE_SLUG,
  ARCHIVED_PUNCHES,
  buildEdition,
  EDITION_SLUG,
  EMPTY_SLUG,
  EVENTS,
  FINAL_STANDINGS,
  OUT_SLUG,
  PASSAGES,
  PODIUM,
  PUNCHES,
  RANKED,
  ROSTER,
  RUNNER_SLUG,
  STANDINGS,
  type Edition,
} from './race.fixture';
import {
  ACCOUNT,
  ADMIN_ROWS,
  ADMIN_SETTINGS,
  buildTeam,
  CONFIRMED,
  HELD,
  ORGANISER,
  PROFILE,
  RELAY_CONFIRMED,
  SETTINGS,
  SIGNED_WAIVER,
  UNCLAIMED_REQUEST,
  WAIVER,
} from './registration.fixture';

type Me = Answer<Api['auth']['me']['$get']>;
type MyRegistration = Answer<Api['me']['registration']['$get']>['registration'];
type Settings = Answer<Api['editions'][':slug']['registration']['$get']>['registration'];

const RACING = '2027-09-18T09:25:00.000Z';
const BEFORE_OPENING = '2027-03-01T10:00:00.000Z';
const OPENED = '2027-03-02T10:00:00.000Z';
const DEVICE_ID = '11111111-1111-4111-8111-111111111111';
const WITH_ROWS = ['usual', 'extreme'] as const;
const PRESENT = ['usual', 'extreme'] as const;
const TEAM_ADDRESS = '/e/ABCD';

const button = (name: string): string => `role=button[name="${name}"]`;
const buttonLike = (name: string): string => `role=button[name=/${name}/]`;
const press = (selector: string): WalkStep => ({
  run: `document.querySelector('${selector}').click()`,
});
const tab = (prefix: string, value: string): WalkStep => press(`#${prefix}-tab-${value}`);
const courseView = (name: string): string => `role=tab[name="${name}"]`;
const dialogOf = (name: string, ...steps: readonly WalkStep[]): WalkedSheet => ({
  name,
  steps,
  data: WITH_ROWS,
});

const currentEdition = (edition: Edition | null): Answers => ({
  'GET /api/editions/current': (): Answer<Api['editions']['current']['$get']> => ({ edition }),
});
const answerAccount = (account: Me['account']): Answers => ({
  'GET /api/auth/me': (): Me => ({ account }),
});
const settings = (changes: Partial<Settings> = {}): Answers => ({
  'GET /api/editions/:slug/registration': (): Answer<
    Api['editions'][':slug']['registration']['$get']
  > => ({ registration: { ...SETTINGS, ...changes } }),
});
const mine = (registration: MyRegistration): Answers => ({
  'GET /api/me/registration': (): Answer<Api['me']['registration']['$get']> => ({ registration }),
});
const signedIn = (registration: MyRegistration = null): Answers => ({
  ...answerAccount(ACCOUNT),
  ...mine(registration),
});
const standings = (
  served: Answer<Api['standings'][':editionSlug']['$get']>['standings'],
  mostRecentCorrectionAt: string | null = null,
): Answers => ({
  'GET /api/standings/:editionSlug': (): Answer<Api['standings'][':editionSlug']['$get']> => ({
    standings: served,
    mostRecentCorrectionAt,
  }),
});
const team = (memberCount: number): Answers => ({
  'GET /api/teams/:code': (): Answer<Api['teams'][':code']['$get']> => ({
    team: buildTeam(memberCount),
  }),
});

const ANSWERS: Answers = {
  ...currentEdition(buildEdition('live')),
  ...answerAccount(null),
  ...settings(),
  ...mine(null),
  ...standings(STANDINGS),
  'GET /api/standings/:editionSlug/events': () => EVENTS,
  'GET /api/standings/:editionSlug/podium': () => PODIUM,
  'GET /api/editions': (): Answer<Api['editions']['$get']> => ({ editions: ARCHIVE_LIST }),
  'GET /api/editions/:slug': ({ params }): Answer<Api['editions'][':slug']['$get']> => ({
    edition: buildEdition(
      params.slug === EDITION_SLUG ? 'live' : 'finished',
      params.slug,
      Number(params.slug?.slice(-4)),
    ),
  }),
  'GET /api/editions/:editionSlug/passages': () => PASSAGES,
  'GET /api/editions/:editionSlug/runners': (): Answer<
    Api['editions'][':editionSlug']['runners']['$get']
  > => ({ runners: ROSTER }),
  'GET /api/editions/:editionSlug/runners/:runnerSlug': ({
    params,
  }): Answer<Api['editions'][':editionSlug']['runners'][':runnerSlug']['$get']> => {
    const found = ROSTER.find((runner) => runner.slug === params.runnerSlug);
    const [first] = ROSTER;
    const runner = found ?? first;
    if (runner === undefined) throw new Error('the roster is empty');
    return { runner };
  },
  'GET /api/editions/:editionSlug/runners/:runnerSlug/punches': () => PUNCHES,
  'GET /api/follows/:edition': (): Answer<Api['follows'][':edition']['$get']> => ({
    runnerSlugs: RANKED.slice(0, 8).map((entry) => entry.runner.slug),
  }),
  'GET /api/push/subscriptions/:deviceId': (): Answer<
    Api['push']['subscriptions'][':deviceId']['$get']
  > => ({ subscription: null }),
  'GET /api/auth/config': (): Answer<Api['auth']['config']['$get']> => ({
    googleClientId: null,
    testSignIn: false,
  }),
  'GET /api/me/profile': () => PROFILE,
  'POST /api/shotgun-requests/lookup': () => ({ unclaimedRequests: [] }),
  'GET /api/waiver/current': () => WAIVER,
  ...team(3),
  'GET /api/admin/registrations': () => ADMIN_ROWS,
  'GET /api/admin/editions/:slug/settings': (): Answer<
    Api['admin']['editions'][':slug']['settings']['$get']
  > => ({ settings: ADMIN_SETTINGS }),
};

const FOLLOWING = { 'last-loop-lepin.device-id': DEVICE_ID };
const clicks = Array.from({ length: 6 }, (_unused, index) => ({
  ...UNCLAIMED_REQUEST,
  requestId: `click-${String(index + 1)}`,
  claimDeadline: '2027-03-02T10:08:00.000Z',
}));
const CLICKED = { 'last-loop-lepin.unclaimed-requests': JSON.stringify(clicks) };
const LOOKED_UP: Answers = {
  'POST /api/shotgun-requests/lookup': () => ({ unclaimedRequests: clicks }),
};

const COURSE_SHEETS: readonly WalkedSheet[] = [
  {
    name: 'basemap',
    steps: [button('Fond de carte')],
    shows: '[role=group][aria-label="Fond de carte"]',
    data: WITH_ROWS,
  },
  {
    name: 'map credit',
    steps: [button('Crédits de la carte')],
    shows: '[data-credit=shown]',
    data: WITH_ROWS,
  },
];

const HOME_SCREENS: readonly WalkedScreen[] = [
  {
    name: 'home, no edition',
    address: '/',
    answers: currentEdition(null),
    shows: 'text=Aucune édition annoncée',
  },
  {
    name: 'home, opening unscheduled',
    address: '/',
    now: BEFORE_OPENING,
    answers: { ...currentEdition(buildEdition('setup')), ...settings({ shotgunOpensAt: null }) },
  },
  {
    name: 'home, before opening',
    address: '/',
    now: BEFORE_OPENING,
    answers: currentEdition(buildEdition('setup')),
    sheets: [
      {
        name: 'privacy',
        steps: ['role=link[name="Confidentialité"]'],
        data: ['usual'],
      },
    ],
  },
  {
    name: 'home, course',
    address: '/',
    now: BEFORE_OPENING,
    answers: currentEdition(buildEdition('setup')),
    steps: [tab('home', 'course')],
    sheets: COURSE_SHEETS,
  },
  {
    name: 'home, course profile',
    address: '/',
    now: BEFORE_OPENING,
    answers: currentEdition(buildEdition('setup')),
    steps: [tab('home', 'course'), courseView('Dénivelé')],
  },
  {
    name: 'home, shotgun open',
    address: '/',
    now: OPENED,
    answers: currentEdition(buildEdition('setup')),
  },
  {
    name: 'home, full',
    address: '/',
    now: OPENED,
    answers: {
      ...currentEdition(buildEdition('setup')),
      ...settings({ soloSeatsLeft: 0, relaySeatsLeft: 0 }),
    },
  },
  {
    name: 'home, organiser',
    address: '/',
    now: BEFORE_OPENING,
    answers: { ...currentEdition(buildEdition('setup')), ...answerAccount(ORGANISER) },
  },
];

const PUNCH_BUTTON = button('Pointer ma boucle');
const CONFIRM_PUNCH = '[data-testid=self-punch-confirm]';
const runnerAt = (runnerSlug: string, registration = CONFIRMED): Answers =>
  signedIn({ ...registration, runnerSlug });
const punched = (answer: unknown): Answers => ({ 'POST /api/self-punches': () => answer });

const PUNCH_SCREENS: readonly WalkedScreen[] = [
  {
    name: 'live, runner',
    address: '/',
    now: RACING,
    answers: runnerAt(RUNNER_SLUG),
    sheets: [
      dialogOf('punch', PUNCH_BUTTON),
      {
        name: 'punch sent',
        data: WITH_ROWS,
        steps: [PUNCH_BUTTON, CONFIRM_PUNCH],
        answers: punched({ punch: { loopIndex: 4 } }),
      },
      {
        name: 'punch refused',
        data: WITH_ROWS,
        steps: [PUNCH_BUTTON, CONFIRM_PUNCH],
        answers: punched(refuse(400, { error: 'not-your-bib' })),
      },
      {
        name: 'punch signed out',
        data: WITH_ROWS,
        steps: [PUNCH_BUTTON, CONFIRM_PUNCH],
        answers: punched(refuse(401, { error: 'sign-in-required' })),
      },
      {
        name: 'punch without network',
        data: WITH_ROWS,
        steps: [
          PUNCH_BUTTON,
          { run: "window.fetch = () => Promise.reject(new TypeError('offline'))" },
          CONFIRM_PUNCH,
        ],
      },
    ],
  },
  {
    name: 'live, runner already punched',
    address: '/',
    now: '2027-09-18T08:25:00.000Z',
    answers: runnerAt(RUNNER_SLUG),
    sheets: [dialogOf('punch', PUNCH_BUTTON)],
  },
  {
    name: 'live, runner out',
    address: '/',
    now: RACING,
    answers: runnerAt(OUT_SLUG),
    sheets: [dialogOf('punch', PUNCH_BUTTON)],
  },
  {
    name: 'live, relay runner',
    address: '/',
    now: RACING,
    answers: runnerAt(RUNNER_SLUG, { ...RELAY_CONFIRMED, team: buildTeam(4) }),
    sheets: [dialogOf('punch', PUNCH_BUTTON)],
  },
];

const LIVE_SCREENS: readonly WalkedScreen[] = [
  {
    name: 'live, map',
    address: '/',
    now: RACING,
    device: FOLLOWING,
    sheets: COURSE_SHEETS,
  },
  {
    name: 'live, spectator address',
    address: '/spectator',
    now: RACING,
    data: ['usual'],
  },
  {
    name: 'live, profile',
    address: '/',
    now: RACING,
    steps: [courseView('Dénivelé')],
  },
  {
    name: 'live, runner card',
    address: '/',
    now: RACING,
    steps: [courseView('Coureur')],
  },
  {
    name: 'live, runners',
    address: '/',
    now: RACING,
    device: FOLLOWING,
    steps: [tab('live', 'list')],
    sheets: [dialogOf('follow', button('Suivre un coureur'))],
  },
  {
    name: 'live, relays',
    address: '/',
    now: RACING,
    device: FOLLOWING,
    steps: [tab('live', 'list'), button('Relais')],
    data: PRESENT,
  },
  {
    name: 'live, feed',
    address: '/',
    now: RACING,
    device: FOLLOWING,
    steps: [tab('live', 'feed')],
  },
  {
    name: 'live, corrected',
    address: '/',
    now: RACING,
    answers: standings(STANDINGS, '2027-09-18T09:24:30.000Z'),
    shows: '[role=status]',
    data: PRESENT,
  },
  {
    name: 'live, organiser',
    address: '/',
    now: RACING,
    answers: answerAccount(ORGANISER),
    data: PRESENT,
  },
  {
    name: 'live, race over',
    address: '/',
    now: '2027-09-19T09:25:00.000Z',
    answers: { ...currentEdition(buildEdition('finished')), ...standings(FINAL_STANDINGS) },
  },
  {
    name: 'live, server unreachable',
    isFailed: true,
    address: '/',
    answers: { 'GET /api/editions/current': () => refuse(500) },
    steps: [{ run: 'new Promise((resolve) => setTimeout(resolve, 3000))' }],
    shows: 'text=Le serveur ne répond pas',
    data: ['usual'],
  },
];

const openShotgun = (registration: Answers = {}): Answers => ({
  ...currentEdition(buildEdition('setup')),
  ...registration,
});
const RELAY_CHOICE = buttonLike('^Relais');
const TEAM_NAME_FIELD: WalkStep = { field: '#shotgun-team-name', text: 'Les Marmottes' };
const EMPTY_PROFILE: Answers = { 'GET /api/me/profile': () => ({ profile: null }) };

const SHOTGUN_SCREENS: readonly WalkedScreen[] = [
  {
    name: 'shotgun, no edition',
    address: '/shotgun',
    answers: currentEdition(null),
    data: ['usual'],
  },
  {
    name: 'shotgun, before opening',
    address: '/shotgun',
    now: BEFORE_OPENING,
    answers: openShotgun(),
  },
  {
    name: 'shotgun, visitor',
    address: '/shotgun',
    now: OPENED,
    answers: openShotgun(),
  },
  {
    name: 'shotgun, visitor relay',
    address: '/shotgun',
    now: OPENED,
    answers: openShotgun(),
    steps: [RELAY_CHOICE],
  },
  {
    name: 'shotgun, visitor refused',
    address: '/shotgun',
    now: OPENED,
    answers: openShotgun({
      'POST /api/shotgun-requests': () => refuse(409, { error: 'shotgun-not-open' }),
    }),
    steps: [buttonLike('^Mon dossard')],
  },
  {
    name: 'shotgun, visitor full relay',
    address: '/shotgun',
    now: OPENED,
    answers: openShotgun(settings({ relaySeatsLeft: 0 })),
    steps: [RELAY_CHOICE],
  },
  {
    name: 'shotgun, visitor all full',
    address: '/shotgun',
    now: OPENED,
    answers: openShotgun(settings({ soloSeatsLeft: 0, relaySeatsLeft: 0 })),
  },
  {
    name: 'shotgun, sign-in step',
    address: '/shotgun',
    now: OPENED,
    answers: openShotgun(),
    steps: [button('Se connecter')],
  },
  {
    name: 'shotgun, signed in',
    address: '/shotgun',
    now: OPENED,
    answers: openShotgun(signedIn()),
    steps: [RELAY_CHOICE],
  },
  {
    name: 'shotgun, signed in details',
    address: '/shotgun',
    now: OPENED,
    answers: openShotgun(signedIn()),
    steps: [RELAY_CHOICE, tab('shotgun', 'details'), TEAM_NAME_FIELD],
  },
  {
    name: 'shotgun, signed in without profile',
    address: '/shotgun',
    now: OPENED,
    answers: openShotgun({ ...signedIn(), ...EMPTY_PROFILE }),
    data: ['usual'],
  },
  {
    name: 'shotgun, details empty',
    address: '/shotgun',
    now: OPENED,
    answers: openShotgun({ ...signedIn(), ...EMPTY_PROFILE }),
    steps: [tab('shotgun', 'details')],
    data: ['usual'],
  },
  {
    name: 'shotgun, already registered',
    address: '/shotgun',
    now: OPENED,
    answers: openShotgun(signedIn(HELD)),
  },
  {
    name: 'shotgun, profile to complete',
    address: '/shotgun',
    now: OPENED,
    answers: openShotgun({ ...signedIn(HELD), ...EMPTY_PROFILE }),
  },
  {
    name: 'shotgun, clicks to claim by visitor',
    address: '/shotgun',
    now: OPENED,
    device: CLICKED,
    answers: openShotgun(LOOKED_UP),
  },
  {
    name: 'shotgun, clicks to claim',
    address: '/shotgun',
    now: OPENED,
    device: CLICKED,
    answers: openShotgun({ ...signedIn(), ...LOOKED_UP }),
  },
  {
    name: 'shotgun, claim refused',
    address: '/shotgun',
    now: OPENED,
    device: CLICKED,
    answers: openShotgun({
      ...signedIn(),
      ...LOOKED_UP,
      'POST /api/shotgun-requests/:id/claim': () => refuse(403, { error: 'claim-token-invalid' }),
    }),
    steps: [button('Réclamer mon dossard')],
    data: ['usual'],
  },
  {
    name: 'shotgun, clicks expired',
    address: '/shotgun',
    now: '2027-03-02T11:00:00.000Z',
    device: CLICKED,
    answers: openShotgun(LOOKED_UP),
    data: PRESENT,
  },
];

const paying = (registration: MyRegistration): Answers => ({
  ...currentEdition(buildEdition('setup')),
  ...signedIn(registration),
});

const PAYMENT_SCREENS: readonly WalkedScreen[] = [
  { name: 'payment, signed out', address: '/paiement', data: ['usual'] },
  { name: 'payment, none', address: '/paiement', answers: paying(null), data: ['usual'] },
  {
    name: 'payment, transfer unsigned',
    address: '/paiement',
    now: OPENED,
    answers: paying(HELD),
  },
  {
    name: 'payment, waiver tab',
    address: '/paiement',
    now: OPENED,
    answers: paying(HELD),
    steps: [tab('payment', 'waiver')],
    data: ['usual'],
  },
  {
    name: 'payment, transfer declared',
    address: '/paiement',
    now: OPENED,
    answers: paying({
      ...RELAY_CONFIRMED,
      status: 'holding',
      paymentStatus: 'declared',
      transferDeclaredAt: '2027-03-02T09:00:00.000Z',
      paymentInstructions: HELD.paymentInstructions,
      waiver: SIGNED_WAIVER,
    }),
  },
  {
    name: 'payment, declare refused',
    address: '/paiement',
    now: OPENED,
    answers: {
      ...paying(HELD),
      'POST /api/me/registration/transfer-declared': () =>
        refuse(409, { error: 'licence-required' }),
    },
    steps: [button('Virement envoyé')],
    data: PRESENT,
  },
  {
    name: 'payment, details pending',
    address: '/paiement',
    answers: paying({ ...HELD, paymentInstructions: null, waiver: SIGNED_WAIVER }),
    data: PRESENT,
  },
  {
    name: 'payment, waitlisted',
    address: '/paiement',
    answers: paying({
      ...HELD,
      status: 'waitlisted',
      waitlistPosition: 7,
      paymentInstructions: null,
    }),
    data: PRESENT,
  },
  {
    name: 'payment, confirmed',
    address: '/paiement',
    answers: paying(CONFIRMED),
    data: PRESENT,
  },
  {
    name: 'payment, expired',
    address: '/paiement',
    answers: paying({ ...HELD, status: 'expired', paymentInstructions: null }),
    data: ['usual'],
  },
  { name: 'confirmation, signed out', address: '/confirmation', data: ['usual'] },
  { name: 'confirmation, confirmed', address: '/confirmation', answers: paying(CONFIRMED) },
  {
    name: 'confirmation, relay unsigned',
    address: '/confirmation',
    answers: paying(RELAY_CONFIRMED),
    data: PRESENT,
  },
  {
    name: 'confirmation, pending',
    address: '/confirmation',
    answers: paying(HELD),
    data: ['usual'],
  },
  {
    name: 'confirmation, none',
    address: '/confirmation',
    answers: paying(null),
    data: ['usual'],
  },
  { name: 'receipt, signed out', address: '/recu', data: ['usual'] },
  { name: 'receipt', address: '/recu', answers: paying(CONFIRMED) },
  { name: 'receipt, none', address: '/recu', answers: paying(null), data: ['usual'] },
];

const TEAM_SCREENS: readonly WalkedScreen[] = [
  { name: 'team, signed out', address: '/equipe', data: ['usual'] },
  { name: 'team, with free seats', address: '/equipe', answers: paying(RELAY_CONFIRMED) },
  {
    name: 'team, complete',
    address: '/equipe',
    answers: paying({ ...RELAY_CONFIRMED, team: buildTeam(4) }),
    data: PRESENT,
  },
  { name: 'team, none', address: '/equipe', answers: paying(null), data: ['usual'] },
  { name: 'join, signed out', address: TEAM_ADDRESS, data: ['usual'] },
  {
    name: 'join, sign-in step',
    address: TEAM_ADDRESS,
    steps: [button('Se connecter')],
    data: ['usual'],
  },
  { name: 'join, free seat', address: TEAM_ADDRESS, answers: paying(null) },
  {
    name: 'join, without profile',
    address: TEAM_ADDRESS,
    answers: { ...paying(null), ...EMPTY_PROFILE },
  },
  { name: 'join, full', address: TEAM_ADDRESS, answers: { ...paying(null), ...team(4) } },
  { name: 'join, already registered', address: TEAM_ADDRESS, answers: paying(HELD) },
  {
    name: 'join, unknown code',
    isFailed: true,
    address: TEAM_ADDRESS,
    answers: {
      ...paying(null),
      'GET /api/teams/:code': () => refuse(404, { error: 'team-not-found' }),
    },
    data: ['usual'],
  },
];

const ACCOUNT_SCREENS: readonly WalkedScreen[] = [
  { name: 'account, signed out', address: '/compte', data: ['usual'] },
  {
    name: 'account, sign-up',
    address: '/compte',
    steps: [button('Créer un compte')],
    data: ['usual'],
  },
  {
    name: 'account, forgotten password',
    address: '/compte',
    steps: [button('Mot de passe oublié ?')],
    data: ['usual'],
  },
  {
    name: 'account, reset link sent',
    address: '/compte',
    answers: { 'POST /api/auth/password/reset-request': () => ({ ok: true }) },
    steps: [
      button('Mot de passe oublié ?'),
      { field: 'input[type=email]', text: 'ada.lovelace@example.fr' },
      button('Envoyer le lien'),
    ],
    data: ['usual'],
  },
  {
    name: 'account, wrong password',
    address: '/compte',
    answers: {
      'POST /api/auth/password/sign-in': () => refuse(401, { reason: 'too-many-attempts' }),
    },
    steps: [
      { field: '#password-sign-in-email', text: 'ada.lovelace@example.fr' },
      { field: '#password-sign-in-password', text: 'motdepasse' },
      '[data-testid=password-sign-in-submit]',
    ],
    data: ['usual'],
  },
  {
    name: 'account, password change required',
    address: '/compte',
    answers: {
      'POST /api/auth/password/sign-in': () => refuse(403, { reason: 'password-change-required' }),
    },
    steps: [
      { field: '#password-sign-in-email', text: 'ada.lovelace@example.fr' },
      { field: '#password-sign-in-password', text: 'motdepasse' },
      '[data-testid=password-sign-in-submit]',
    ],
    data: ['usual'],
  },
  { name: 'account, new password', address: '/compte?reset=token', data: ['usual'] },
  { name: 'account, not registered', address: '/compte', answers: signedIn() },
  { name: 'account, registration', address: '/compte', answers: signedIn(RELAY_CONFIRMED) },
  {
    name: 'account, menu',
    address: '/compte',
    answers: signedIn(RELAY_CONFIRMED),
    steps: [tab('account', 'account')],
    data: PRESENT,
  },
  {
    name: 'account, organiser',
    address: '/compte',
    answers: answerAccount(ORGANISER),
    data: PRESENT,
  },
];

const ARCHIVE_SCREENS: readonly WalkedScreen[] = [
  { name: 'archives', address: '/archives' },
  {
    name: 'archived race',
    address: `/archives/${ARCHIVE_SLUG}`,
    answers: standings(FINAL_STANDINGS),
    sheets: COURSE_SHEETS,
  },
  {
    name: 'archived race, runners',
    address: `/archives/${ARCHIVE_SLUG}`,
    answers: standings(FINAL_STANDINGS),
    steps: [tab('live', 'list')],
  },
  {
    name: 'archived race, relays',
    address: `/archives/${ARCHIVE_SLUG}`,
    answers: standings(FINAL_STANDINGS),
    steps: [tab('live', 'list'), button('Relais')],
    data: PRESENT,
  },
  {
    name: 'archived race, feed',
    address: `/archives/${ARCHIVE_SLUG}`,
    answers: standings(FINAL_STANDINGS),
    steps: [tab('live', 'feed')],
  },
  {
    name: 'archived race, not archived',
    isFailed: true,
    address: `/archives/${EDITION_SLUG}`,
    data: ['usual'],
  },
  {
    name: 'archived race, server unreachable',
    isFailed: true,
    address: `/archives/${EMPTY_SLUG}`,
    answers: { 'GET /api/standings/:editionSlug': () => refuse(500) },
    data: ['usual'],
  },
  { name: 'runner, live', address: `/r/${RUNNER_SLUG}`, now: RACING, device: FOLLOWING },
  { name: 'runner, out', address: `/r/${OUT_SLUG}`, now: RACING },
  {
    name: 'runner, archived',
    address: `/r/${ARCHIVE_SLUG}/${RUNNER_SLUG}`,
    answers: {
      ...standings(FINAL_STANDINGS),
      'GET /api/editions/:editionSlug/runners/:runnerSlug/punches': () => ARCHIVED_PUNCHES,
    },
  },
  {
    name: 'runner, unknown',
    isFailed: true,
    address: '/r/personne',
    answers: {
      'GET /api/editions/:editionSlug/runners/:runnerSlug': () =>
        refuse(404, { error: 'runner-not-found' }),
    },
    data: ['usual'],
  },
  { name: 'waiver', address: '/reglement', data: ['usual'] },
  { name: 'privacy', address: '/confidentialite', data: ['usual'] },
  { name: 'not found', isFailed: true, address: '/nulle-part', data: ['usual'] },
];

const organiser = (edition: Edition | null): Answers => ({
  ...currentEdition(edition),
  ...answerAccount(ORGANISER),
});
const RACING_ORGANISER = organiser(buildEdition('live'));
const PREPARING_ORGANISER = organiser(buildEdition('setup'));
const adminTab = (name: string): string => `css=main nav button:text-is("${name}")`;
const EVERY_RUNNER_OUT = standings({
  ...STANDINGS,
  ranked: STANDINGS.ranked.map((entry) => ({
    ...entry,
    status: { kind: 'dnf', outAtLoop: 2, reason: 'late' },
  })),
  relayRanked: [],
});

function admin(
  name: string,
  steps: readonly WalkStep[],
  rest: Partial<WalkedScreen> = {},
): WalkedScreen {
  return {
    name: `admin, ${name}`,
    address: '/admin',
    now: RACING,
    answers: RACING_ORGANISER,
    steps,
    ...rest,
  };
}

const CORRECTION_TOGGLE = 'css=main li button:has-text("boucle") >> nth=0';

const ADMIN_SCREENS: readonly WalkedScreen[] = [
  { name: 'admin, signed out', address: '/admin', data: ['usual'] },
  {
    name: 'admin, not organiser',
    address: '/admin',
    answers: answerAccount(ACCOUNT),
    data: ['usual'],
  },
  admin('punch', []),
  admin(
    'punch station',
    [
      {
        run: "const select = document.querySelector('#punch-place'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'ravito'); select.dispatchEvent(new Event('change', { bubbles: true }))",
      },
    ],
    {
      data: PRESENT,
    },
  ),
  admin('punched', [buttonLike('^Pointer .*Camille')], {
    answers: {
      ...RACING_ORGANISER,
      'POST /api/admin/punches': () => ({ punch: { id: 'punch-new' } }),
    },
    data: PRESENT,
  }),
  admin('punch refused', [buttonLike('^Pointer .*Camille')], {
    answers: {
      ...RACING_ORGANISER,
      'POST /api/admin/punches': () => refuse(409, { error: 'already-punched-this-loop' }),
    },
    data: PRESENT,
  }),
  admin('keypad', [button('Clavier'), button('Chiffre 3')]),
  admin('keypad punched', [button('Clavier'), button('Chiffre 3'), button('Pointer')], {
    answers: {
      ...RACING_ORGANISER,
      'POST /api/admin/punches': () => ({ punch: { id: 'punch-new' } }),
    },
    data: PRESENT,
  }),
  admin('punch, race over', [adminTab('Pointage')], {
    now: '2027-09-19T09:25:00.000Z',
    data: ['usual'],
  }),
  admin('finish prompt', [], {
    answers: { ...RACING_ORGANISER, ...EVERY_RUNNER_OUT },
  }),
  admin('runners', [adminTab('Coureurs')]),
  admin('add runner', [adminTab('Coureurs'), 'css=main [role=group] button:text-is("Ajouter")'], {
    data: ['usual'],
  }),
  admin('dnf pending', [adminTab('DNF')]),
  admin('dnf out', [adminTab('DNF'), buttonLike('^DNF · ')]),
  admin('dnf in race', [adminTab('DNF'), buttonLike('^En course · ')]),
  admin('corrections', [adminTab('Corrections')]),
  admin('correction open', [adminTab('Corrections'), CORRECTION_TOGGLE], { data: WITH_ROWS }),
  admin('registrations', [adminTab('Inscrits')]),
  admin('registrations password', [adminTab('Inscrits'), button('Mot de passe')], {
    data: ['usual'],
  }),
  admin('registrations reset', [adminTab('Inscrits')], {
    data: PRESENT,
    sheets: [dialogOf('new password', button('Nouveau mot de passe'))],
  }),
  admin('registrations without edition', [adminTab('Inscrits')], {
    answers: organiser(null),
    data: ['usual'],
  }),
  admin('config shotgun', [adminTab('Inscriptions')], {
    sheets: [
      { name: 'calendar', steps: ['css=main form button[aria-haspopup=dialog]'], data: ['usual'] },
    ],
  }),
  admin('config payment', [adminTab('Inscriptions'), tab('config', 'payment')]),
  admin('config stations', [adminTab('Inscriptions'), tab('config', 'stations')]),
  admin('config organisers', [adminTab('Inscriptions'), tab('config', 'organisers')]),
  admin('config refused', [adminTab('Inscriptions'), button('Enregistrer')], {
    answers: {
      ...RACING_ORGANISER,
      'PUT /api/admin/editions/:slug/settings': () => refuse(500),
    },
    data: PRESENT,
  }),
  admin('setup, race started', [adminTab('Configuration')]),
  admin('setup, race over', [adminTab('Configuration')], {
    answers: { ...organiser(buildEdition('finished')), ...standings(FINAL_STANDINGS) },
  }),
  admin('setup, edit', [adminTab('Configuration')], {
    answers: PREPARING_ORGANISER,
    sheets: [
      {
        name: 'calendar',
        steps: ['css=main form button[aria-haspopup=dialog] >> nth=0'],
        data: ['usual'],
      },
    ],
  }),
  admin('setup, new edition', [adminTab('Configuration'), button('Nouvelle édition')], {
    answers: PREPARING_ORGANISER,
    data: ['usual'],
  }),
  admin('setup, first edition', [adminTab('Configuration')], {
    answers: organiser(null),
    data: ['usual'],
  }),
  admin('no edition', [adminTab('Pointage')], { answers: organiser(null), data: ['usual'] }),
];

export const screenWalk: ScreenWalk = {
  now: RACING,
  screens: [
    ...HOME_SCREENS,
    ...LIVE_SCREENS,
    ...PUNCH_SCREENS,
    ...SHOTGUN_SCREENS,
    ...PAYMENT_SCREENS,
    ...TEAM_SCREENS,
    ...ACCOUNT_SCREENS,
    ...ARCHIVE_SCREENS,
    ...ADMIN_SCREENS,
  ],
  routes: {
    ...Object.fromEntries(Object.keys(ROUTE_BY_PATH).map((path) => [path, path])),
    ...({
      spectator: 'live, spectator address',
      admin: 'admin, runners',
      archives: 'archives',
      'archived-race': 'archived race',
      account: 'account, signed out',
      shotgun: 'shotgun, visitor',
      payment: 'payment, transfer unsigned',
      confirmation: 'confirmation, confirmed',
      receipt: 'receipt',
      team: 'team, complete',
      'team-join': 'join, free seat',
      waiver: 'waiver',
      privacy: 'privacy',
      runner: 'runner, live',
      'not-found': 'not found',
    } satisfies Record<RouteName, string>),
  },
  leftOut: [],
  answers: ANSWERS,
  longestTexts: {
    displayName: MAXIMUM_RUNNER_NAME_LENGTH,
    currentRunnerName: MAXIMUM_DISPLAY_NAME_LENGTH,
    name: Math.max(MAXIMUM_TEAM_NAME_LENGTH, MAXIMUM_STATION_NAME_LENGTH),
    teamName: MAXIMUM_TEAM_NAME_LENGTH,
    email: MAXIMUM_EMAIL_LENGTH,
    organiserEmails: MAXIMUM_EMAIL_LENGTH,
    emergencyContactName: MAXIMUM_CONTACT_NAME_LENGTH,
    licenceOrPpsNumber: MAXIMUM_LICENCE_LENGTH,
    weroHandle: MAXIMUM_WERO_HANDLE_LENGTH,
    'GET /api/editions/current displayName': MAXIMUM_EDITION_NAME_LENGTH,
    'GET /api/auth/me displayName': MAXIMUM_DISPLAY_NAME_LENGTH,
    'GET /api/me/profile displayName': MAXIMUM_DISPLAY_NAME_LENGTH,
    'GET /api/teams/:code displayName': MAXIMUM_DISPLAY_NAME_LENGTH,
    'GET /api/me/registration displayName': MAXIMUM_DISPLAY_NAME_LENGTH,
    'GET /api/admin/registrations displayName': MAXIMUM_DISPLAY_NAME_LENGTH,
  },
  wrongScreens: [
    '404 Not Found',
    fr.spectator['server-unreachable'],
    fr['runner-profile']['not-found'],
    fr['archived-race']['not-archived'],
    fr['not-found'].message,
    fr.team['join-not-found'],
    fr.waiver.unavailable,
  ].map((text) => `text=${text}`),
};
