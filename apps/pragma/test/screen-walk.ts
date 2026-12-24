import {
  LONG_NAME,
  LONG_NOTE,
  type ScreenWalk,
  type WalkedScreen,
  type WalkedSheet,
} from '@borso/shared/interface/screen-walk';
import { READ_BATCH_PATH } from '../domain/read-batch.core';
import { COMPOSITION_ID, VOTED_SETLIST_ID } from './screen-walk.data';

const LONGEST_FIRST_NAME = 24;
const button = (name: string): string => `role=button[name="${name}"]`;
const buttonLike = (name: string): string => `role=button[name=/${name}/]`;
const tab = (name: string): string => `role=tab[name=/^${name}/]`;
const opens = (name: string, ...labels: readonly string[]): WalkedSheet => ({
  name,
  steps: labels.map(button),
});

function listViews(
  route: string,
  views: Readonly<Record<string, readonly WalkedSheet[]>>,
  parameter = 'view',
): readonly WalkedScreen[] {
  return Object.entries(views).map(([view, sheets]) => ({
    route,
    name: view,
    address: `${route}?${parameter}=${view}`,
    sheets,
  }));
}

const CHART_VIEWER = opens('chart', "Lire en entier : Grille d'accords");
const RECORDING = opens('recording', 'Enregistrer une prise');
const TAKE: WalkedSheet = {
  name: 'take',
  steps: ['main li button[aria-pressed]'],
};
const SONG_SCREENS: readonly WalkedScreen[] = [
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

const SESSION_SCREENS: readonly WalkedScreen[] = [
  {
    route: '/sessions',
    sheets: [
      opens('new practice', 'Répétition'),
      opens('new concert', 'Concert'),
      opens('deletion', 'Supprimer la session'),
    ],
  },
  { route: '/sessions', name: 'past', address: '/sessions?when=past' },
  ...listViews('/sessions/:concertId', {
    setlist: [opens('setlist choice', 'Ajouter une setlist')],
    tasks: [opens('new task', 'Ajouter une tâche')],
    takes: [],
    details: [],
    public: [opens('visitor code', 'QR code visiteur')],
    registrations: [],
  }).map((screen) => ({ ...screen, route: '/sessions/:sessionId' })),
  {
    route: '/sessions/:sessionId',
    name: 'public, prize',
    address: '/sessions/:concertId?view=public',
    steps: ['text=Lot et message'],
  },
  {
    route: '/sessions/:sessionId',
    name: 'edition',
    address: '/sessions/:concertId',
    steps: [button('Modifier')],
  },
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
  { route: '/sessions/:sessionId/gear', address: '/sessions/:concertId/gear' },
  ...['Matériel', 'Pistes'].map((part) => ({
    route: '/sessions/:sessionId/gear',
    name: part,
    address: '/sessions/:concertId/gear',
    steps: [tab(part)],
  })),
  { route: '/sessions/slots' },
];

const SETLIST_SCREENS: readonly WalkedScreen[] = [
  { route: '/setlists', sheets: [opens('new setlist', 'Nouvelle setlist')] },
  ...listViews('/setlists/:setlistId', {
    songs: [
      { name: 'entry', steps: [buttonLike('^01')] },
      { name: 'entry, lineup', steps: [buttonLike('^01'), `[role=dialog] >> ${tab('Lineup')}`] },
      { name: 'entry, takes', steps: [buttonLike('^01'), `[role=dialog] >> ${tab('Prises')}`] },
      { name: 'entry, chords', steps: [buttonLike('^01'), `[role=dialog] >> ${tab('Accords')}`] },
      { name: 'transition', steps: [button('Modifier la note de transition')] },
      opens('song choice', 'Ajouter des morceaux'),
    ],
    lineup: [],
    'my-part': [],
  }),
  { route: '/setlists/:setlistId/order' },
  { route: '/setlists/:setlistId/scene' },
  { route: '/setlists/:setlistId/audience' },
  { route: '/setlists/:setlistId/vote', name: 'before the vote' },
  ...['Liste', 'Balayage', 'Résultats'].map((part) => ({
    route: '/setlists/:setlistId/vote',
    name: part,
    address: `/setlists/${VOTED_SETLIST_ID}/vote`,
    steps: [tab(part)],
  })),
];

const BAND_SCREENS: readonly WalkedScreen[] = [
  ...listViews('/band', { menu: [], links: [] }),
  ...listViews('/tasks', {
    my: [{ name: 'task', steps: [buttonLike('^Tâche 1')] }, opens('new task', 'Nouvelle tâche')],
    everyone: [],
  }),
  {
    route: '/bars',
    sheets: [
      { name: 'bar', steps: [buttonLike('^Bar 1')] },
      { name: 'bar, contact', steps: [buttonLike('^Bar 1'), `[role=dialog] >> ${tab('Contact')}`] },
      { name: 'bar, notes', steps: [buttonLike('^Bar 1'), `[role=dialog] >> ${tab('Notes')}`] },
      opens('new bar', 'Nouveau bar'),
      opens('outreach message', 'Message de démarchage'),
    ],
  },
  {
    route: '/improvements',
    sheets: [
      { name: 'improvement', steps: [buttonLike('^Amélioration 1')] },
      opens('new improvement', 'Nouvelle amélioration'),
    ],
  },
  {
    route: '/members',
    sheets: [
      { name: 'member', steps: [buttonLike('Hugo')] },
      opens('new member', 'Nouveau membre'),
    ],
  },
  { route: '/members', name: 'mastery', address: '/members?view=mastery' },
  { route: '/instruments', sheets: [opens('new instrument', 'Ajouter un instrument')] },
  { route: '/compos', sheets: [opens('new composition', 'Nouvelle compo')] },
  {
    route: '/compos/:compositionId/sketch',
    address: `/compos/${COMPOSITION_ID}/sketch`,
    sheets: [
      opens('new name', 'Renommer'),
      { name: 'lane', steps: [buttonLike('^Renommer Piste 1')] },
      {
        name: 'inspiration choice',
        steps: [buttonLike('^Ajouter un extrait sur Piste 1')],
      },
    ],
  },
  {
    route: '/inspirations',
    sheets: [
      { name: 'inspiration', steps: [buttonLike('^Modifier Inspiration')] },
      opens('new inspiration', 'Nouvelle inspiration'),
    ],
  },
];

const ACCOUNT_SCREENS: readonly WalkedScreen[] = [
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
  { route: '/login', isSignedOut: true },
  { route: '/recover', isSignedOut: true },
];

// @FollowsBlueprint test-screen-walk
export const screenWalk: ScreenWalk = {
  signIn: {
    path: '/login',
    steps: [
      { field: 'input >> nth=0', text: 'hugo' },
      { field: 'input[type=password]', text: 'pragma-preview' },
      button('Entrer'),
    ],
  },
  ids: {
    songId: { on: '/catalog', route: '/catalog/:songId', within: 'li:has-text("Afterglow")' },
    concertId: { on: '/sessions', route: '/sessions/:sessionId', within: 'li:has-text("Concert")' },
    practiceId: {
      on: '/sessions',
      route: '/sessions/:sessionId',
      within: 'li:has-text("Répétition")',
    },
    setlistId: {
      on: '/setlists',
      route: '/setlists/:setlistId',
      within: 'li:has-text("Set principal")',
    },
  },
  screens: [
    {
      route: '/app',
      sheets: [
        { name: 'streak', steps: [buttonLike('^Ta flamme')] },
        opens('visitor code', 'QR code visiteur'),
      ],
    },
    { route: '/app', name: 'tasks', steps: [tab('Mes tâches')] },
    { route: '/catalog' },
    ...SONG_SCREENS,
    ...SESSION_SCREENS,
    ...SETLIST_SCREENS,
    ...BAND_SCREENS,
    ...ACCOUNT_SCREENS,
    { route: '/vote/:sessionId', address: '/vote/:concertId', isSignedOut: true },
  ],
  leftOut: [
    { route: '/', because: 'the operator designed the concert ticket and keeps it as it is' },
    { route: '/vote', because: 'it only sends to the vote of the concert that is live' },
    { route: '/studies', because: 'it only sends to the catalogue' },
    { route: '/sessions/:sessionId/setlist', because: 'it only sends to the setlist' },
    { route: '/oauth/consent', because: 'it answers a request that only an assistant can sign' },
  ],
  readBatchPath: READ_BATCH_PATH,
  wrongScreens: ['main [role=alert]'],
  longTexts: {
    title: LONG_NAME,
    artist: LONG_NAME,
    name: LONG_NAME,
    label: LONG_NAME,
    venue: LONG_NAME,
    songTitle: LONG_NAME,
    contactName: LONG_NAME,
    city: LONG_NAME,
    prizeLabel: LONG_NAME,
    firstName: LONGEST_FIRST_NAME,
    note: LONG_NOTE,
    notes: LONG_NOTE,
    structureNotes: LONG_NOTE,
    gimmickNotes: LONG_NOTE,
    details: LONG_NOTE,
    body: LONG_NOTE,
    comment: LONG_NOTE,
    publicMessage: LONG_NOTE,
  },
};
