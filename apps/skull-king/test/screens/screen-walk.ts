import { PLAYER_NAME_MAX_LENGTH } from '@domain/player-mark.core';
import { stretchTexts } from '../../../../scripts/screens/screen-walk.core';
import {
  screen,
  type Answers,
  refuse,
  type ScreenData,
  type ScreenWalk,
  type WalkedScreen,
  type WalkedSheet,
  type WalkStep,
} from '../../../../scripts/screens/screen-walk.types';
import {
  account,
  type Game,
  makeGame,
  makeRegulars,
  myGames,
  SOCKET_PATH,
  type Table,
  TODAY,
} from './table.fixture';

const TABLES: readonly Table[] = [
  { code: 'INVA', phase: 'bidding', seats: 8, round: 1 },
  { code: 'WWWW', phase: 'bidding', seats: 3, round: 10, areWide: true },
  { code: 'BIDA', phase: 'bidding', seats: 8, round: 10, entries: 'unbid' },
  { code: 'BIDB', phase: 'bidding', seats: 3, round: 1 },
  { code: 'BIDW', phase: 'bidding', seats: 8, round: 10, areWide: true },
  { code: 'SCOA', phase: 'scoring', seats: 8, round: 10, entries: 'mixed' },
  { code: 'SCOB', phase: 'scoring', seats: 3, round: 4 },
  { code: 'SCOW', phase: 'scoring', seats: 8, round: 10, entries: 'mixed', areWide: true },
  { code: 'RANK', phase: 'bidding', seats: 8, round: 8 },
  { code: 'ODDS', phase: 'bidding', seats: 8, round: 6, entries: 'unbalanced' },
  { code: 'DONE', phase: 'finished', seats: 8, round: 10 },
  { code: 'DONW', phase: 'finished', seats: 8, round: 10, areWide: true },
  { code: 'DONS', phase: 'finished', seats: 3, round: 10 },
  { code: 'NEWB', phase: 'bidding', seats: 8, round: 1 },
  { code: 'INVX', phase: 'bidding', seats: 12, round: 1, hasExpansion: true },
  { code: 'BIDX', phase: 'bidding', seats: 12, round: 10, entries: 'unbid', hasExpansion: true },
  { code: 'SCOX', phase: 'scoring', seats: 12, round: 10, entries: 'mixed', hasExpansion: true },
  { code: 'RANX', phase: 'bidding', seats: 12, round: 8, hasExpansion: true },
  { code: 'DONX', phase: 'finished', seats: 12, round: 10, hasExpansion: true },
];
const GAMES = new Map(TABLES.map((table) => [table.code, makeGame(table)]));
const LONGEST_TEXTS = { name: PLAYER_NAME_MAX_LENGTH };
const WITH_ROWS = ['usual', 'extreme'] as const;
const AS_WRITTEN = ['usual'] as const;
const NOT_FOUND = 404;
const REFUSED = 409;
const FAILED = 500;

const button = (name: string): string => `role=button[name="${name}"]`;
const buttonLike = (name: string): string => `role=button[name=/${name}/][disabled=false] >> nth=0`;
const tab = (name: string): string => `role=tab[name=/^${name}/]`;
const sheet = (name: string, ...steps: readonly WalkStep[]): WalkedSheet => ({
  name,
  steps,
  data: WITH_ROWS,
});
const failure = (name: string, answers: Answers, ...steps: readonly WalkStep[]): WalkedSheet => ({
  name,
  steps,
  answers,
  shows: 'role=alert',
  data: AS_WRITTEN,
});

const ENTRY_ROUTE = 'PUT /api/games/:code/rounds/:round/entries/:playerId';
const conflict = (
  name: string,
  route: string,
  error: string,
  ...steps: readonly WalkStep[]
): WalkedSheet => ({
  ...failure(name, { [route]: () => refuse(REFUSED, { error }) }, ...steps),
  data: WITH_ROWS,
});

function gameOf(code: string | undefined): Game | undefined {
  return code === undefined ? undefined : GAMES.get(code);
}

const SIGNED_IN: Answers = {
  'GET /api/accounts/me': () => ({ account }),
  'GET /api/accounts/me/games': () => ({ games: myGames }),
};

const regulars = (count: number, areWide = false): Readonly<Record<string, string>> => ({
  'skull-king.regulars': JSON.stringify(makeRegulars(count, areWide)),
});

const seatRegulars = (count: number, areWide = false): readonly WalkStep[] =>
  makeRegulars(count, areWide).map(({ name }) => button(`Ajouter ${name}`));

const TYPED_NAME: readonly WalkStep[] = [
  button('Ajouter un joueur'),
  { field: 'role=textbox[name="Nom"]', text: 'Constantinopolis' },
  { key: 'Enter' },
];

const PIRATE: readonly WalkStep[] = [...TYPED_NAME, button('Modifier Constantinopolis')];

const HOME_SCREENS: readonly WalkedScreen[] = [
  screen('home, signed out', '/', {
    sheets: [
      {
        name: 'naming',
        steps: [button('Ajouter un joueur')],
        shows: 'role=textbox[name="Nom"]',
        data: WITH_ROWS,
      },
      sheet('pirate', ...PIRATE),
      sheet('pirate, colors', ...PIRATE, tab('Couleurs')),
      sheet('account', button('Compte')),
      sheet('account creation', button('Compte'), button('Créer un compte')),
      failure(
        'sign in refused',
        { 'POST /api/accounts/sign-in/options': () => refuse(FAILED, {}) },
        button('Compte'),
        button('Se connecter avec une clé d’accès'),
      ),
      failure(
        'registration refused',
        { 'POST /api/accounts/registration/options': () => refuse(FAILED, {}) },
        button('Compte'),
        button('Créer un compte'),
        { field: 'role=dialog >> role=textbox[name="Nom"]', text: 'Constantinopolis' },
        button('Créer le compte avec une clé d’accès'),
      ),
    ],
  }),
  ...[3, 8, 16].map((count) => ({
    name: `home, ${String(count)} regulars`,
    address: '/',
    device: regulars(count),
    data: WITH_ROWS,
  })),
  screen('home, wide regulars', '/', {
    device: regulars(16, true),
    data: AS_WRITTEN,
    steps: seatRegulars(8, true),
  }),
  screen('home, three seated', '/', {
    device: regulars(3),
    data: AS_WRITTEN,
    steps: seatRegulars(3),
    sheets: [
      failure(
        'creation refused',
        { 'POST /api/games': () => refuse(REFUSED, { error: 'value-out-of-range' }) },
        button('Jouer'),
      ),
      failure('creation failed', { 'POST /api/games': () => refuse(FAILED, {}) }, button('Jouer')),
    ],
  }),
  screen('home, expansion on', '/', {
    device: regulars(16),
    steps: [button('Extension'), ...seatRegulars(12)],
  }),
  screen('home, over the base deck', '/', {
    device: regulars(71),
    data: AS_WRITTEN,
    steps: [button('Extension'), ...seatRegulars(71), button('Extension')],
  }),
  screen('home, signed in', '/', {
    answers: SIGNED_IN,
    device: regulars(16),
    keptFull: ['GET /api/accounts/me'],
    sheets: [sheet('account', button('Compte')), sheet('my games', button('Mes parties'))],
  }),
  screen('unknown code', '/?game=NONE', {
    steps: [{ run: 'new Promise((resolve) => setTimeout(resolve, 9000))' }],
    shows: 'role=alert',
    data: AS_WRITTEN,
  }),
];

const game = (name: string, address: string, screen: Partial<WalkedScreen> = {}): WalkedScreen => ({
  name,
  address,
  data: WITH_ROWS,
  ...screen,
});

const INVITE_SCREENS: readonly WalkedScreen[] = [
  game('invite, eight', '/?game=INVA&view=invite', {
    sheets: [
      sheet('pirate', buttonLike('^Modifier ')),
      sheet('pirate, colors', buttonLike('^Modifier '), tab('Couleurs')),
      failure(
        'rename refused',
        { 'PATCH /api/games/:code/players/:playerId': () => refuse(FAILED, {}) },
        buttonLike('^Modifier '),
        tab('Couleurs'),
        button('Indigo'),
        button('Terminé'),
      ),
      conflict(
        'name changed meanwhile',
        'PATCH /api/games/:code/players/:playerId',
        'player-changed',
        buttonLike('^Modifier '),
        { field: 'role=dialog >> role=textbox[name="Nom"]', text: 'Constantinopolis' },
        { key: 'Tab' },
      ),
    ],
  }),
  game('invite, three wide', '/?game=WWWW&view=invite'),
  game('invite, twelve', '/?game=INVX&view=invite'),
  game('invite, signed in', '/?game=INVA&view=invite', {
    answers: SIGNED_IN,
    sheets: [
      sheet('claim', buttonLike('^Modifier ')),
      failure(
        'claim refused',
        {
          'POST /api/games/:code/players/:playerId/claim': () =>
            refuse(REFUSED, { error: 'seat-taken' }),
        },
        buttonLike('^Modifier '),
        button('Cette place, c’est moi'),
      ),
    ],
  }),
];

const oneMore = 'role=button[name="Un de plus"][disabled=false] >> nth=0';

const BIDDING_SCREENS: readonly WalkedScreen[] = [
  game('bidding, eight', '/?game=BIDA', {
    sheets: [
      failure(
        'bid refused',
        { [ENTRY_ROUTE]: () => refuse(REFUSED, { error: 'value-out-of-range' }) },
        oneMore,
      ),
      conflict('bid changed meanwhile', ENTRY_ROUTE, 'bid-changed', oneMore),
    ],
  }),
  game('bidding, three', '/?game=BIDB'),
  game('bidding, twelve', '/?game=BIDX'),
  game('bidding, eight wide', '/?game=BIDW', {
    data: AS_WRITTEN,
    sheets: [conflict('bid changed meanwhile', ENTRY_ROUTE, 'bid-changed', oneMore)],
  }),
];

const OPEN_HARRY = buttonLike('^Harry le Géant');
const OPEN_RASCAL = buttonLike('^Rascal de Roatan');
const STEP_SHOWN = 'role=button[name=/^(Harry|Rascal) :/] >> nth=0';

const ONE_MONSTER_LESS = buttonLike('^Monstre marin .*en retirer un');

const SCORING_SCREENS: readonly WalkedScreen[] = [
  game('scoring, eight', '/?game=SCOA', {
    sheets: [
      { name: 'harry', steps: [OPEN_HARRY], shows: STEP_SHOWN, data: WITH_ROWS },
      { name: 'rascal', steps: [OPEN_RASCAL], shows: STEP_SHOWN, data: WITH_ROWS },
      failure(
        'kraken refused',
        { 'PUT /api/games/:code/rounds/:round': () => refuse(FAILED, {}) },
        button('Kraken joué'),
      ),
      conflict('tricks changed meanwhile', ENTRY_ROUTE, 'tricks-changed', oneMore),
    ],
  }),
  game('scoring, three', '/?game=SCOB', {
    sheets: [{ name: 'harry', steps: [OPEN_HARRY], shows: STEP_SHOWN, data: WITH_ROWS }],
  }),
  game('scoring, twelve', '/?game=SCOX', {
    sheets: [
      { name: 'harry', steps: [OPEN_HARRY], shows: STEP_SHOWN, data: WITH_ROWS },
      { name: 'rascal', steps: [OPEN_RASCAL], shows: STEP_SHOWN, data: WITH_ROWS },
      conflict('card changed meanwhile', ENTRY_ROUTE, 'bonus-changed', ONE_MONSTER_LESS),
    ],
  }),
  game('scoring, eight wide', '/?game=SCOW', { data: AS_WRITTEN }),
];

const CELL = 'role=button[name=/, manche 1, .*Corriger/] >> nth=0';
const MISSED_CELL = 'role=button[name=/, manche 10, .*Corriger/] >> nth=1';
const ROUNDS = tab('Manches');
const roundsTab = (data: readonly ScreenData[] = WITH_ROWS): WalkedSheet => ({
  name: 'rounds',
  steps: [ROUNDS],
  shows: 'role=tabpanel[name="Manches"]',
  data,
});

const CORRECTION_REFUSED = failure(
  'correction refused',
  { [ENTRY_ROUTE]: () => refuse(REFUSED, { error: 'round-not-played' }) },
  ROUNDS,
  CELL,
  'role=dialog >> role=button[name="Un de moins"][disabled=false] >> nth=0',
);

const SCORES_SCREENS: readonly WalkedScreen[] = [
  game('ranking, running', '/?game=RANK&view=scores', {
    sheets: [
      roundsTab(),
      sheet('correction', ROUNDS, CELL),
      sheet('correction, harry', ROUNDS, CELL, `role=dialog >> ${OPEN_HARRY}`),
      sheet('correction, rascal', ROUNDS, CELL, `role=dialog >> ${OPEN_RASCAL}`),
      CORRECTION_REFUSED,
    ],
  }),
  game('ranking, mid round', '/?game=SCOA&view=scores', {
    sheets: [roundsTab(), sheet('correction, missed', ROUNDS, MISSED_CELL)],
  }),
  game('ranking, running, signed in', '/?game=RANK&view=scores', { answers: SIGNED_IN }),
  game('ranking, unbalanced', '/?game=ODDS&view=scores', {
    sheets: [roundsTab()],
  }),
  game('ranking, finished', '/?game=DONE', {
    sheets: [
      roundsTab(),
      failure(
        'rematch refused',
        { 'POST /api/games/:code/rematch': () => refuse(FAILED, {}) },
        button('Rejouer'),
      ),
    ],
  }),
  game('ranking, finished, signed in', '/?game=DONE', { answers: SIGNED_IN }),
  game('ranking, finished, wide', '/?game=DONW', {
    data: AS_WRITTEN,
    sheets: [roundsTab(AS_WRITTEN)],
  }),
  game('ranking, running, twelve', '/?game=RANX&view=scores', {
    sheets: [
      roundsTab(),
      sheet('correction', ROUNDS, CELL),
      sheet('correction, harry', ROUNDS, CELL, `role=dialog >> ${OPEN_HARRY}`),
      sheet('correction, rascal', ROUNDS, CELL, `role=dialog >> ${OPEN_RASCAL}`),
      CORRECTION_REFUSED,
      conflict(
        'power changed meanwhile',
        ENTRY_ROUTE,
        'ability-changed',
        ROUNDS,
        CELL,
        `role=dialog >> ${OPEN_HARRY}`,
        'role=dialog >> role=button[name="Harry : annonce plus un"]',
      ),
      conflict(
        'card changed meanwhile',
        ENTRY_ROUTE,
        'bonus-changed',
        ROUNDS,
        CELL,
        `role=dialog >> ${ONE_MONSTER_LESS}`,
      ),
    ],
  }),
  game('ranking, finished, twelve', '/?game=DONX', { sheets: [roundsTab()] }),
  game('ranking, finished, three', '/?game=DONS', {
    sheets: [roundsTab(), sheet('correction', ROUNDS, CELL)],
  }),
];

function broadcast(data: ScreenData, address: string): readonly unknown[] {
  const found = gameOf(new URL(address).searchParams.get('code') ?? undefined);
  if (found === undefined) return [];
  const shown = data === 'extreme' ? stretchTexts(found, LONGEST_TEXTS) : found;
  return [{ kind: 'game', game: shown }];
}

// @FollowsBlueprint test-screen-walk
export const screenWalk: ScreenWalk = {
  now: TODAY,
  screens: [
    ...HOME_SCREENS,
    ...INVITE_SCREENS,
    ...BIDDING_SCREENS,
    ...SCORING_SCREENS,
    ...SCORES_SCREENS,
  ].map((screen) => ({
    ...screen,
    keptFull: ['GET /api/games/:code', ...(screen.keptFull ?? [])],
  })),
  leftOut: [
    { route: '*', because: 'the one route, whose screens the walk lists by their address' },
  ],
  answers: {
    'GET /api/config': () => ({ websocketUrl: `wss://socket.test${SOCKET_PATH}` }),
    'GET /api/accounts/me': () => ({ account: null }),
    'GET /api/games/:code': ({ params }) => {
      const found = gameOf(params.code);
      return found === undefined ? refuse(NOT_FOUND, { error: 'game-not-found' }) : { game: found };
    },
  },
  socket: { path: SOCKET_PATH, greet: broadcast },
  wrongScreens: ['main >> role=link[name="Recharger"]'],
  longestTexts: LONGEST_TEXTS,
};
