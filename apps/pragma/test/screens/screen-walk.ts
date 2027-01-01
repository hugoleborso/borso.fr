import { z } from 'zod';
import { READ_BATCH_PATH } from '@domain/read-batch.core';
import {
  BAR_CITY_MAX_LENGTH,
  BAR_CONTACT_NAME_MAX_LENGTH,
  BAR_NAME_MAX_LENGTH,
  BAR_NOTES_MAX_LENGTH,
} from '@domain/bar-profile.core';
import * as limits from '@domain/input-limits.core';
import type {
  Answers,
  ScreenWalk,
  WalkedScreen,
  WalkedSheet,
} from '../../../../scripts/screens/screen-walk.types';
import fr from '../../site/src/i18n/fr.json';
import { SCREEN_IDS, TODAY, viewer, VOTED_SETLIST_ID } from './band.fixture';
import { ANSWERS, SOCKET_PATH } from './reads.fixture';
import { COMPOSITION_ID } from './stage.fixture';
import {
  CONSENT_ANSWERS,
  DRAWN_ANSWERS,
  EMPTY_SETLIST_ANSWERS,
  EXPORT_REFUSED_ANSWERS,
  GEAR_CHECKLIST_ANSWERS,
  GEAR_COPY_ANSWERS,
  MASHUP_ANSWERS,
  ONE_SONG_ANSWERS,
  OTHERS_TAKES_ANSWERS,
  PLAYLIST_ANSWERS,
  UNKNOWN_SONG_ANSWERS,
  UNREAD_ANSWERS,
  UNREAD_SLOTS_ANSWERS,
} from './states.fixture';

type Listed = Omit<WalkedScreen, 'name' | 'address'> & {
  readonly route: string;
  readonly name?: string;
  readonly address?: string;
};

const READ_BATCH = z.object({ reads: z.array(z.object({ path: z.string() })) });
const SIGNED_OUT = { 'pragma.session-seen': '', 'pragma.session-member': '' };
const ON_ONE_THING: Readonly<Record<string, readonly string[]>> = {
  '/catalog/:songId': ['GET /api/songs'],
  '/compos/:compositionId': ['GET /api/compositions', 'GET /api/sketches/lanes'],
  '/sessions/:sessionId': ['GET /api/sessions'],
  '/setlists/:setlistId': ['GET /api/setlists'],
};
const WITH_ROWS = ['usual', 'extreme'] as const;
const button = (name: string): string => `role=button[name="${name}"]`;
const buttonLike = (name: string): string => `role=button[name=/${name}/]`;
const tab = (name: string): string => `role=tab[name=/^${name}/]`;
const onRow = (name: string, ...steps: readonly string[]): WalkedSheet => ({
  name,
  steps,
  data: WITH_ROWS,
});
const opens = (name: string, ...labels: readonly string[]): WalkedSheet => ({
  name,
  steps: labels.map(button),
});

function listViews(
  route: string,
  views: Readonly<Record<string, readonly WalkedSheet[]>>,
  parameter = 'view',
): readonly Listed[] {
  return Object.entries(views).map(([view, sheets]) => ({
    route,
    name: view,
    address: `${route}?${parameter}=${view}`,
    sheets,
  }));
}

function addressOf(route: string): string {
  return Object.entries(SCREEN_IDS).reduce(
    (address, [name, id]) => address.replace(`:${name}`, id),
    route,
  );
}

const CHART_VIEWER = opens('chart', "Lire en entier : Grille d'accords");
const RECORDING = opens('recording', 'Enregistrer une prise');
const TAKE = onRow('take', 'main li button[aria-pressed]');
const SONG_SCREENS: readonly Listed[] = [
  ...listViews(
    '/catalog/:songId',
    {
      info: [opens('lineup', 'Modifier'), RECORDING],
      notes: [opens('notes', 'Lire en entier : Notes')],
      chords: [CHART_VIEWER],
      takes: [TAKE],
      links: [],
    },
    'tab',
  ),
  ...listViews(
    '/catalog/:songId/edit',
    {
      identity: [opens('deletion', 'Supprimer')],
      links: [],
      music: [],
      chords: [opens('chart', 'Aperçu')],
      notes: [],
      lineup: [],
    },
    'section',
  ),
  { route: '/catalog/:songId/scene' },
  { route: '/catalog/add' },
  ...['Identité', 'Liens', 'Musique', 'Accords', 'Notes', 'Lineup'].map((section) => ({
    route: '/catalog/new',
    name: section,
    steps: [tab(section)],
  })),
];

const GEAR = { route: '/sessions/:sessionId/gear', address: '/sessions/:concertId/gear' };
const NEW_ITEM = opens('new item', 'Ajouter un item');

const ofConcert = (name: string, view: string, rest: Partial<Listed>): Listed => ({
  route: '/sessions/:sessionId',
  name,
  address: `/sessions/:concertId${view}`,
  ...rest,
});

const SESSION_SCREENS: readonly Listed[] = [
  {
    route: '/sessions',
    sheets: [
      opens('new practice', 'Répétition'),
      opens('new concert', 'Concert'),
      onRow('deletion', button('Supprimer la session')),
    ],
  },
  { route: '/sessions', name: 'past', address: '/sessions?when=past' },
  ...listViews('/sessions/:concertId', {
    setlist: [{ ...opens('setlist choice', 'Ajouter une setlist'), data: WITH_ROWS }],
    tasks: [opens('new task', 'Ajouter une tâche')],
    takes: [],
    details: [],
    public: [opens('visitor code', 'QR code visiteur')],
    registrations: [],
  }).map((screen) => ({ ...screen, route: '/sessions/:sessionId' })),
  ofConcert('public, prize', '?view=public', { steps: ['text=Lot et message'] }),
  ofConcert('edition', '', { steps: [button('Modifier')] }),
  ...listViews('/sessions/:practiceId', { songs: [], tasks: [], takes: [TAKE] }).map((screen) => ({
    ...screen,
    route: '/sessions/:sessionId',
    name: `practice ${screen.name ?? ''}`,
  })),
  {
    route: '/sessions/:sessionId/practice',
    address: '/sessions/:practiceId/practice',
    sheets: [TAKE],
  },
  ...['Vote', 'Classement', 'Tours'].map((part) => ({
    route: '/sessions/:sessionId/audience',
    name: part,
    address: '/sessions/:concertId/audience',
    steps: [tab(part)],
  })),
  GEAR,
  ...['Matériel', 'Pistes'].map((part) => ({
    ...GEAR,
    name: part,
    steps: [tab(part)],
    data: WITH_ROWS,
    sheets: part === 'Matériel' ? [NEW_ITEM] : [],
  })),
  {
    ...GEAR,
    name: 'checklist',
    answers: GEAR_CHECKLIST_ANSWERS,
    data: WITH_ROWS,
    sheets: [onRow('item', 'role=button[name=/^Modifier /]'), NEW_ITEM],
  },
  { ...GEAR, name: 'to copy', answers: GEAR_COPY_ANSWERS, data: ['usual'] },
  ofConcert('registrations, drawn', '?view=registrations', {
    answers: DRAWN_ANSWERS,
    data: WITH_ROWS,
  }),
  { route: '/sessions/slots' },
];

const ofSetlist = (name: string, rest: Partial<Listed>): Listed => ({
  route: '/setlists/:setlistId',
  name,
  data: WITH_ROWS,
  ...rest,
});
const IN_SPOTIFY = [button('Plus d’actions'), 'role=menuitem[name=/la playlist/]'];

const SETLIST_SCREENS: readonly Listed[] = [
  { route: '/setlists', sheets: [opens('new setlist', 'Nouvelle setlist')] },
  ofSetlist('one song', { answers: ONE_SONG_ANSWERS }),
  ofSetlist('empty', {
    answers: EMPTY_SETLIST_ANSWERS,
    sheets: [opens('song choice', 'Ajouter')],
  }),
  ofSetlist('vote open', { address: `/setlists/${VOTED_SETLIST_ID}` }),
  ofSetlist('missing from Spotify', {
    answers: PLAYLIST_ANSWERS,
    sheets: [{ name: 'list', steps: [buttonLike('absents de Spotify')] }],
  }),
  ofSetlist('exported', {
    answers: PLAYLIST_ANSWERS,
    steps: IN_SPOTIFY,
    shows: 'text=Playlist à jour !',
  }),
  ofSetlist('export refused', {
    answers: EXPORT_REFUSED_ANSWERS,
    steps: IN_SPOTIFY,
    shows: 'text=La connexion à Spotify a expiré.',
  }),
  ofSetlist('order copied', { steps: [button('Plus d’actions'), 'role=menuitem[name=/Copier/]'] }),
  ...listViews('/setlists/:setlistId', {
    songs: [
      onRow('entry', buttonLike('^01')),
      onRow('entry, lineup', buttonLike('^01'), `[role=dialog] >> ${tab('Lineup')}`),
      onRow('entry, takes', buttonLike('^01'), `[role=dialog] >> ${tab('Prises')}`),
      onRow('entry, chords', buttonLike('^01'), `[role=dialog] >> ${tab('Accords')}`),
      onRow('transition', button('Modifier la note de transition')),
      opens('song choice', 'Ajouter'),
      { name: 'menu', steps: [button('Plus d’actions')], shows: '[role=menu]' },
    ],
    lineup: [],
    'my-part': [],
  }),
  { route: '/setlists/:setlistId/order' },
  {
    route: '/setlists/:setlistId/scene',
    sheets: [
      onRow('transition', buttonLike('^Voir la transition')),
      {
        name: 'transition note',
        steps: [buttonLike('^Voir la transition'), 'dialog [data-opens-text]'],
        shows: 'dialog [data-text-viewer]',
        data: ['extreme'],
      },
    ],
  },
  { route: '/setlists/:setlistId/audience' },
  { route: '/setlists/:setlistId/vote', name: 'before the vote' },
  ...['Liste', 'Balayage', 'Résultats'].map((part) => ({
    route: '/setlists/:setlistId/vote',
    name: part,
    address: `/setlists/${VOTED_SETLIST_ID}/vote`,
    steps: [tab(part)],
  })),
];

const BAND_SCREENS: readonly Listed[] = [
  ...listViews('/band', { menu: [], links: [] }),
  ...listViews('/tasks', {
    my: [onRow('task', buttonLike('^Tâche ?1')), opens('new task', 'Nouvelle tâche')],
    everyone: [],
  }),
  {
    route: '/bars',
    sheets: [
      onRow('bar', buttonLike('^Bar 1')),
      onRow('bar, contact', buttonLike('^Bar 1'), `[role=dialog] >> ${tab('Contact')}`),
      onRow('bar, notes', buttonLike('^Bar 1'), `[role=dialog] >> ${tab('Notes')}`),
      opens('new bar', 'Nouveau bar'),
      opens('outreach message', 'Message de démarchage'),
    ],
  },
  {
    route: '/improvements',
    sheets: [
      onRow('improvement', buttonLike('^Amélioration 1')),
      opens('new improvement', 'Nouvelle amélioration'),
    ],
  },
  {
    route: '/members',
    sheets: [onRow('member', buttonLike('Hugo')), opens('new member', 'Nouveau membre')],
  },
  { route: '/members', name: 'mastery', address: '/members?view=mastery' },
  { route: '/instruments', sheets: [opens('new instrument', 'Ajouter un instrument')] },
  { route: '/compos', sheets: [opens('new composition', 'Nouvelle compo')] },
  {
    route: '/compos/:compositionId/sketch',
    address: `/compos/${COMPOSITION_ID}/sketch`,
    sheets: [
      opens('new name', 'Renommer'),
      onRow('lane', buttonLike('^Renommer Piste ?1')),
      onRow('inspiration choice', buttonLike('^Ajouter un extrait sur Piste ?1')),
    ],
  },
  {
    route: '/inspirations',
    sheets: [
      onRow('inspiration', buttonLike('^Modifier Inspiration')),
      opens('new inspiration', 'Nouvelle inspiration'),
    ],
  },
];

const failed = (name: string, answers: Answers): Omit<Listed, 'route'> => ({
  name,
  answers,
  data: ['usual'],
  isFailed: true,
});

const STATE_SCREENS: readonly Listed[] = [
  ...['info', 'chords'].map((view) => ({
    route: '/catalog/:songId',
    name: `mashup, ${view}`,
    address: `/catalog/:songId?tab=${view}`,
    answers: MASHUP_ANSWERS,
    data: WITH_ROWS,
    sheets: view === 'info' ? [onRow('source track', 'main ol li button')] : [],
  })),
  {
    route: '/catalog/:songId/edit',
    name: 'mashup',
    address: '/catalog/:songId/edit?section=identity',
    answers: MASHUP_ANSWERS,
    data: WITH_ROWS,
  },
  { route: '/catalog', name: 'mashup', answers: MASHUP_ANSWERS, data: WITH_ROWS },
  {
    route: '/catalog/:songId',
    name: 'takes of others',
    address: '/catalog/:songId?tab=takes',
    answers: OTHERS_TAKES_ANSWERS,
    data: WITH_ROWS,
    sheets: [TAKE],
  },
  ...['/catalog', '/sessions', '/setlists'].map((route) => ({
    route,
    ...failed('unread', UNREAD_ANSWERS),
  })),
  { route: '/sessions/slots', ...failed('unread', UNREAD_SLOTS_ANSWERS) },
  {
    route: '/catalog/:songId',
    ...failed('unknown song', UNKNOWN_SONG_ANSWERS),
    shows: `text=${fr.catalog.songNotFound}`,
  },
  {
    route: '/oauth/consent',
    address: '/oauth/consent?client_id=walk&response_type=code',
    answers: CONSENT_ANSWERS,
  },
];

const ACCOUNT_SCREENS: readonly Listed[] = [
  ...listViews('/account', {
    profile: [opens('password', 'Changer le mot de passe')],
    'sign-in': [],
    calendar: [],
    notifications: [],
    language: [],
  }),
  ...['Connecter', 'Connectés'].map((part) => ({
    route: '/account',
    name: `sign-in, ${part}`,
    address: '/account?view=sign-in',
    steps: [`text=/^${part}$/`],
  })),
];

const PUBLIC_SCREENS: readonly Listed[] = [
  { route: '/' },
  { route: '/login' },
  { route: '/recover' },
  { route: '/vote/:sessionId', address: '/vote/:concertId' },
];

const SCREENS: readonly Listed[] = [
  {
    route: '/app',
    sheets: [
      { name: 'streak', steps: [buttonLike('^Ta flamme')] },
      opens('visitor code', 'QR code visiteur'),
    ],
  },
  { route: '/app', name: 'tasks', steps: [tab('Mes tâches')], data: WITH_ROWS },
  { route: '/catalog' },
  ...SONG_SCREENS,
  ...SESSION_SCREENS,
  ...SETLIST_SCREENS,
  ...BAND_SCREENS,
  ...STATE_SCREENS,
  ...ACCOUNT_SCREENS,
  ...PUBLIC_SCREENS.filter(({ route }) => route !== '/').map((screen) => ({
    ...screen,
    device: SIGNED_OUT,
  })),
  ...PUBLIC_SCREENS.map((screen) => ({
    ...screen,
    name: 'opened by a member, not measured',
    isOpenedByMember: true,
    conditions: [],
  })),
];
const isOfTheBand = ({ route }: Listed): boolean =>
  !PUBLIC_SCREENS.some((screen) => screen.route === route);

/**
 * @Blueprint test-screen-walk
 * @BlueprintName Screen Walk
 * @BlueprintUsage Use for the one list of an application's screens that `pnpm screens <app>` opens and measures.
 * @BlueprintDescription Names every screen and sheet by its address and the steps that open it, answers each API route from fixtures typed by the application's own API types, and gives each field its longest text from the limits the application enforces. A route left out carries its reason.
 */
export const screenWalk: ScreenWalk = {
  now: TODAY,
  screens: SCREENS.map(({ name, address, ...screen }) => ({
    ...screen,
    name: name === undefined ? screen.route : `${screen.route} (${name})`,
    address: addressOf(address ?? screen.route),
    isLive: isOfTheBand(screen),
    keptFull: Object.entries(ON_ONE_THING).flatMap(([route, kept]) =>
      screen.route.startsWith(route) ? kept : [],
    ),
  })),
  leftOut: [
    { route: '/', because: 'the operator designed the concert ticket and keeps it as it is' },
    { route: '*', because: 'an unknown address only leads home' },
    { route: '/vote', because: 'it only sends to the vote of the concert that is live' },
    { route: '/studies', because: 'it only sends to the catalogue' },
    { route: '/sessions/:sessionId/setlist', because: 'it only sends to the setlist' },
  ],
  answers: ANSWERS,
  batch: {
    route: `POST ${READ_BATCH_PATH}`,
    listPaths: (body) => READ_BATCH.parse(body).reads.map(({ path }) => path),
    join: (answers) => ({
      answers: answers.map((answer) => ({ ...answer, contentType: 'application/json' })),
    }),
  },
  device: { 'pragma.session-seen': '1', 'pragma.session-member': viewer.memberId },
  member: {
    opensFirst: '/app',
    query: ['auth', 'session'],
    isSignedIn: (read) => z.object({ authenticated: z.literal(true) }).safeParse(read).success,
  },
  banner: {
    steps: [
      {
        run: "Object.defineProperty(navigator, 'userAgent', { configurable: true, get: () => 'Mozilla/5.0 (iPhone) Safari' }); dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt: async () => {}, userChoice: new Promise(() => {}) }))",
      },
    ],
    shows: '[data-top-strip]',
  },
  keptFull: ['GET /api/me', 'GET /api/instruments'],
  socket: { path: SOCKET_PATH, greet: () => [] },
  wrongScreens: [
    'main [role=alert]:not(.text-ink, .text-ink-soft)',
    '[data-failure-notice] [role=alert]',
    ...[
      fr.crash.title,
      fr.common.readGone,
      fr.catalog.songNotFound,
      fr.gear.stage.unavailable,
      fr.scene.unknownSong,
      fr.sessions.sessionNotFound,
      fr.setlist.notFound,
      fr.sketch.notFound,
    ].map((text) => `text=${text}`),
  ],
  longestTexts: {
    title: limits.SONG_TEXT_FIELD_MAX_LENGTH,
    'GET /api/improvements title': limits.IMPROVEMENT_TITLE_MAX_LENGTH,
    artist: limits.SONG_TEXT_FIELD_MAX_LENGTH,
    winningSongTitle: limits.SONG_TEXT_FIELD_MAX_LENGTH,
    name: limits.SETLIST_NAME_MAX_LENGTH,
    'GET /api/bars name': BAR_NAME_MAX_LENGTH,
    'GET /api/instruments name': limits.INSTRUMENT_NAME_MAX_LENGTH,
    'GET /api/sketches/lanes name': limits.SKETCH_LANE_NAME_MAX_LENGTH,
    label: limits.BAND_LINK_LABEL_MAX_LENGTH,
    'GET /api/gear-items label': limits.GEAR_ITEM_LABEL_MAX_LENGTH,
    venue: limits.CONCERT_VENUE_MAX_LENGTH,
    contactName: BAR_CONTACT_NAME_MAX_LENGTH,
    city: BAR_CITY_MAX_LENGTH,
    prizeLabel: limits.CONCERT_PRIZE_LABEL_MAX_LENGTH,
    firstName: limits.MEMBER_FIRST_NAME_MAX_LENGTH,
    authorName: limits.MEMBER_FIRST_NAME_MAX_LENGTH,
    note: limits.INSPIRATION_NOTE_MAX_LENGTH,
    notes: limits.SONG_NOTE_MAX_LENGTH,
    'GET /api/bars notes': BAR_NOTES_MAX_LENGTH,
    structureNotes: limits.SONG_NOTE_MAX_LENGTH,
    gimmickNotes: limits.SONG_NOTE_MAX_LENGTH,
    details: limits.SONG_NOTE_MAX_LENGTH,
    comment: limits.TRANSITION_COMMENT_MAX_LENGTH,
    'GET /api/takes/comments body': limits.TRANSITION_COMMENT_MAX_LENGTH,
    message: limits.CONCERT_PUBLIC_MESSAGE_MAX_LENGTH,
    memberFirstName: limits.MEMBER_FIRST_NAME_MAX_LENGTH,
    accountName: limits.SONG_TEXT_FIELD_MAX_LENGTH,
  },
};
