import { MAXIMUM_NICKNAME_LENGTH } from '@domain/game-settings.types';
import { MAXIMUM_GROUP_NAME_LENGTH } from '@domain/group.types';
import { FIXED_SCREENS, type Screen } from '@site/lib/navigation.core';
import { composeSeatTokenKey, PROFILE_KEY } from '@site/lib/device-profile.core';
import type { AbsenceSummary } from '@domain/views/live-message.types';
import {
  screen,
  refuse,
  type Answers,
  type ScreenData,
  type ScreenWalk,
  type WalkedScreen,
  type WalkedSheet,
  type WalkStep,
} from '../../../../scripts/screens/screen-walk.types';
import account from '@site/i18n/fr/account.json';
import common from '@site/i18n/fr/common.json';
import game from '@site/i18n/fr/game.json';
import groups from '@site/i18n/fr/groups.json';
import history from '@site/i18n/fr/history.json';
import home from '@site/i18n/fr/home.json';
import lobbyTexts from '@site/i18n/fr/lobby.json';
import replay from '@site/i18n/fr/replay.json';
import {
  GROUP_ID,
  GROUPS,
  GUEST,
  HISTORY,
  LEADERBOARD,
  PLAYER,
  replayAnswer,
  STATISTICS,
} from './reads.fixture';
import { finished, lobby, STATES, type TableState, WALKED_AT } from './states.fixture';
import {
  ABSENCE_OF_A_TURN,
  ABSENCE_OF_MANY_TURNS,
  answerOf,
  answerTable,
  CODE,
  greet,
} from './tables.fixture';

const SOCKET_PATH = '/live';
const SEAT_KEY = composeSeatTokenKey(CODE);
const SEATED = { [SEAT_KEY]: 'token' };
const NOT_SEATED = { [SEAT_KEY]: '' };
const WITH_ROWS: readonly ScreenData[] = ['usual', 'extreme'];
const EMPTY: readonly ScreenData[] = ['none'];
const UNAVAILABLE = 500;
const UNAUTHORIZED = 401;
const FORBIDDEN = 403;
const NOT_FOUND = 404;
const CONFLICT = 409;

const AFTER_THE_RETRY: WalkStep = { run: 'new Promise((done) => setTimeout(done, 2500))' };

const profile = (change: Readonly<Record<string, unknown>>): string =>
  JSON.stringify({ nickname: 'Maximilienne-Alexandrine', isSoundOn: false, ...change });
const button = (name: string): string => `role=button[name="${name}"]`;
const buttonLike = (name: string): string => `role=button[name=/${name}/]`;
const opens = (name: string, ...labels: readonly string[]): WalkedSheet => ({
  name,
  steps: labels.map(button),
});

const ANSWERS: Answers = {
  'GET /api/config': () => ({ websocketUrl: `wss://archipel.test${SOCKET_PATH}` }),
  'GET /api/accounts/config': () => ({ googleClientId: 'client' }),
  'GET /api/me': () => ({ player: PLAYER }),
  'GET /api/me/history': () => HISTORY,
  'GET /api/groups': () => ({ groups: GROUPS }),
  'GET /api/groups/:id': () => ({ group: GROUPS[0] }),
  'GET /api/groups/:id/leaderboard': () => LEADERBOARD,
  'GET /api/games/:code/statistics': () => STATISTICS,
  'GET /api/games/:code/replay': replayAnswer,
};

function refusing(route: string, status: number, error: string): Answers {
  return { [route]: () => refuse(status, { error }) };
}

interface GameScreenOptions {
  readonly steps?: readonly WalkStep[];
  readonly shows?: string;
  readonly sheets?: readonly WalkedSheet[];
  readonly absence?: AbsenceSummary;
}

function gameScreen(
  name: string,
  build: () => TableState,
  { steps = [], shows = '[data-board]', sheets = [], absence }: GameScreenOptions = {},
): WalkedScreen {
  const table = build();
  const answer = () => ({ ...answerTable(table), absence: absence ?? null });
  return {
    name: `game, ${name}`,
    address: `/${CODE}`,
    isLive: true,
    device: table.seat < 0 ? NOT_SEATED : SEATED,
    answers: {
      'GET /api/games/:code': answer,
      'POST /api/games/:code/seats/me': () => ({ ...answer(), seatToken: null }),
      'POST /api/games/:code/advance': answer,
      'POST /api/games/:code/actions': answer,
    },
    data: WITH_ROWS,
    steps,
    shows,
    sheets,
  };
}

const MENU = opens('menu', 'Menu');
const LOG = opens('log', 'Menu', 'Journal');
const OWN_SEAT: WalkedSheet = { name: 'own seat', steps: [buttonLike('^(Moi|À toi),')] };
const REACTIONS = opens('reactions', 'Réagir');
const OPPONENT: WalkedSheet = {
  name: 'opponent',
  steps: ['button[data-seat="1"]'],
  shows: '[data-seat-detail]',
};
const BUILD = opens('build', 'Construire');
const HAND_CARD = buttonLike('^blé, ');

const PLAY_SCREENS: readonly WalkedScreen[] = [
  gameScreen('placement, two', STATES.setUpOfTwo),
  gameScreen('placement, six', STATES.setUpOfSix),
  gameScreen('turn, two', STATES.turnOfTwo, {
    sheets: [MENU, LOG, OWN_SEAT, REACTIONS, OPPONENT, BUILD],
  }),
  gameScreen('turn, six', STATES.turnOfSix, {
    sheets: [
      MENU,
      LOG,
      OWN_SEAT,
      REACTIONS,
      OPPONENT,
      BUILD,
      {
        name: 'purchase',
        steps: [button('Construire'), button(game.build['development-card'])],
        shows: '[data-testid=confirm-bar]',
      },
      { name: 'offer draft', steps: [HAND_CARD], shows: '[data-testid=trade-tray]' },
    ],
  }),
  gameScreen('to roll, six', STATES.toRoll),
  gameScreen('waiting, six', STATES.waiting),
  gameScreen('build window, six', STATES.buildWindow),
  gameScreen('sea and cities, six', STATES.seaAndCities, {
    sheets: [
      {
        name: 'improvement',
        steps: [button('Construire'), buttonLike('^Commerce, ')],
        shows: '[data-testid=confirm-bar]',
      },
      BUILD,
      OWN_SEAT,
      OPPONENT,
    ],
  }),
  gameScreen('sea, two', STATES.seaOfTwo),
  gameScreen('development cards', STATES.development, {
    sheets: [
      { name: 'sheet', steps: ['[data-testid=development-stack]'] },
      {
        name: 'sheet, plenty',
        steps: ['[data-testid=development-stack]', button('Abondance')],
      },
    ],
  }),
  gameScreen('progress cards', STATES.progress, {
    sheets: [
      { name: 'sheet', steps: ['[data-testid=progress-stack]'] },
      {
        name: 'sheet, spy',
        steps: ['[data-testid=progress-stack]', '[data-progress=spy]'],
      },
      {
        name: 'sheet, dice',
        steps: ['[data-testid=progress-stack]', '[data-progress=choose-dice]'],
      },
      {
        name: 'sheet, cheap trades',
        steps: ['[data-testid=progress-stack]', '[data-progress=cheap-trades]'],
      },
    ],
  }),
  gameScreen('trade offered, two', STATES.ownOfferOfTwo),
  gameScreen('trade offered, six', STATES.ownOfferOfSix),
  gameScreen('trade countered, six', STATES.countersOfSix),
  gameScreen('trade countered once, five', STATES.counteredOfFive),
  gameScreen('trade received, two', STATES.receivedOfTwo),
  gameScreen('trade received, six', STATES.receivedOfSix, {
    sheets: [{ name: 'counter', steps: [HAND_CARD], shows: '[data-testid=trade-tray]' }],
  }),
  gameScreen('trade received, four', STATES.receivedByMain),
  gameScreen('counter sent, six', STATES.counterSentOfSix, {
    shows: '[data-testid=sent-counter]',
  }),
  gameScreen('rush', STATES.rush),
  gameScreen('rush offer', STATES.rushOffer, { shows: '[data-testid=rush-offer]' }),
  gameScreen('rush offer, three kinds', STATES.rushOfferOfThreeKinds, {
    shows: '[data-testid=rush-offer]',
  }),
  gameScreen('rush, crossed offers', STATES.crossedRush),
  gameScreen('robber', STATES.robber, {
    sheets: [
      {
        name: 'tile chosen',
        steps: ['[data-board] g[role=button]'],
        shows: '[data-testid=board-choice]',
      },
    ],
  }),
  gameScreen('steal, six', STATES.stealFromFive, { shows: '[role=dialog]' }),
  gameScreen('discard', STATES.discard, { shows: '[role=dialog]' }),
  gameScreen('gold', STATES.gold, { shows: '[role=dialog]' }),
  gameScreen('aqueduct', STATES.aqueduct, { shows: '[role=dialog]' }),
  gameScreen('progress reward', STATES.reward, { shows: '[role=dialog]' }),
  gameScreen('give cards', STATES.giveCards, { shows: '[role=dialog]' }),
  gameScreen('discard a progress card', STATES.discardProgress, {
    shows: '[role=dialog]',
    sheets: [{ name: 'card chosen', steps: ['[data-choice=spy]'] }],
  }),
  gameScreen('taken over by a robot', STATES.takenOver, {
    shows: '[role=dialog]',
  }),
  gameScreen('taken over for one turn', STATES.takenOver, {
    shows: `text=${game.resume.dice}`,
    absence: ABSENCE_OF_A_TURN,
  }),
  gameScreen('taken over for many turns', STATES.takenOver, {
    shows: `text=${game.resume.points}`,
    absence: ABSENCE_OF_MANY_TURNS,
  }),
  gameScreen('spectator', STATES.spectated, { sheets: [MENU] }),
];

interface LobbyOptions {
  readonly seated: number;
  readonly seat: number;
  readonly total: 2 | 6;
  readonly steps?: readonly WalkStep[];
  readonly shows?: string;
  readonly sheets?: readonly WalkedSheet[];
}

function lobbyScreen(
  name: string,
  { seated, seat, total, steps = [], shows, sheets = [] }: LobbyOptions,
): WalkedScreen {
  const answer = () => answerOf(lobby(total), seat, { status: 'lobby', seated });
  return {
    name: `lobby, ${name}`,
    address: `/${CODE}`,
    isLive: true,
    device: seat < 0 ? NOT_SEATED : SEATED,
    answers: {
      'GET /api/games/:code': answer,
      'POST /api/games/:code/seats/me': () => ({ ...answer(), seatToken: null }),
      'POST /api/games/:code/seats': () => ({ ...answer(), seatToken: null }),
      'PATCH /api/games/:code/lobby': () => refuse(CONFLICT, { error: 'conflict' }),
    },
    data: WITH_ROWS,
    steps,
    ...(shows === undefined ? {} : { shows }),
    sheets,
  };
}

function victoryScreen(seats: 2 | 6, groupId: string | null): WalkedScreen {
  return {
    name: `victory, ${String(seats)}${groupId === null ? '' : ', grouped'}`,
    address: `/${CODE}`,
    isLive: true,
    device: SEATED,
    answers: {
      'GET /api/games/:code': () => answerOf(finished(seats), 0, { status: 'finished', groupId }),
    },
    data: WITH_ROWS,
    shows: 'text=gagne',
    sheets: groupId === null ? [opens('keep the group', 'Garder ce groupe')] : [],
  };
}

const TABLE_SCREENS: readonly WalkedScreen[] = [
  lobbyScreen('host alone, two', { seated: 1, seat: 0, total: 2 }),
  lobbyScreen('host, six', {
    seated: 6,
    seat: 0,
    total: 6,
    sheets: [opens('robots', 'Robots'), opens('code', 'Code QR'), opens('colour', 'Ta couleur')],
  }),
  lobbyScreen('host closing', {
    seated: 1,
    seat: 0,
    total: 6,
    steps: [button('Quitter le salon')],
    shows: 'text=Fermer le salon',
  }),
  lobbyScreen('guest, six', {
    seated: 6,
    seat: 1,
    total: 6,
    sheets: [opens('colour', 'Ta couleur')],
  }),
  lobbyScreen('invitation', { seated: 5, seat: -1, total: 6, shows: 'text=t’invite' }),
  lobbyScreen('invitation, full', { seated: 6, seat: -1, total: 6, shows: 'text=t’invite' }),
  lobbyScreen('watching, full', {
    seated: 6,
    seat: -1,
    total: 6,
    steps: [button('Regarder la partie')],
  }),
  lobbyScreen('host, link shared', {
    seated: 6,
    seat: 0,
    total: 6,
    steps: [button('Partager le lien')],
    shows: '[role=status]',
  }),
  lobbyScreen('guest, change refused', {
    seated: 6,
    seat: 1,
    total: 6,
    steps: [button('Je suis prêt')],
    shows: '.text-no',
  }),
  {
    ...victoryScreen(6, null),
    name: 'victory, rematch refused',
    answers: {
      'GET /api/games/:code': () => answerOf(finished(6), 0, { status: 'finished' }),
      'POST /api/games/:code/rematch': () => refuse(UNAVAILABLE, { error: 'unexpected-failure' }),
    },
    steps: [button('Revanche')],
    shows: '.text-no',
    sheets: [],
  },
  victoryScreen(2, null),
  victoryScreen(6, null),
  victoryScreen(6, GROUP_ID),
  {
    name: 'game, unknown code',
    isFailed: true,
    isLive: true,
    address: `/${CODE}`,
    device: NOT_SEATED,
    answers: refusing('POST /api/games/:code/seats/me', NOT_FOUND, 'game-not-found'),
    data: ['usual'],
  },
];

const HOME_SCREENS: readonly WalkedScreen[] = [
  screen('home', '/', { sheets: [opens('join', 'Rejoindre')] }),
  screen('home, game to resume', '/', {
    device: { ...SEATED, [PROFILE_KEY]: profile({ lastGameCode: CODE }) },
    answers: { 'GET /api/games/:code': () => answerTable(STATES.turnOfSix()) },
    data: WITH_ROWS,
    shows: 'text=Reprendre',
  }),
  screen('home, solo refused', '/', {
    answers: refusing('POST /api/games', UNAVAILABLE, 'unexpected-failure'),
    steps: [button(home.solo)],
    data: ['usual'],
  }),
  { name: 'new game, rules', address: '/new' },
  { name: 'new game, rules of a rush', address: '/new', steps: ['text=Rush'] },
  { name: 'new game, seats', address: '/new/seats', data: WITH_ROWS },
  screen('new game, six robots', '/new/seats', {
    steps: [
      button('Ajouter un siège'),
      button('Ajouter un siège'),
      buttonLike('^Mettre un robot'),
      buttonLike('^Mettre un robot'),
      buttonLike('^Mettre un robot'),
    ],
    data: WITH_ROWS,
  }),
  screen('new game, seats refused', '/new/seats', {
    answers: refusing('POST /api/games', UNAVAILABLE, 'unexpected-failure'),
    steps: [button('Ouvrir le salon')],
    data: ['usual'],
  }),
  screen('settings', '/settings', {
    sheets: [{ name: 'rules', steps: [buttonLike('^Règles du jeu')] }],
  }),
  { name: 'unknown address', isFailed: true, address: '/nowhere/at/all', data: ['usual'] },
];

const SIGN_IN: readonly WalkStep[] = [
  { field: '[name=email]', text: 'maximilienne@example.org' },
  { field: '[name=password]', text: 'twelve-letters-or-more' },
  'form button[type=submit]',
];
const TO_SIGN_UP = button('Pas de compte ? En créer un');
const AS_GUEST: Answers = { 'GET /api/me': () => ({ player: GUEST }) };

function accountScreen(name: string, change: Partial<WalkedScreen> = {}): WalkedScreen {
  return {
    name: `account, ${name}`,
    address: '/account',
    answers: AS_GUEST,
    data: WITH_ROWS,
    ...change,
  };
}

const ACCOUNT_SCREENS: readonly WalkedScreen[] = [
  accountScreen('sign in'),
  accountScreen('sign in refused', {
    answers: {
      ...AS_GUEST,
      ...refusing('POST /api/accounts/sign-in/password', UNAUTHORIZED, 'invalid-credentials'),
    },
    steps: SIGN_IN,
    shows: '[role=alert]',
  }),
  accountScreen('signed in', {
    answers: { ...AS_GUEST, 'POST /api/accounts/sign-in/password': () => ({ player: PLAYER }) },
    steps: SIGN_IN,
    shows: '[role=status]',
  }),
  accountScreen('sign up', { steps: [TO_SIGN_UP] }),
  accountScreen('sign up refused', {
    answers: { ...AS_GUEST, ...refusing('POST /api/accounts/sign-up', CONFLICT, 'email-taken') },
    steps: [TO_SIGN_UP, ...SIGN_IN],
    shows: '[role=alert]',
  }),
  accountScreen('forgotten password', { steps: [button('Mot de passe oublié ?')] }),
  accountScreen('forgotten password sent', {
    answers: { ...AS_GUEST, 'POST /api/accounts/password-reset/request': () => null },
    steps: [
      button('Mot de passe oublié ?'),
      { field: '[name=email]', text: 'maximilienne@example.org' },
      'form button[type=submit]',
    ],
  }),
  accountScreen('new password', { address: '/account?reset=a-token' }),
  accountScreen('profile', { answers: {} }),
  accountScreen('unreachable', {
    isFailed: true,
    answers: refusing('GET /api/me', UNAVAILABLE, 'unexpected-failure'),
    data: ['usual'],
    steps: [AFTER_THE_RETRY],
    shows: '[role=alert]',
  }),
];

const HISTORY_SCREENS: readonly WalkedScreen[] = [
  { name: 'history', address: '/history' },
  screen('history, filtered', '/history', {
    steps: [buttonLike('^Filtrer par mode')],
    data: WITH_ROWS,
  }),
  {
    name: 'history, failed',
    isFailed: true,
    address: '/history',
    answers: refusing('GET /api/me/history', UNAVAILABLE, 'unexpected-failure'),
    data: ['usual'],
    steps: [AFTER_THE_RETRY],
    shows: '[role=alert]',
  },
  screen('summary', `/history/${CODE}`, {
    data: WITH_ROWS,
    sheets: [opens('make a group', 'Créer un groupe avec cette table')],
  }),
  screen('summary, shared', `/history/${CODE}`, {
    steps: [button('Partager')],
    data: WITH_ROWS,
    shows: '[role=status]',
  }),
  screen('summary, of a group', `/history/${CODE}`, {
    answers: {
      'GET /api/games/:code/statistics': () => ({
        ...STATISTICS,
        groupId: GROUP_ID,
        groupOffer: 'open',
      }),
    },
    data: WITH_ROWS,
  }),
  {
    name: 'game, failed',
    isFailed: true,
    isLive: true,
    address: `/${CODE}`,
    device: SEATED,
    answers: refusing('GET /api/games/:code', UNAVAILABLE, 'unexpected-failure'),
    data: ['usual'],
    steps: [AFTER_THE_RETRY],
    shows: '[role=alert]',
  },
  {
    name: 'summary, failed',
    isFailed: true,
    address: `/history/${CODE}`,
    answers: refusing('GET /api/games/:code/statistics', UNAVAILABLE, 'unexpected-failure'),
    data: ['usual'],
    steps: [AFTER_THE_RETRY],
    shows: '[role=alert]',
  },
  { name: 'statistics, dice', address: `/history/${CODE}/stats`, data: WITH_ROWS },
  screen('statistics, resources', `/history/${CODE}/stats`, {
    steps: ['role=tab[name=/Ressources/]'],
    data: WITH_ROWS,
  }),
  screen('statistics, time', `/history/${CODE}/stats`, {
    steps: ['role=tab[name=/Temps/]'],
    data: WITH_ROWS,
  }),
  {
    name: 'statistics, failed',
    isFailed: true,
    address: `/history/${CODE}/stats`,
    answers: refusing('GET /api/games/:code/statistics', UNAVAILABLE, 'unexpected-failure'),
    data: ['usual'],
    steps: [AFTER_THE_RETRY],
    shows: '[role=alert]',
  },
  { name: 'replay', address: `/history/${CODE}/replay`, data: WITH_ROWS, shows: '[data-board]' },
  screen('replay, later', `/history/${CODE}/replay`, {
    steps: [button('Aller au prochain moment clé'), button('Aller au prochain moment clé')],
    data: WITH_ROWS,
    shows: '[data-board]',
  }),
  screen('replay, turn choice', `/history/${CODE}/replay`, {
    steps: [buttonLike('^Tour ')],
    data: WITH_ROWS,
    shows: 'input[name=turn]',
  }),
  {
    name: 'replay, failed',
    isFailed: true,
    address: `/history/${CODE}/replay`,
    answers: refusing('GET /api/games/:code/replay', UNAVAILABLE, 'unexpected-failure'),
    data: ['usual'],
    steps: [AFTER_THE_RETRY],
    shows: '[role=alert]',
  },
];

const GROUP_ADDRESS = `/groups/${GROUP_ID}`;
const GAMES_TAB = 'role=tab[name=/Parties/]';

const GROUP_SCREENS: readonly WalkedScreen[] = [
  { name: 'groups', address: '/groups', sheets: [opens('new group', 'Créer un groupe')] },
  screen('groups, without session', '/groups', {
    answers: { 'GET /api/me': () => ({ player: null }), 'GET /api/groups': () => ({ groups: [] }) },
    data: EMPTY,
  }),
  {
    name: 'groups, failed',
    isFailed: true,
    address: '/groups',
    answers: refusing('GET /api/groups', UNAVAILABLE, 'unexpected-failure'),
    data: ['usual'],
    steps: [AFTER_THE_RETRY],
    shows: '[role=alert]',
  },
  screen('group, ranking', GROUP_ADDRESS, {
    sheets: [
      opens('members', 'Inviter'),
      { name: 'leaving', steps: [button('Inviter'), button('Quitter le groupe')] },
    ],
  }),
  screen('group, games', GROUP_ADDRESS, { steps: [GAMES_TAB] }),
  screen('group, without a live game', GROUP_ADDRESS, {
    answers: {
      'GET /api/groups/:id': () => ({ group: { ...GROUPS[0], liveGame: null } }),
      'POST /api/groups/:id/games': () => refuse(UNAVAILABLE, { error: 'unexpected-failure' }),
    },
    steps: [button('Rejouer avec ce groupe')],
    data: ['usual', 'extreme'],
    shows: '[role=alert]',
  }),
  screen('group, not a member', GROUP_ADDRESS, {
    answers: refusing('GET /api/groups/:id', FORBIDDEN, 'not-a-member'),
    data: ['usual'],
    steps: [AFTER_THE_RETRY],
    shows: '[role=alert]',
  }),
  {
    name: 'group, failed',
    isFailed: true,
    address: GROUP_ADDRESS,
    answers: refusing('GET /api/groups/:id', UNAVAILABLE, 'unexpected-failure'),
    data: ['usual'],
    steps: [AFTER_THE_RETRY],
    shows: '[role=alert]',
  },
];

// @FollowsBlueprint test-screen-walk
export const screenWalk: ScreenWalk = {
  now: WALKED_AT,
  screens: [
    ...HOME_SCREENS,
    ...ACCOUNT_SCREENS,
    ...HISTORY_SCREENS,
    ...GROUP_SCREENS,
    ...TABLE_SCREENS,
    ...PLAY_SCREENS,
  ],
  routes: {
    ...Object.fromEntries(Object.keys(FIXED_SCREENS).map((path) => [path, path])),
    ...({
      home: 'home',
      'create-rules': 'new game, rules',
      'create-seats': 'new game, seats',
      game: 'game, turn, six',
      account: 'account, sign in',
      settings: 'settings',
      history: 'history',
      'game-summary': 'summary',
      statistics: 'statistics, dice',
      replay: 'replay',
      groups: 'groups',
      group: 'group, ranking',
      'not-found': 'unknown address',
    } satisfies Record<Screen['name'], string>),
  },
  leftOut: [],
  answers: ANSWERS,
  socket: { path: SOCKET_PATH, greet: () => greet() },
  device: { [PROFILE_KEY]: profile({}), [SEAT_KEY]: '' },
  longestTexts: {
    nickname: MAXIMUM_NICKNAME_LENGTH,
    name: MAXIMUM_GROUP_NAME_LENGTH,
  },
  wrongScreens: [
    lobbyTexts.missing,
    groups.list.failed,
    groups.group.failed,
    groups.refused.notFound,
    replay.failed,
    history.failed,
    history.stats.failed,
    account.unreachable,
    common.notFound.message,
  ].map((text) => `text=${text}`),
};
