// @FollowsBlueprint test-screen-walk
import { MAXIMUM_DISPLAY_NAME_LENGTH, MAXIMUM_EMAIL_LENGTH } from '@domain/account-limits.core';
import { MAXIMUM_EDITION_NAME_LENGTH } from '@domain/edition-limits.core';
import {
  MAXIMUM_CONTACT_NAME_LENGTH,
  MAXIMUM_LICENCE_LENGTH,
  MAXIMUM_TEAM_NAME_LENGTH,
  MAXIMUM_STATION_NAME_LENGTH,
  MAXIMUM_WERO_HANDLE_LENGTH,
} from '@domain/registration-limits.core';
import { MAXIMUM_RUNNER_NAME_LENGTH } from '@domain/runner-limits.core';
import { z } from 'zod';
import {
  screen,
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
  PUNCHED_BY_ORGANISER,
  PUNCHED_BY_RUNNER,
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
  PROFILE_TO_FILL,
  RELAY_CONFIRMED,
  SETTINGS,
  SIGNED_WAIVER,
  UNCLAIMED_REQUEST,
  WAIVER,
} from './registration.fixture';

type Me = Answer<Api['auth']['me']['$get']>;
type MyRegistration = Answer<Api['me']['registration']['$get']>['registration'];
type Settings = Answer<Api['editions'][':slug']['registration']['$get']>['registration'];

const signedInRead = z.object({ account: z.object({}) });

const RACING = '2027-09-18T09:25:00.000Z';
const BEFORE_OPENING = '2027-03-01T10:00:00.000Z';
const OPENED = '2027-03-02T10:00:00.000Z';
const DEVICE_ID = '11111111-1111-4111-8111-111111111111';
const WITH_ROWS = ['usual', 'extreme'] as const;
const PRESENT = ['usual', 'extreme'] as const;
const TEAM_ADDRESS = '/e/ABCD';

const button = (name: string): string => `role=button[name="${name}"]`;
const buttonLike = (name: string): string => `role=button[name=/${name}/]`;
const press = (selector: string): WalkStep => ({ press: selector });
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
const TIED = standings({
  ...STANDINGS,
  ranked: RANKED.map((entry) => ({ ...entry, rank: 'ex-aequo' })),
});
const IN_ENGLISH = button('Passer le site en anglais');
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

const live = (name: string, rest: Partial<WalkedScreen>): WalkedScreen => ({
  name: `live, ${name}`,
  address: '/',
  now: RACING,
  isLive: true,
  ...rest,
});

const FIRST_READ_NOTE = '[data-first-read-failed]';
const RETRIED: WalkStep = { run: 'new Promise((resolve) => setTimeout(resolve, 1600))' };
const failedScreen = (
  name: string,
  address: string,
  path: string,
  rest: Partial<WalkedScreen> = {},
): WalkedScreen => ({
  name: `${name}, first reading failed`,
  address,
  steps: [RETRIED],
  shows: FIRST_READ_NOTE,
  data: ['usual'],
  isFailed: true,
  ...rest,
  answers: { ...rest.answers, [`GET /api/${path}`]: () => refuse(500) },
});

const HOME_SCREENS: readonly WalkedScreen[] = [
  screen('home, no edition', '/', {
    answers: currentEdition(null),
    shows: 'text=Aucune édition annoncée',
  }),
  screen('home, opening unscheduled', '/', {
    now: BEFORE_OPENING,
    answers: { ...currentEdition(buildEdition('setup')), ...settings({ shotgunOpensAt: null }) },
  }),
  screen('home, before opening', '/', {
    now: BEFORE_OPENING,
    answers: currentEdition(buildEdition('setup')),
    sheets: [
      {
        name: 'privacy',
        steps: ['role=link[name="Confidentialité"]'],
        data: ['usual'],
      },
    ],
  }),
  screen('home, course', '/', {
    now: BEFORE_OPENING,
    answers: currentEdition(buildEdition('setup')),
    steps: [tab('home', 'course')],
    sheets: COURSE_SHEETS,
  }),
  screen('home, course profile', '/', {
    now: BEFORE_OPENING,
    answers: currentEdition(buildEdition('setup')),
    steps: [tab('home', 'course'), courseView('Dénivelé')],
  }),
  screen('home, shotgun open', '/', {
    now: OPENED,
    answers: currentEdition(buildEdition('setup')),
  }),
  screen('home, full', '/', {
    now: OPENED,
    answers: {
      ...currentEdition(buildEdition('setup')),
      ...settings({ soloSeatsLeft: 0, relaySeatsLeft: 0 }),
    },
  }),
  screen('home, organiser', '/', {
    now: BEFORE_OPENING,
    answers: { ...currentEdition(buildEdition('setup')), ...answerAccount(ORGANISER) },
  }),
];

const PUNCH_BUTTON = button('Pointer ma boucle');
const CONFIRM_PUNCH = '[data-testid=self-punch-confirm]';
const runnerAt = (runnerSlug: string, registration = CONFIRMED): Answers =>
  signedIn({ ...registration, runnerSlug });
const punched = (answer: unknown): Answers => ({ 'POST /api/self-punches': () => answer });

const PUNCH_SCREENS: readonly WalkedScreen[] = [
  live('runner', {
    answers: runnerAt(RUNNER_SLUG),
    sheets: [
      dialogOf('punch', PUNCH_BUTTON),
      {
        name: 'punch sent',
        data: WITH_ROWS,
        steps: [PUNCH_BUTTON, CONFIRM_PUNCH],
        answers: punched(PUNCHED_BY_RUNNER),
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
          {
            run: "const ask = window.fetch; window.fetch = (...asked) => new Request(...asked).method === 'POST' ? Promise.reject(new TypeError('offline')) : ask(...asked)",
          },
          CONFIRM_PUNCH,
        ],
      },
    ],
  }),
  screen('live, runner already punched', '/', {
    isLive: true,
    now: '2027-09-18T08:25:00.000Z',
    answers: runnerAt(RUNNER_SLUG),
    sheets: [dialogOf('punch', PUNCH_BUTTON)],
  }),
  live('punch refused after its dialog closed', {
    answers: { ...runnerAt(RUNNER_SLUG), ...punched(refuse(400, { error: 'not-your-bib' })) },
    steps: [PUNCH_BUTTON, CONFIRM_PUNCH, button(fr.common.action.close)],
    shows: 'css=main [role=alert]',
    data: PRESENT,
  }),
  live('runner out', { answers: runnerAt(OUT_SLUG), sheets: [dialogOf('punch', PUNCH_BUTTON)] }),
  live('relay runner', {
    answers: runnerAt(RUNNER_SLUG, { ...RELAY_CONFIRMED, team: buildTeam(4) }),
    sheets: [dialogOf('punch', PUNCH_BUTTON)],
  }),
];

const FOLLOW_REFUSED: Answers = { 'PUT /api/follows/:edition/:runner': () => refuse(500) };
const FREE_STAR = 'css=main li button[aria-pressed=false] >> nth=0';
const SHEET_STAR = 'css=dialog li button[aria-pressed=false] >> nth=0';

const LIVE_SCREENS: readonly WalkedScreen[] = [
  live('map', { device: FOLLOWING, sheets: COURSE_SHEETS }),
  screen('live, spectator address', '/spectator', {
    now: RACING,
    isLive: true,
    data: ['usual'],
  }),
  live('profile', { steps: [courseView('Dénivelé')] }),
  live('runner card', { steps: [courseView('Coureur')] }),
  live('runners', {
    device: FOLLOWING,
    steps: [tab('live', 'list')],
    sheets: [dialogOf('follow', button('Suivre un coureur'))],
  }),
  live('runners, follow refused', {
    answers: FOLLOW_REFUSED,
    steps: [tab('live', 'list'), FREE_STAR],
    data: PRESENT,
    sheets: [{ ...dialogOf('follow', button('Suivre un coureur'), SHEET_STAR), data: PRESENT }],
  }),
  live('runners tied, in English', { answers: TIED, steps: [IN_ENGLISH, tab('live', 'list')] }),
  live('relays', {
    device: FOLLOWING,
    steps: [tab('live', 'list'), button('Relais')],
    data: PRESENT,
  }),
  live('feed', { device: FOLLOWING, steps: [tab('live', 'feed')] }),
  live('corrected', {
    answers: standings(STANDINGS, '2027-09-18T09:24:30.000Z'),
    shows: '[role=status]',
    data: PRESENT,
  }),
  live('organiser', { answers: answerAccount(ORGANISER), data: PRESENT }),
  screen('live, race over', '/', {
    isLive: true,
    now: '2027-09-19T09:25:00.000Z',
    answers: { ...currentEdition(buildEdition('finished')), ...standings(FINAL_STANDINGS) },
  }),
];

const openShotgun = (registration: Answers = {}): Answers => ({
  ...currentEdition(buildEdition('setup')),
  ...registration,
});
const RELAY_CHOICE = buttonLike('^Relais');
const TEAM_NAME_FIELD: WalkStep = { field: '#shotgun-team-name', text: 'Les Marmottes' };
const EMPTY_PROFILE: Answers = { 'GET /api/me/profile': () => PROFILE_TO_FILL };

const shotgun = (name: string, rest: Partial<WalkedScreen>): WalkedScreen => ({
  name: `shotgun, ${name}`,
  address: '/shotgun',
  now: OPENED,
  ...rest,
});

const SHOTGUN_SCREENS: readonly WalkedScreen[] = [
  shotgun('no edition', { answers: currentEdition(null), data: ['usual'] }),
  shotgun('before opening', { isLive: true, now: BEFORE_OPENING, answers: openShotgun() }),
  shotgun('visitor', { answers: openShotgun() }),
  shotgun('visitor relay', { answers: openShotgun(), steps: [RELAY_CHOICE] }),
  shotgun('visitor refused', {
    answers: openShotgun({
      'POST /api/shotgun-requests': () => refuse(409, { error: 'shotgun-not-open' }),
    }),
    steps: [buttonLike('^Mon dossard')],
  }),
  shotgun('visitor full relay', {
    answers: openShotgun(settings({ relaySeatsLeft: 0 })),
    steps: [RELAY_CHOICE],
  }),
  shotgun('visitor all full', {
    answers: openShotgun(settings({ soloSeatsLeft: 0, relaySeatsLeft: 0 })),
  }),
  shotgun('sign-in step', { answers: openShotgun(), steps: [button('Se connecter')] }),
  shotgun('signed in', { answers: openShotgun(signedIn()), steps: [RELAY_CHOICE] }),
  shotgun('signed in details', {
    answers: openShotgun(signedIn()),
    steps: [RELAY_CHOICE, tab('shotgun', 'details'), TEAM_NAME_FIELD],
  }),
  shotgun('signed in without profile', {
    answers: openShotgun({ ...signedIn(), ...EMPTY_PROFILE }),
    data: ['usual'],
  }),
  shotgun('details empty', {
    answers: openShotgun({ ...signedIn(), ...EMPTY_PROFILE }),
    steps: [tab('shotgun', 'details')],
    data: ['usual'],
  }),
  shotgun('already registered', { answers: openShotgun(signedIn(HELD)) }),
  shotgun('profile to complete', { answers: openShotgun({ ...signedIn(HELD), ...EMPTY_PROFILE }) }),
  shotgun('clicks to claim by visitor', {
    isLive: true,
    device: CLICKED,
    answers: openShotgun(LOOKED_UP),
    data: WITH_ROWS,
  }),
  shotgun('clicks to claim', {
    isLive: true,
    data: WITH_ROWS,
    device: CLICKED,
    answers: openShotgun({ ...signedIn(), ...LOOKED_UP }),
  }),
  shotgun('claim refused', {
    device: CLICKED,
    answers: openShotgun({
      ...signedIn(),
      ...LOOKED_UP,
      'POST /api/shotgun-requests/:id/claim': () => refuse(403, { error: 'claim-token-invalid' }),
    }),
    steps: [button('Réclamer mon dossard')],
    data: ['usual'],
  }),
  shotgun('clicks expired', {
    isLive: true,
    now: '2027-03-02T11:00:00.000Z',
    device: CLICKED,
    answers: openShotgun(LOOKED_UP),
    data: PRESENT,
  }),
];

const paying = (registration: MyRegistration): Answers => ({
  ...currentEdition(buildEdition('setup')),
  ...signedIn(registration),
});

const payment = (name: string, rest: Partial<WalkedScreen>): WalkedScreen => ({
  name: `payment, ${name}`,
  address: '/paiement',
  ...rest,
});

const PAYMENT_SCREENS: readonly WalkedScreen[] = [
  { name: 'payment, signed out', address: '/paiement', data: ['usual'] },
  { name: 'payment, none', address: '/paiement', answers: paying(null), data: ['usual'] },
  payment('transfer unsigned', { now: OPENED, answers: paying(HELD) }),
  payment('waiver tab', {
    now: OPENED,
    answers: paying(HELD),
    steps: [tab('payment', 'waiver')],
    data: ['usual'],
  }),
  payment('transfer declared', {
    now: OPENED,
    answers: paying({
      ...RELAY_CONFIRMED,
      status: 'holding',
      paymentStatus: 'declared',
      transferDeclaredAt: '2027-03-02T09:00:00.000Z',
      paymentInstructions: HELD.paymentInstructions,
      waiver: SIGNED_WAIVER,
    }),
  }),
  payment('declare refused', {
    now: OPENED,
    answers: {
      ...paying(HELD),
      'POST /api/me/registration/transfer-declared': () =>
        refuse(409, { error: 'licence-required' }),
    },
    steps: [button('Virement envoyé')],
    data: PRESENT,
  }),
  payment('details pending', {
    answers: paying({ ...HELD, paymentInstructions: null, waiver: SIGNED_WAIVER }),
    data: PRESENT,
  }),
  payment('waitlisted', {
    answers: paying({
      ...HELD,
      status: 'waitlisted',
      waitlistPosition: 7,
      paymentInstructions: null,
    }),
    data: PRESENT,
  }),
  payment('confirmed', { answers: paying(CONFIRMED), data: PRESENT }),
  payment('expired', {
    answers: paying({ ...HELD, status: 'expired', paymentInstructions: null }),
    data: ['usual'],
  }),
  { name: 'confirmation, signed out', address: '/confirmation', data: ['usual'] },
  { name: 'confirmation, confirmed', address: '/confirmation', answers: paying(CONFIRMED) },
  screen('confirmation, relay unsigned', '/confirmation', {
    answers: paying(RELAY_CONFIRMED),
    data: PRESENT,
  }),
  screen('confirmation, pending', '/confirmation', { answers: paying(HELD), data: ['usual'] }),
  screen('confirmation, none', '/confirmation', { answers: paying(null), data: ['usual'] }),
  { name: 'receipt, signed out', address: '/recu', data: ['usual'] },
  { name: 'receipt', address: '/recu', answers: paying(CONFIRMED) },
  { name: 'receipt, none', address: '/recu', answers: paying(null), data: ['usual'] },
];

const TEAM_SCREENS: readonly WalkedScreen[] = [
  { name: 'team, signed out', address: '/equipe', data: ['usual'] },
  { name: 'team, with free seats', address: '/equipe', answers: paying(RELAY_CONFIRMED) },
  screen('team, complete', '/equipe', {
    answers: paying({ ...RELAY_CONFIRMED, team: buildTeam(4) }),
    data: PRESENT,
  }),
  { name: 'team, none', address: '/equipe', answers: paying(null), data: ['usual'] },
  { name: 'join, signed out', address: TEAM_ADDRESS, data: ['usual'] },
  screen('join, sign-in step', TEAM_ADDRESS, { steps: [button('Se connecter')], data: ['usual'] }),
  { name: 'join, free seat', address: TEAM_ADDRESS, answers: paying(null) },
  screen('join, without profile', TEAM_ADDRESS, { answers: { ...paying(null), ...EMPTY_PROFILE } }),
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
  screen('account, sign-up', '/compte', { steps: [button('Créer un compte')], data: ['usual'] }),
  screen('account, forgotten password', '/compte', {
    steps: [button('Mot de passe oublié ?')],
    data: ['usual'],
  }),
  screen('account, reset link sent', '/compte', {
    answers: { 'POST /api/auth/password/reset-request': () => ({ ok: true }) },
    steps: [
      button('Mot de passe oublié ?'),
      { field: 'input[type=email]', text: 'ada.lovelace@example.fr' },
      button('Envoyer le lien'),
    ],
    data: ['usual'],
  }),
  screen('account, wrong password', '/compte', {
    answers: {
      'POST /api/auth/password/sign-in': () => refuse(401, { reason: 'too-many-attempts' }),
    },
    steps: [
      { field: '#password-sign-in-email', text: 'ada.lovelace@example.fr' },
      { field: '#password-sign-in-password', text: 'motdepasse' },
      '[data-testid=password-sign-in-submit]',
    ],
    data: ['usual'],
  }),
  screen('account, password change required', '/compte', {
    answers: {
      'POST /api/auth/password/sign-in': () => refuse(403, { reason: 'password-change-required' }),
    },
    steps: [
      { field: '#password-sign-in-email', text: 'ada.lovelace@example.fr' },
      { field: '#password-sign-in-password', text: 'motdepasse' },
      '[data-testid=password-sign-in-submit]',
    ],
    data: ['usual'],
  }),
  { name: 'account, new password', address: '/compte?reset=token', data: ['usual'] },
  { name: 'account, not registered', address: '/compte', answers: signedIn() },
  { name: 'account, registration', address: '/compte', answers: signedIn(RELAY_CONFIRMED) },
  screen('account, menu', '/compte', {
    answers: signedIn(RELAY_CONFIRMED),
    steps: [tab('account', 'account')],
    data: PRESENT,
  }),
  screen('account, organiser', '/compte', { answers: answerAccount(ORGANISER), data: PRESENT }),
];

const ARCHIVE_SCREENS: readonly WalkedScreen[] = [
  { name: 'archives', address: '/archives' },
  screen('archived race', `/archives/${ARCHIVE_SLUG}`, {
    answers: standings(FINAL_STANDINGS),
    sheets: COURSE_SHEETS,
  }),
  screen('archived race, runners', `/archives/${ARCHIVE_SLUG}`, {
    answers: standings(FINAL_STANDINGS),
    steps: [tab('live', 'list')],
  }),
  screen('archived race, relays', `/archives/${ARCHIVE_SLUG}`, {
    answers: standings(FINAL_STANDINGS),
    steps: [tab('live', 'list'), button('Relais')],
    data: PRESENT,
  }),
  screen('archived race, feed', `/archives/${ARCHIVE_SLUG}`, {
    answers: standings(FINAL_STANDINGS),
    steps: [tab('live', 'feed')],
  }),
  {
    name: 'archived race, not archived',
    isFailed: true,
    address: `/archives/${EDITION_SLUG}`,
    data: ['usual'],
  },
  failedScreen('archived race', `/archives/${EMPTY_SLUG}`, 'standings/:editionSlug'),
  screen('runner, live', `/r/${RUNNER_SLUG}`, { isLive: true, now: RACING, device: FOLLOWING }),
  screen('runner, follow refused', `/r/${RUNNER_SLUG}`, {
    isLive: true,
    now: RACING,
    answers: FOLLOW_REFUSED,
    steps: ['css=main header button[aria-pressed=false]'],
    shows: 'css=main header [role=alert]',
    data: PRESENT,
  }),
  screen('runner, out', `/r/${OUT_SLUG}`, { isLive: true, now: RACING }),
  screen('runner, out and tied, in English', `/r/${OUT_SLUG}`, {
    isLive: true,
    now: RACING,
    answers: TIED,
    steps: [IN_ENGLISH],
  }),
  screen('runner, archived', `/r/${ARCHIVE_SLUG}/${RUNNER_SLUG}`, {
    answers: {
      ...standings(FINAL_STANDINGS),
      'GET /api/editions/:editionSlug/runners/:runnerSlug/punches': () => ARCHIVED_PUNCHES,
    },
  }),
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

const PUBLIC_ADDRESSES = [
  '/reglement',
  '/confidentialite',
  '/archives',
  `/archives/${ARCHIVE_SLUG}`,
  `/r/${ARCHIVE_SLUG}/${RUNNER_SLUG}`,
] as const;
const MEMBER_SCREENS: readonly WalkedScreen[] = [
  screen('home, opened by a member, not measured', '/', {
    now: BEFORE_OPENING,
    answers: currentEdition(buildEdition('setup')),
    isOpenedByMember: true,
    conditions: [],
  }),
  ...PUBLIC_ADDRESSES.map((address) =>
    screen(`${address}, opened by a member, not measured`, address, {
      answers: standings(FINAL_STANDINGS),
      isOpenedByMember: true,
      conditions: [],
    }),
  ),
];

const organiser = (edition: Edition | null): Answers => ({
  ...currentEdition(edition),
  ...answerAccount(ORGANISER),
});
const RACING_ORGANISER = organiser(buildEdition('live'));
const LONGEST_EMAIL = `${'w'.repeat(64)}@${`${'w'.repeat(60)}.`.repeat(3)}example`.slice(
  0,
  MAXIMUM_EMAIL_LENGTH,
);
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
    isLive: true,
    answers: RACING_ORGANISER,
    steps,
    ...rest,
  };
}

const REFUSED = 'css=main [role=alert]';
const CORRECTION_TOGGLE = 'css=main li button:has-text("boucle") >> nth=0';

const PREPARING = currentEdition(buildEdition('setup'));
const FAILED_SCREENS: readonly WalkedScreen[] = [
  failedScreen('home', '/', 'editions/current'),
  failedScreen('home, settings', '/', 'editions/:slug/registration', {
    now: BEFORE_OPENING,
    answers: PREPARING,
  }),
  failedScreen('live, standings', '/', 'standings/:editionSlug', { now: RACING }),
  failedScreen('live, standings of a runner', '/', 'standings/:editionSlug', {
    now: RACING,
    steps: [courseView('Coureur'), RETRIED],
  }),
  failedScreen('live, passages', '/', 'editions/:editionSlug/passages', {
    now: RACING,
    device: FOLLOWING,
  }),
  failedScreen('live, passages of a runner', '/', 'editions/:editionSlug/passages', {
    now: RACING,
    answers: runnerAt(RUNNER_SLUG),
  }),
  failedScreen('account', '/compte', 'auth/me'),
  failedScreen('account, in English', '/compte', 'auth/me', { steps: [IN_ENGLISH, RETRIED] }),
  failedScreen('account, configuration', '/compte', 'auth/config'),
  failedScreen('account, registration', '/compte', 'me/registration', { answers: signedIn() }),
  failedScreen('admin', '/admin', 'auth/me'),
  failedScreen('admin, standings', '/admin', 'standings/:editionSlug', {
    now: RACING,
    answers: RACING_ORGANISER,
  }),
  failedScreen('admin, passages', '/admin', 'editions/:editionSlug/passages', {
    now: RACING,
    answers: RACING_ORGANISER,
  }),
  failedScreen('admin, registrations', '/admin', 'admin/registrations', {
    now: RACING,
    answers: RACING_ORGANISER,
    steps: [adminTab('Inscrits'), RETRIED],
  }),
  failedScreen('shotgun, account', '/shotgun', 'auth/me', { now: OPENED, answers: openShotgun() }),
  failedScreen('shotgun, edition', '/shotgun', 'editions/current', { now: OPENED }),
  failedScreen('shotgun, registration', '/shotgun', 'me/registration', {
    now: OPENED,
    answers: openShotgun(signedIn()),
  }),
  failedScreen('payment', '/paiement', 'me/registration', { answers: paying(null) }),
  failedScreen('join', TEAM_ADDRESS, 'teams/:code', { answers: paying(null) }),
  failedScreen('archives', '/archives', 'editions'),
  failedScreen('archives, podium', '/archives', 'standings/:editionSlug/podium', {
    shows: button(fr.common.action.retry),
  }),
  failedScreen(
    'archived race, passages',
    `/archives/${ARCHIVE_SLUG}`,
    'editions/:editionSlug/passages',
    {
      answers: standings(FINAL_STANDINGS),
    },
  ),
  failedScreen('runner', `/r/${RUNNER_SLUG}`, 'editions/:editionSlug/runners/:runnerSlug', {
    now: RACING,
  }),
  failedScreen('runner, standings', `/r/${RUNNER_SLUG}`, 'standings/:editionSlug', { now: RACING }),
  failedScreen('waiver', '/reglement', 'waiver/current', { shows: button(fr.common.action.retry) }),
];

const ADMIN_SCREENS: readonly WalkedScreen[] = [
  { name: 'admin, signed out', address: '/admin', data: ['usual'] },
  screen('admin, not organiser', '/admin', { answers: answerAccount(ACCOUNT), data: ['usual'] }),
  admin('punch', []),
  admin('punch station', [{ select: '#punch-place', option: 'ravito' }], {
    data: PRESENT,
  }),
  admin('punched', [buttonLike('^Pointer .*Camille')], {
    answers: {
      ...RACING_ORGANISER,
      'POST /api/admin/punches': () => PUNCHED_BY_ORGANISER,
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
      'POST /api/admin/punches': () => PUNCHED_BY_ORGANISER,
    },
    data: PRESENT,
  }),
  admin('keypad refused', [button('Clavier'), button('Chiffre 3'), button('Pointer')], {
    answers: { ...RACING_ORGANISER, 'POST /api/admin/punches': () => refuse(500) },
    shows: REFUSED,
    data: PRESENT,
  }),
  admin(
    'punch station refused',
    [{ select: '#punch-place', option: 'ravito' }, 'css=main li button[data-tone] >> nth=0'],
    {
      answers: { ...RACING_ORGANISER, 'POST /api/admin/passages': () => refuse(500) },
      shows: REFUSED,
      data: PRESENT,
    },
  ),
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
  admin(
    'dnf refused',
    [
      adminTab('DNF'),
      `css=main li button:text-is("${fr.admin['did-not-finish']['confirm-action']}") >> nth=0`,
    ],
    {
      answers: { ...RACING_ORGANISER, 'POST /api/admin/dnfs': () => refuse(500) },
      shows: REFUSED,
      data: PRESENT,
    },
  ),
  admin('corrections', [adminTab('Corrections')]),
  admin('correction open', [adminTab('Corrections'), CORRECTION_TOGGLE], { data: WITH_ROWS }),
  admin(
    'correction refused',
    [
      adminTab('Corrections'),
      CORRECTION_TOGGLE,
      `css=main li li button:text-is("${fr.admin.corrections['void-action']}") >> nth=0`,
    ],
    {
      answers: { ...RACING_ORGANISER, 'DELETE /api/admin/punches/:id': () => refuse(500) },
      shows: REFUSED,
      data: PRESENT,
    },
  ),
  admin('registrations', [adminTab('Inscrits')]),
  admin(
    'registrations refused',
    [adminTab('Inscrits'), 'css=main li button:text-is("Payé") >> nth=0'],
    {
      answers: {
        ...RACING_ORGANISER,
        'POST /api/admin/registrations/:id/paid': () => refuse(409, { error: 'price-unset' }),
      },
      data: PRESENT,
    },
  ),
  admin('registrations password', [adminTab('Inscrits'), button('Mot de passe')], {
    data: ['usual'],
  }),
  admin(
    'registrations password refused',
    [
      adminTab('Inscrits'),
      button('Mot de passe'),
      { field: 'main input[type=email]', text: LONGEST_EMAIL },
      { field: 'main input:not([type=email])', text: 'motdepasse-provisoire' },
      button('Définir'),
    ],
    {
      shows: 'role=alert',
      data: ['usual'],
      answers: {
        ...RACING_ORGANISER,
        'POST /api/admin/password-accounts/reset': () => refuse(500),
      },
    },
  ),
  admin('registrations reset', [adminTab('Inscrits')], {
    data: PRESENT,
    sheets: [dialogOf('new password', button('Nouveau mot de passe'))],
  }),
  admin('registrations without edition', [adminTab('Inscrits')], {
    answers: organiser(null),
    isLive: false,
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
    isLive: false,
    data: ['usual'],
  }),
  admin('no edition', [adminTab('Pointage')], {
    answers: organiser(null),
    isLive: false,
    data: ['usual'],
  }),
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
    ...MEMBER_SCREENS,
    ...ADMIN_SCREENS,
    ...FAILED_SCREENS,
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
  member: {
    answers: signedIn(CONFIRMED),
    query: ['auth', 'me'],
    isSignedIn: (read) => signedInRead.safeParse(read).success,
  },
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
    fr['runner-profile']['not-found'],
    fr['archived-race']['not-archived'],
    fr['not-found'].message,
    fr.team['join-not-found'],
    fr.waiver.unavailable,
  ]
    .map((text) => `text=${text}`)
    .concat('[data-first-read-failed]'),
};
