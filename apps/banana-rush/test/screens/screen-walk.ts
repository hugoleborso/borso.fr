import { NICKNAME_MAX_LENGTH } from '@domain/monkey.core';
import { stretchTexts } from '../../../../scripts/screens/screen-walk.core';
import {
  type Answers,
  refuse,
  type ScreenData,
  type ScreenWalk,
  type WalkedScreen,
  type WalkedSheet,
  type WalkStep,
} from '../../../../scripts/screens/screen-walk.types';
import {
  type Game,
  makeGame,
  makeRounds,
  SOCKET_PATH,
  type Table,
  TODAY,
  viewerId,
} from './table.fixture';

const TABLES: readonly Table[] = [
  { code: 'JOIN', status: 'lobby', players: 7, seats: 8, isWatched: true },
  { code: 'FULL', status: 'lobby', players: 8, isWatched: true },
  { code: 'LOB1', status: 'lobby', players: 1, seats: 8 },
  { code: 'LOB8', status: 'lobby', players: 8, timer: 60 },
  { code: 'LOBW', status: 'lobby', players: 8, areWide: true },
  { code: 'WAIT', status: 'lobby', players: 7, seats: 8, isHostViewer: false },
  { code: 'BID8', status: 'playing', players: 8, hasHistory: true, timer: 60, havingBid: 0 },
  { code: 'BIDW', status: 'playing', players: 8, hasHistory: true, areWide: true },
  { code: 'BID2', status: 'playing', players: 2, hasHistory: true, isTie: true },
  { code: 'OPEN', status: 'playing', players: 8, timer: 60 },
  { code: 'SENT', status: 'playing', players: 8, hasHistory: true, timer: 60, havingBid: 4 },
  { code: 'SEE8', status: 'playing', players: 8, hasHistory: true, isWatched: true },
  { code: 'SEE1', status: 'playing', players: 8, isWatched: true, havingBid: 4 },
  { code: 'WIN8', status: 'finished', players: 8 },
  { code: 'WINW', status: 'finished', players: 8, areWide: true },
  { code: 'TIE2', status: 'finished', players: 2, isTie: true },
  { code: 'SEEN', status: 'finished', players: 8, isWatched: true },
];
const GAMES = new Map(TABLES.map((table) => [table.code, makeGame(table)]));
const LONGEST_TEXTS = { nickname: NICKNAME_MAX_LENGTH };
const WITH_ROWS = ['usual', 'extreme'] as const;
const AS_WRITTEN = ['usual'] as const;
const NOT_FOUND = 404;
const REFUSED = 409;
const FAILED = 500;

const button = (name: string): string => `role=button[name="${name}"]`;
const failure = (name: string, answers: Answers, ...steps: readonly WalkStep[]): WalkedSheet => ({
  name,
  steps,
  answers,
  shows: 'role=alert',
  data: AS_WRITTEN,
});

function gameOf(code: string | undefined): Game | undefined {
  return code === undefined ? undefined : GAMES.get(code);
}

const seats = Object.fromEntries(
  TABLES.filter((table) => table.isWatched !== true).map((table) => [
    table.code,
    {
      playerId: table.isHostViewer === false ? 'player-1' : viewerId,
      playerToken: `token-${table.code}`,
    },
  ]),
);

const state = (name: string, shows: string, ...steps: readonly WalkStep[]): WalkedSheet => ({
  name,
  steps,
  shows,
  data: WITH_ROWS,
});

const NICKNAME_FIELD = { field: 'role=textbox[name="Ton blaze"]', text: 'Constantinopolis' };
const BID_FIELD = 'role=spinbutton[name="Ta mise secrète"]';

const HOME_SCREENS: readonly WalkedScreen[] = [
  {
    route: '/',
    name: 'home',
    address: '/',
    data: AS_WRITTEN,
    sheets: [
      {
        name: 'rules',
        steps: [button('Comment on joue')],
        shows: button('Retour'),
        data: AS_WRITTEN,
      },
      {
        name: 'code typed',
        steps: [{ field: 'role=textbox', text: 'WWWW' }],
        shows: button('Rejoindre'),
        data: AS_WRITTEN,
      },
    ],
  },
  {
    route: '/nouvelle-partie',
    name: 'new game',
    address: '/nouvelle-partie',
    data: AS_WRITTEN,
    sheets: [
      {
        name: 'nickname missing',
        steps: [button('Créer la partie')],
        shows: 'text=Il faut un blaze.',
        data: AS_WRITTEN,
      },
      failure(
        'creation failed',
        { 'POST /api/games': () => refuse(FAILED, {}) },
        NICKNAME_FIELD,
        button('Créer la partie'),
      ),
    ],
  },
];

const game = (name: string, code: string, screen: Partial<WalkedScreen> = {}): WalkedScreen => ({
  route: '/partie/:code',
  name,
  address: `/partie/${code}`,
  data: WITH_ROWS,
  isLive: true,
  ...screen,
});

const TABLE_SCREENS: readonly WalkedScreen[] = [
  {
    route: '/partie/:code',
    name: 'unknown code',
    address: '/partie/NONE',
    steps: [{ run: 'new Promise((resolve) => setTimeout(resolve, 9000))' }],
    shows: 'role=alert',
    isLive: true,
    data: AS_WRITTEN,
  },
  game('join', 'JOIN', {
    sheets: [
      state('nickname missing', 'text=Il faut un blaze.', button('Entrer dans la partie')),
      failure(
        'monkey taken',
        {
          'POST /api/games/:code/players': () => refuse(REFUSED, { error: 'avatar-taken' }),
        },
        NICKNAME_FIELD,
        button('Entrer dans la partie'),
      ),
    ],
  }),
  game('join, full table', 'FULL'),
  game('lobby, alone', 'LOB1'),
  game('lobby, eight', 'LOB8', {
    sheets: [
      failure(
        'start refused',
        { 'POST /api/games/:code/start': () => refuse(REFUSED, { error: 'not-enough-players' }) },
        button('Lancer la partie'),
      ),
    ],
  }),
  game('lobby, eight wide', 'LOBW', { data: AS_WRITTEN }),
  game('lobby, guest', 'WAIT'),
  game('bid, eight', 'BID8', {
    sheets: [
      state('typed', 'text=Miser', { field: BID_FIELD, text: '999' }),
      state('out of range', 'text=Entre 1 et 999.', { field: BID_FIELD, text: '1000' }),
      failure(
        'bid refused',
        { 'POST /api/games/:code/bids': () => refuse(REFUSED, { error: 'already-bid' }) },
        button('100'),
      ),
      failure(
        'out of range and refused',
        { 'POST /api/games/:code/bids': () => refuse(FAILED, {}) },
        button('100'),
        { field: BID_FIELD, text: '1000' },
      ),
    ],
  }),
  game('bid, eight wide', 'BIDW', { data: AS_WRITTEN }),
  game('bid, two, split', 'BID2'),
  game('bid, first round', 'OPEN'),
  game('bid sent', 'SENT'),
  game('watched, result', 'SEE8'),
  game('watched, waiting', 'SEE1'),
  game('final, eight', 'WIN8', {
    sheets: [
      state('recap', button('Retour aux scores'), button('Récap')),
      state(
        'recap, split round',
        button('Retour aux scores'),
        button('Récap'),
        button('Tour suivant'),
      ),
      failure(
        'rematch refused',
        { 'POST /api/games/:code/rematch': () => refuse(FAILED, {}) },
        button('Rejouer'),
      ),
    ],
  }),
  game('final, eight wide', 'WINW', {
    data: AS_WRITTEN,
    sheets: [state('recap', button('Retour aux scores'), button('Récap'))],
  }),
  game('final, tie', 'TIE2'),
  game('final, watched', 'SEEN'),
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
  screens: [...HOME_SCREENS, ...TABLE_SCREENS].map((screen) => ({
    ...screen,
    keptFull: ['GET /api/games/:code'],
  })),
  leftOut: [],
  answers: {
    'GET /api/config': () => ({ websocketUrl: `wss://socket.test${SOCKET_PATH}` }),
    'GET /api/games/:code': ({ params }) => {
      const found = gameOf(params.code);
      return found === undefined ? refuse(NOT_FOUND, { error: 'game-not-found' }) : { game: found };
    },
    'GET /api/games/:code/rounds': ({ params }) => {
      const found = gameOf(params.code);
      return { rounds: found === undefined ? [] : makeRounds(found) };
    },
  },
  device: { 'banana-rush.seats': JSON.stringify(seats) },
  socket: { path: SOCKET_PATH, greet: broadcast },
  wrongScreens: ['main > p.font-black'],
  longestTexts: LONGEST_TEXTS,
};
