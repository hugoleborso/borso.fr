import { MAX_OPENING_NAME_LENGTH } from '@domain/deck-line-event.core';
import {
  type Answers,
  refuse,
  type ScreenData,
  type ScreenWalk,
  type WalkedScreen,
  type WalkedSheet,
  type WalkStep,
} from '../../../../scripts/screens/screen-walk.types';
import fr from '@/i18n/fr.json';
import type { AppScreenKind } from '@/navigation/app-screen.core';
import { ANALYSED, PLAYER_NAME, type StoredGames, UNANALYSED, WIDE_NAMED } from './games.fixture';
import {
  BIG_DAY,
  DUE_LESSONS,
  DUE_PATTERNS,
  DUE_STRATEGY,
  DUE_WORDS,
  HISTORY,
  LONG_AGO,
  MY_LINES,
  type ReviewPage,
  type Session,
  TODAY,
} from './log.fixture';
import {
  answered,
  answerFetch,
  COUNTED_UUIDS,
  fakeEngine,
  NEVER,
  PLAY_LINE,
  playMoves,
  playThrough,
  run,
  PRETEND_OFFLINE,
  seedGames,
  STALLED,
  UNREACHABLE,
  until,
} from './steps.fixture';

const BROKEN_STORE = run("IDBFactory.prototype.open = () => { throw new Error('refused'); }");
const HUNG_ENGINE = fakeEngine(`
  const answers = { uci: 'uciok', isready: 'readyok', stop: 'bestmove e2e4' };
  if (answers[command]) setTimeout(() => this.dispatchEvent(new MessageEvent('message', { data: answers[command] })));
`);
const BROKEN_ENGINE = fakeEngine(
  "setTimeout(() => this.dispatchEvent(new ErrorEvent('error', { message: 'broken' })));",
);
const AS_WRITTEN: readonly ScreenData[] = ['usual'];
const WITH_AND_WITHOUT: readonly ScreenData[] = ['usual', 'none'];
const EVERY_DATA: readonly ScreenData[] = ['usual', 'extreme', 'none'];

const SIGNED_IN: Session = { signedIn: true };
const SIGNED_OUT: Session = { signedIn: false };
const NO_EVENTS: ReviewPage = { events: [], nextCursor: null, hasMore: false };

const events = (page: ReviewPage): Answers => ({ 'GET /api/review-events': () => page });
const signedOut: Answers = { 'GET /api/auth/session': () => SIGNED_OUT };

const button = (name: string): string => `role=button[name="${name}"]`;
const buttonLike = (name: string): string => `role=button[name=/${name}/] >> nth=0`;
const tab = (name: string): string => `role=tab[name="${name}"]`;
const place = (name: string): string =>
  `role=navigation[name="Sections principales"] >> ${button(name)}`;

const settings = (state: Readonly<Record<string, unknown>>): Readonly<Record<string, string>> => ({
  'borsouvertures.v1': JSON.stringify(state),
});
const WITH_PLAYER = {
  playerNames: { chesscom: '', lichess: PLAYER_NAME },
};
const IMPORTED: Readonly<Record<string, string>> = {
  ...settings(WITH_PLAYER),
  'borsouvertures.game-import.v1': JSON.stringify({
    [`lichess:${PLAYER_NAME.toLowerCase()}`]: {
      isComplete: true,
      readMonths: [],
      newestCreatedAt: 1,
      gaps: [],
      nextRefreshAt: 9_000_000_000_000,
    },
  }),
};

const withGames = (stored: StoredGames): readonly WalkStep[] => [seedGames(stored), '#walk-reload'];

const screen = (
  name: string,
  steps: readonly WalkStep[],
  rest: Partial<WalkedScreen> = {},
): WalkedScreen => ({ name, address: '/', steps, data: AS_WRITTEN, ...rest });

const state = (name: string, shows: string, ...steps: readonly WalkStep[]): WalkedSheet => ({
  name,
  steps,
  shows,
});

const MAIN = 'main';
const DIALOG = 'role=dialog';
const PANEL = 'role=tabpanel';

const GEAR = button('Réglages');

const COACH_SCREENS: readonly WalkedScreen[] = [
  screen('coach, first visit', [], { answers: { ...signedOut }, data: EVERY_DATA }),
  screen('coach', withGames(ANALYSED), {
    answers: events(HISTORY),
    device: IMPORTED,
    data: WITH_AND_WITHOUT,
  }),
  screen('coach, goal reached', [], { answers: events(BIG_DAY) }),
  screen('coach, back after weeks', [], { answers: events(LONG_AGO) }),
  ...['fighter', 'crown', 'grenadine'].map((coachCharacter) =>
    screen(`coach, ${coachCharacter}`, [], {
      answers: events(HISTORY),
      device: settings({ coachCharacter }),
    }),
  ),
  screen('settings', [GEAR], {
    shows: DIALOG,
    sheets: [
      state('pieces', DIALOG, tab('Pièces')),
      state('general, signed in', button('Se déconnecter'), tab('Général')),
    ],
  }),
  screen('settings, signed out', [GEAR, tab('Général')], {
    answers: { ...signedOut },
    shows: button('Se connecter'),
    sheets: [
      state('sign in', 'role=dialog >> input[type="password"]', button('Se connecter')),
      {
        name: 'sign in refused',
        steps: [
          button('Se connecter'),
          { field: 'input[type="password"]', text: 'wrong-password-for-the-walk' },
          'role=dialog >> role=button[name="Se connecter"]',
        ],
        shows: 'role=alert',
        answers: {
          'POST /api/auth/sign-in': () => refuse(503, { error: 'auth-not-bootstrapped' }),
        },
      },
    ],
  }),
  screen(
    'sync paused',
    [
      answerFetch('/api/review-events', answered(400, {})),
      run("dispatchEvent(new Event('online'))"),
    ],
    { shows: 'text=Synchro en pause', conditions: ['plain'] },
  ),
  screen(
    'session expired',
    [
      answerFetch('/api/review-events', answered(401, {})),
      run("dispatchEvent(new Event('online'))"),
    ],
    {
      shows: 'text=Session expirée',
      conditions: ['plain'],
      sheets: [state('sign in', 'role=dialog >> input[type="password"]', button('Se connecter'))],
    },
  ),
];

const TRAIN = place("M'entraîner");
const skillTile = (name: string): string => `main >> role=button[name=/${name}/] >> nth=0`;

interface SkillWalk {
  readonly name: string;
  readonly tile: string;
  readonly pages?: ReviewPage;
}

function session({ name, tile, pages = NO_EVENTS }: SkillWalk): WalkedScreen {
  return screen(name, [TRAIN, COUNTED_UUIDS, skillTile(tile), until('Montrer')], {
    answers: events(pages),
    shows: button('Montrer'),
    sheets: [
      state('verdict', '[data-verdict]', playThrough('Suivant', false)),
      state('summary', button('Encore'), playThrough('Encore', false)),
      state('summary, missed', PANEL, playThrough('Encore', false), tab('À revoir')),
    ],
  });
}

const longCards = (
  name: string,
  tile: string,
  pages: readonly ReviewPage[],
): readonly WalkedScreen[] =>
  pages.map((page, index) =>
    screen(
      `${name}, long card ${String(index + 1)}`,
      [TRAIN, COUNTED_UUIDS, skillTile(tile), until('Montrer')],
      {
        answers: events(page),
        shows: button('Montrer'),
        sheets: [state('verdict', '[data-verdict]', playThrough('Suivant', false))],
      },
    ),
  );

const TRAINING_SCREENS: readonly WalkedScreen[] = [
  screen('train', [TRAIN], { answers: events(HISTORY), data: WITH_AND_WITHOUT }),
  session({ name: 'tactics', tile: 'Problèmes' }),
  session({ name: 'endgames', tile: 'Finales' }),
  session({ name: 'openings training', tile: 'Ouvertures' }),
  session({ name: 'patterns', tile: 'Structures' }),
  session({ name: 'strategy', tile: 'Stratégie' }),
  session({ name: 'words', tile: 'Lexique' }),
  session({ name: 'vision', tile: 'Vision' }),
  session({ name: 'reflex', tile: 'Réflexe' }),
  ...longCards('strategy', 'Stratégie', DUE_STRATEGY),
  ...longCards('words', 'Lexique', DUE_WORDS),
  ...longCards('patterns', 'Structures', DUE_PATTERNS),
  ...longCards('endgames', 'Finales', DUE_LESSONS),
  screen(
    'tactics, analysis',
    [
      TRAIN,
      COUNTED_UUIDS,
      skillTile('Problèmes'),
      until('Montrer'),
      playThrough('Analyser', false),
      button('Analyser'),
    ],
    {
      shows: 'role=heading[name="Analyse"]',
    },
  ),
  screen(
    'strategy, explanation',
    [
      TRAIN,
      skillTile('Stratégie'),
      until('Montrer'),
      playThrough('Tout lire', false),
      button('Tout lire'),
    ],
    {
      answers: events(DUE_STRATEGY[0] ?? NO_EVENTS),
      shows: DIALOG,
    },
  ),
  screen(
    'words, perfect summary',
    [TRAIN, COUNTED_UUIDS, skillTile('Lexique'), playThrough('Encore', true)],
    {
      shows: button('Encore'),
    },
  ),
  screen(
    'words, goal reached',
    [TRAIN, COUNTED_UUIDS, skillTile('Lexique'), playThrough('Continuer', true)],
    {
      answers: events({
        ...BIG_DAY,
        events: BIG_DAY.events.slice(0, 9),
      }),
      shows: button('Continuer'),
    },
  ),
  screen(
    'words, progress not kept',
    [TRAIN, COUNTED_UUIDS, skillTile('Lexique'), BROKEN_STORE, playThrough('Encore', false)],
    { shows: button('Encore') },
  ),
  screen(
    'my games training, nothing to replay',
    [TRAIN, skillTile('Mes parties'), until('Rien à travailler')],
    {
      shows: button('Retour'),
    },
  ),
  screen(
    'my games training',
    [...withGames(ANALYSED), TRAIN, COUNTED_UUIDS, skillTile('Mes parties'), until('Montrer')],
    {
      device: IMPORTED,
      shows: button('Montrer'),
      sheets: [state('verdict', '[data-verdict]', playThrough('Suivant', false))],
    },
  ),
  screen(
    'training failed to load',
    [
      answerFetch('/training/puzzles/', UNREACHABLE),
      TRAIN,
      skillTile('Problèmes'),
      until('Réessayer'),
    ],
    {
      isFailed: true,
      shows: 'role=alert',
    },
  ),
];

const DECKS: readonly WalkStep[] = [TRAIN, button("Decks d'ouvertures")];
const DECK_LIST: readonly WalkStep[] = [...DECKS, tab('Decks')];
const deckRow = (name: string): string => `role=tabpanel >> role=button[name=/^${name}/]`;
const ALBIN: readonly WalkStep[] = [...DECK_LIST, deckRow('Contre-gambit Albin')];
const lineRow = 'role=tabpanel >> li >> role=button >> nth=0';
const EVERY_CARD_SEEN = settings({ newCardsPerDay: 0 });

const DECK_SCREENS: readonly WalkedScreen[] = [
  screen('decks, today', DECKS, {
    answers: events(HISTORY),
    data: WITH_AND_WITHOUT,
    sheets: [state('decks', PANEL, tab('Decks'))],
  }),
  screen('decks, nothing left', DECKS, {
    answers: events(NO_EVENTS),
    device: EVERY_CARD_SEEN,
  }),
  screen('decks, my lines', DECK_LIST, {
    answers: { 'GET /api/deck-line-events': () => MY_LINES },
    data: ['usual', 'extreme'],
  }),
  ...[
    'Contre-gambit Albin',
    'Scandinave',
    'Caro-Kann',
    'Partie viennoise',
    'Attaque Grand Prix',
  ].map((deck) =>
    screen(`deck ${deck}`, [...DECK_LIST, deckRow(deck)], {
      answers: events(HISTORY),
      shows: tab('Lignes'),
      sheets: [
        state('traps', PANEL, tab('Pièges')),
        state('play', button('Commencer une partie'), tab('Jouer')),
      ],
    }),
  ),
  screen('deck of names', [...DECK_LIST, deckRow('Noms d.ouvertures')], { shows: MAIN }),
  screen('deck, my lines', [...DECK_LIST, deckRow('Mes lignes')], {
    answers: { 'GET /api/deck-line-events': () => MY_LINES },
    data: ['usual', 'extreme'],
    shows: tab('Lignes'),
    sheets: [
      state('line', button('Retirer'), lineRow),
      state('line stepper', button('Coup suivant'), lineRow, PLAY_LINE, button('Revoir la ligne')),
    ],
  }),
  screen('deck game', [...ALBIN, tab('Jouer'), button('Commencer une partie')], {
    shows: button('Nouvelle partie'),
    sheets: [
      state('left the deck', 'text=Tu as quitté le deck', until('À toi'), playMoves(['h7h5'])),
      state(
        'engine did not load',
        "text=Stockfish n'a pas chargé",
        BROKEN_ENGINE,
        button('Nouvelle partie'),
        until('À toi'),
        playMoves(['h7h5']),
        until('chargé'),
      ),
    ],
  }),
  screen('line, guided', [...ALBIN, lineRow], {
    shows: button('Quitter la session'),
    sheets: [
      state('ended', button('Revoir la ligne'), PLAY_LINE),
      state(
        'ended, progress not kept',
        'text=ne garde pas ta progression',
        BROKEN_STORE,
        PLAY_LINE,
      ),
      state(
        'stepper, whole idea',
        DIALOG,
        PLAY_LINE,
        button('Revoir la ligne'),
        button('Coup suivant'),
        button('Coup suivant'),
        button('Tout lire'),
      ),
      state('stepper', button('Coup suivant'), PLAY_LINE, button('Revoir la ligne')),
      state(
        'stepper, idea',
        button('Coup suivant'),
        PLAY_LINE,
        button('Revoir la ligne'),
        button('Coup suivant'),
        button('Coup suivant'),
      ),
    ],
  }),
  screen('line, from memory', [...ALBIN, lineRow, PLAY_LINE], {
    answers: events(HISTORY),
    shows: button('Revoir la ligne'),
  }),
  screen('line, shown move', [...ALBIN, lineRow, until('Montrer'), button('Montrer')], {
    answers: events(HISTORY),
    shows: button('Quitter la session'),
  }),
  screen('review, opening name', [...DECKS, button('Commencer')], {
    shows: button('Montrer'),
    sheets: [
      state('answered', button('Suivant'), button('Montrer')),
      state('summary', 'text=Session terminée', playThrough('Terminer', true)),
    ],
  }),
  screen('review, trap', [...ALBIN, tab('Pièges'), button('Commencer')], {
    shows: button('Montrer'),
    sheets: [state('answered', button('Suivant'), button('Montrer'))],
  }),
];

const EXPLORE: readonly WalkStep[] = [TRAIN, button('Explorer'), until('Ajouter')];
const firstMove = 'main >> role=button[name=/ligne/] >> nth=0';

const EXPLORE_SCREENS: readonly WalkedScreen[] = [
  screen('explore', EXPLORE, {
    shows: button('Ajouter'),
    sheets: [
      state('all moves', DIALOG, buttonLike('^Tous les coups')),
      state(
        'five moves in',
        button('Ajouter'),
        firstMove,
        firstMove,
        firstMove,
        firstMove,
        firstMove,
      ),
      state('all moves, deeper', DIALOG, firstMove, firstMove, buttonLike('^Tous les coups')),
      state(
        'out of book',
        'text=Hors des ouvertures connues',
        playMoves(['h2h4', 'a7a5', 'h4h5', 'a5a4', 'h1h4']),
      ),
      state('line added', 'text=Ajoutée à', firstMove, button('Ajouter')),
      state('black', button('Ajouter'), button('Camp joué'), firstMove, firstMove),
    ],
  }),
  screen(
    'explore, refused line',
    [...EXPLORE, playMoves(['e2e4', 'c7c5', 'd2d4']), button('Ajouter')],
    {
      answers: { 'GET /api/deck-line-events': () => MY_LINES },
      shows: 'text=Mes lignes jouent déjà',
    },
  ),
  screen('explore, loading', [answerFetch('openings\\.json', NEVER), TRAIN, button('Explorer')], {
    isLoading: true,
    shows: 'role=status',
    conditions: ['plain'],
  }),
];

const GAMES = place('Parties');
const IMPORT_LICHESS: readonly WalkStep[] = [
  button("Site d'où importer"),
  { field: 'role=textbox[name=/Ton nom sur/]', text: PLAYER_NAME },
  button('Importer mes parties'),
];
const importing = (
  name: string,
  shows: string,
  response: string,
  ...after: readonly WalkStep[]
): WalkedScreen =>
  screen(
    `import, ${name}`,
    [GAMES, answerFetch('lichess\\.org', response), ...IMPORT_LICHESS, ...after],
    { shows },
  );

const CHESSCOM_MONTHS = {
  archives: [
    'https://api.chess.com/pub/player/moi/games/2026/10',
    'https://api.chess.com/pub/player/moi/games/2026/11',
  ],
};

const gameRow = (index: number): string =>
  `role=list[name="Liste de tes parties"] >> role=button >> nth=${String(index)}`;

const gamesScreen = (name: string, stored: StoredGames): WalkedScreen =>
  screen(name, [...withGames(stored), GAMES, until('Toutes les cadences')], {
    device: IMPORTED,
    shows: 'role=list[name="Liste de tes parties"]',
    sheets: [
      state(
        'import tab',
        button('Chercher les nouvelles'),
        tab('Importer'),
        button("Site d'où importer"),
      ),
    ],
  });

const gamePage = (
  name: string,
  stored: StoredGames,
  index: number,
  sheets: readonly WalkedSheet[] = [],
): WalkedScreen =>
  screen(
    `game, ${name}`,
    [
      ...withGames(stored),
      GAMES,
      until('Toutes les cadences'),
      gameRow(index),
      until('Position de départ'),
    ],
    {
      device: IMPORTED,
      shows: button('Retour à tes parties'),
      sheets,
    },
  );

const blunderJump = button('Gaffe ou occasion manquée suivante');

const GAMES_SCREENS: readonly WalkedScreen[] = [
  screen('games, none yet', [GAMES], {
    sheets: [state('lichess', button('Importer mes parties'), button("Site d'où importer"))],
  }),
  importing('running', button('Arrêter'), STALLED),
  importing('stopped', 'text=Import arrêté', STALLED, button('Arrêter')),
  importing('unknown player', 'text=ne connaît pas ce nom', answered(404, '')),
  importing('refused', 'text=demande une pause', answered(429, '')),
  screen(
    'import, offline',
    [GAMES, PRETEND_OFFLINE, answerFetch('lichess\\.org', UNREACHABLE), ...IMPORT_LICHESS],
    { shows: 'text=Pas de connexion' },
  ),
  importing('unreadable', 'text=illisible', answered(200, 'not json')),
  importing('nothing', 'text=Aucune partie à ce nom', answered(200, '')),
  screen(
    'import, months',
    [
      GAMES,
      answerFetch('api\\.chess\\.com.*archives', answered(200, CHESSCOM_MONTHS)),
      answerFetch('api\\.chess\\.com.*2026/10', NEVER),
      answerFetch('api\\.chess\\.com.*2026/11', answered(200, { games: [] })),
      { field: 'role=textbox[name=/Ton nom sur/]', text: PLAYER_NAME },
      button('Importer mes parties'),
      until('Mois '),
    ],
    { shows: 'role=progressbar' },
  ),
  gamesScreen('games', ANALYSED),
  gamesScreen('games, long names', WIDE_NAMED),
  gamesScreen('games, not analysed', UNANALYSED),
  screen('games, analysing', [HUNG_ENGINE, buttonLike('^Analyser mes')], {
    device: IMPORTED,
    shows: button('Arrêter'),
    steps: [...withGames(UNANALYSED), GAMES, HUNG_ENGINE, buttonLike('^Analyser')],
    sheets: [
      state('next in line', 'text=passe juste après', gameRow(1), button('Analyser cette partie')),
      state('stopped', 'text=Analyse arrêtée', button('Arrêter')),
    ],
  }),
  screen(
    'games, analysis failed',
    [...withGames(UNANALYSED), GAMES, BROKEN_ENGINE, buttonLike('^Analyser')],
    {
      device: IMPORTED,
      shows: "text=L'analyse a échoué",
    },
  ),
  gamePage('to replay', ANALYSED, 0, [
    state('first blunder', button('Coup suivant'), blunderJump),
    state('second blunder', button('Coup suivant'), blunderJump, blunderJump),
    state(
      'book exit',
      button('Coup suivant'),
      'main >> text=/sort du livre|livre s’arrête|Le livre/',
    ),
    state('replay', button('Montrer'), button('Rejouer mes coups'), until('Montrer')),
  ]),
  gamePage('nothing to replay', ANALYSED, 1),
  gamePage('not graded', ANALYSED, 2),
  gamePage('long names', WIDE_NAMED, 0, [
    state('first blunder', button('Coup suivant'), blunderJump),
  ]),
  gamePage('not analysed', UNANALYSED, 0, [
    state('running', button('Arrêter'), HUNG_ENGINE, button('Analyser cette partie')),
    state('failed', button("Réessayer l'analyse"), BROKEN_ENGINE, button('Analyser cette partie')),
  ]),
];

const PROGRESS = place('Progrès');
const PROGRESS_TABS: readonly WalkedSheet[] = [
  state('skills', PANEL, tab('Thèmes')),
  state('memory', PANEL, tab('Mémoire')),
  state('level', PANEL, tab('Niveau')),
];

const PROGRESS_SCREENS: readonly WalkedScreen[] = [
  screen('progress, new', [PROGRESS], { sheets: PROGRESS_TABS }),
  screen('progress', [...withGames(ANALYSED), PROGRESS], {
    device: IMPORTED,
    answers: events(HISTORY),
    data: WITH_AND_WITHOUT,
    sheets: [
      ...PROGRESS_TABS,
      state('all openings', PANEL, buttonLike('^Voir les')),
      state('nothing found', 'text=Aucune ouverture à ce nom', {
        field: 'role=searchbox',
        text: 'zzzzzz',
      }),
    ],
  }),
];

const CREDITS: readonly WalkStep[] = [GEAR, tab('Général'), button('Crédits')];

const CREDITS_SCREENS: readonly WalkedScreen[] = [
  screen('credits', CREDITS, {
    sheets: [
      state('wikipedia', PANEL, tab('Wikipédia')),
      state('stockfish', PANEL, tab('Stockfish')),
      state('art', PANEL, tab('Dessins')),
      state('digests', DIALOG, tab('Stockfish'), button('SHA-256 des fichiers distribués')),
    ],
  }),
];

// @FollowsBlueprint test-screen-walk
export const screenWalk: ScreenWalk = {
  now: TODAY,
  screens: [
    ...COACH_SCREENS,
    ...TRAINING_SCREENS,
    ...DECK_SCREENS,
    ...EXPLORE_SCREENS,
    ...GAMES_SCREENS,
    ...PROGRESS_SCREENS,
    ...CREDITS_SCREENS,
  ],
  routes: {
    coach: 'coach',
    train: 'train',
    games: 'games',
    game: 'game, to replay',
    progress: 'progress',
    'training-session': 'tactics',
    'review-session': 'review, trap',
    'line-session': 'line, guided',
    decks: 'decks, today',
    deck: 'deck, my lines',
    explore: 'explore',
    credits: 'credits',
  } satisfies Record<AppScreenKind, string>,
  leftOut: [],
  answers: {
    'GET /api/auth/session': () => SIGNED_IN,
    'GET /api/review-events': () => NO_EVENTS,
    'GET /api/deck-line-events': () => NO_EVENTS,
    'POST /api/review-events': () => ({ accepted: [] }),
    'POST /api/deck-line-events': () => ({ accepted: [] }),
  },
  keptFull: ['GET /api/auth/session'],
  banner: {
    steps: [
      answerFetch('/api/review-events', answered(401, {})),
      run("dispatchEvent(new Event('online'))"),
    ],
    shows: '[data-band]',
  },
  wrongScreens: [
    `text=${fr.decks['load-failure'].title}`,
    `text=${fr['load-failure'].title}`,
    `text=${fr.training['load-failure'].title}`,
  ],
  longestTexts: { openingName: MAX_OPENING_NAME_LENGTH },
};
