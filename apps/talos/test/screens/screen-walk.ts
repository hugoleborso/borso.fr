import {
  MAXIMUM_DECISION_COMMENT_LENGTH,
  MAXIMUM_DECISION_LINE_LENGTH,
  MAXIMUM_DECISION_OPTION_LENGTH,
} from '@domain/proposal.core';
import { focusTitleSchema } from '@domain/focus.core';
import { todoTextSchema } from '@domain/todo.core';
import {
  refuse,
  type Answers,
  type ScreenWalk,
  type WalkedScreen,
  type WalkedSheet,
  type WalkStep,
} from '../../../../scripts/screens/screen-walk.types';
import fr from '../../site/src/i18n/fr.json';
import { changeOperationSchema } from '../../api/src/memory/memory-changes.schema';
import { NOW, PROPOSALS, TODAY } from './band.fixture';
import { ANSWERS, NO_TEXT_PAGE, PAGE_PATH, SIGNED_OUT, UNREGISTERED } from './reads.fixture';

const SHORT_TEXT = changeOperationSchema.options[0].shape.title.maxLength ?? 0;
const TODO_TEXT = todoTextSchema.maxLength ?? 0;
const FOCUS_TEXT = focusTitleSchema.maxLength ?? 0;
const SERVER_ERROR = 500;
const RETRY_WAIT_MS = 1600;

const WITH_ROWS = ['usual', 'extreme'] as const;
const USUAL = ['usual'] as const;
const SHOWN = ['usual', 'extreme'] as const;

const button = (name: string): string => `role=button[name="${name}"]`;
const buttonLike = (name: string): string => `role=button[name=/${name}/]`;
const tab = (name: string): string => `role=button[name=/^${name}/]`;
const wait = (milliseconds: number): WalkStep => ({
  run: `new Promise((done) => setTimeout(done, ${String(milliseconds)}))`,
});
const whenDrawn = (selector: string, script: string): WalkStep => ({
  run: `new Promise((done, fail) => {
    let triesLeft = 100;
    const attempt = () => {
      const element = document.querySelector(${JSON.stringify(selector)});
      if (element !== null) { ${script} return; }
      triesLeft -= 1;
      if (triesLeft === 0) fail(new Error('finds no ' + ${JSON.stringify(selector)}));
      else setTimeout(attempt, 50);
    };
    attempt();
  })`,
});
const longPress = (selector: string): WalkStep =>
  whenDrawn(
    selector,
    `element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); setTimeout(done, 700);`,
  );
const drawn = (selector: string): WalkStep => whenDrawn(selector, 'done();');
const NO_OPENING: WalkStep = {
  run: `if (document.querySelector('[data-testid=opening]')) throw new Error('the opening animation plays with reduced motion')`,
};
const sheet = (name: string, ...steps: readonly WalkStep[]): WalkedSheet => ({
  name,
  steps,
  data: WITH_ROWS,
});
const state = (name: string, shows: string, ...steps: readonly WalkStep[]): WalkedSheet => ({
  name,
  steps,
  shows,
  data: WITH_ROWS,
});
const readAll = (name: string, ...steps: readonly WalkStep[]): WalkedSheet => ({
  name,
  steps: [...steps, '[data-read-all] >> visible=true'],
  data: ['extreme'],
});
const readLast = (name: string): WalkedSheet => ({
  name,
  steps: ['[data-read-all] >> visible=true >> nth=-1'],
  data: ['extreme'],
});
const failed = (...paths: readonly string[]): Answers =>
  Object.fromEntries(paths.map((path) => [`GET /api/${path}`, () => refuse(SERVER_ERROR)]));
const failedScreen = (
  name: string,
  address: string,
  answers: Answers,
  more: Partial<WalkedScreen> = {},
): WalkedScreen => ({
  name: `${name} failed`,
  address,
  answers,
  steps: [wait(RETRY_WAIT_MS)],
  shows: button('Réessayer'),
  data: USUAL,
  conditions: ['plain'],
  isFailed: true,
  ...more,
});

const DIALOG_TEXT_LINK = 'dialog[open]';
const PAGE_DRAWN = 'h1, main a, main button';
const TODO_ROW = '[data-todo-list] li p';
const DAY_ROW = 'main section li p';

const todayScreens: readonly WalkedScreen[] = [
  {
    route: '/',
    name: 'today',
    address: '/',
    steps: [NO_OPENING],
    shows: 'role=link[name="Réglages"]',
    sheets: [
      sheet('todo menu', longPress(DAY_ROW)),
      state('todo edited in place', button('Enregistrer'), longPress(DAY_ROW), button('Modifier')),
      state('week', 'section[aria-label="Semaine"]', button('Semaine')),
      sheet('week day', button('Semaine'), 'section[aria-label="Semaine"] li button'),
      state('focus', 'role=link[name="Focus de la semaine"]', button('Focus')),
      sheet('focus topic', button('Focus'), 'main section ul li button'),
      readAll('focus title', button('Focus'), 'main section ul li button'),
    ],
  },
  {
    name: 'today unplanned',
    address: '/',
    data: USUAL,
    answers: {
      'GET /api/day-plan': () => ({ plan: null }),
      'GET /api/week-load': () => ({ week: null }),
      'GET /api/focus': () => ({ updatedOn: null, items: [] }),
    },
    sheets: [
      { name: 'week', steps: [button('Semaine')], shows: 'text=Pas encore de semaine' },
      { name: 'focus', steps: [button('Focus')], shows: 'text=Pas de focus' },
    ],
  },
  {
    name: 'today with nothing left',
    address: '/',
    data: USUAL,
    answers: {
      'GET /api/day-plan': () => ({
        plan: { generatedAt: NOW, date: TODAY, place: null, meetings: [], todoIds: [] },
      }),
    },
  },
  failedScreen('today', '/', failed('day-plan', 'week-load', 'focus', 'topics', 'todos'), {
    sheets: [
      { name: 'week', steps: [button('Semaine'), wait(RETRY_WAIT_MS)], shows: button('Réessayer') },
      { name: 'focus', steps: [button('Focus'), wait(RETRY_WAIT_MS)], shows: button('Réessayer') },
    ],
  }),
];

const addTask: readonly WalkStep[] = [
  { field: 'role=textbox[name="Nouvelle tâche"]', text: 'Une tâche refusée' },
  button('Ajouter'),
];

const todoScreens: readonly WalkedScreen[] = [
  {
    route: 'TODO_LIST_ROUTES.main',
    name: 'todos',
    address: '/todos',

    sheets: [
      sheet('row menu', longPress(TODO_ROW)),
      state('row edited in place', button('Enregistrer'), longPress(TODO_ROW), button('Modifier')),
      state('by topic', '[data-todo-list] li', button('Par sujet')),
      sheet(
        'awaited menu',
        button('Par sujet'),
        longPress('[data-todo-list] a[href^="/commitments/"]'),
      ),
      {
        name: 'refused addition',
        steps: addTask,
        shows: '[role=alert]',
        data: USUAL,
        answers: { 'POST /api/todos': () => refuse(SERVER_ERROR) },
      },
    ],
  },
  {
    route: 'TODO_LIST_ROUTES.work',
    name: 'work todos address',
    address: '/work-todos',
    landsOn: '/todos',
    data: USUAL,
  },
  {
    name: 'todos unsorted',
    address: '/todos',
    data: USUAL,
    answers: { 'GET /api/topics': () => ({ generatedAt: null, topics: [] }) },
    sheets: [state('by topic', 'text=pas encore rangé', button('Par sujet'))],
  },
  failedScreen('todos', '/todos', failed('todos', 'work-todos')),
  {
    route: '`${TODO_LIST_ROUTES.main}/:id`',
    name: 'todo with commitment',
    data: SHOWN,
    address: '/todos/todo1',
    shows: 'role=button[name="Modifier"]',
    sheets: [
      sheet('menu', longPress('main h1')),
      state('editing', button('Enregistrer'), button('Modifier')),
      state('sources', 'role=button[name="Sources"]', button('Sources')),
      readAll('text'),
    ],
  },
  {
    name: 'todo with source',
    data: SHOWN,
    address: '/todos/todo2',
    shows: 'role=button[name="Modifier"]',
  },
  {
    route: '`${TODO_LIST_ROUTES.work}/:id`',
    name: 'work todo',
    data: SHOWN,
    address: '/work-todos/work0',
    shows: 'role=button[name="Modifier"]',
  },
  {
    name: 'todo not found',
    isFailed: true,
    address: '/todos/absent',
    data: USUAL,
    shows: 'text=Tâche introuvable',
  },
  failedScreen('todo', '/todos/todo1', failed('todos')),
];

const CHOICES_PROPOSAL = '/proposals/proposition-1';
const PLAIN_PROPOSAL = '/proposals/proposition-0';
const OPEN_LEARNING = buttonLike('^Ouvrir l.apprentissage');
const PENDING_LEARNING = '[data-proposal-list] li button';
const failedDecision: Answers = {
  'POST /api/proposals/:slug/decision': () => refuse(SERVER_ERROR),
};

const proposalScreens: readonly WalkedScreen[] = [
  {
    route: 'PROPOSALS_PATH',
    name: 'proposals',
    address: '/proposals',

    sheets: [
      sheet('card menu', longPress('[data-proposal-list] li button')),
      readAll('card text'),
      sheet('history', buttonLike('^Historique')),
      state('drafts view', 'role=link[name="Ouvrir"]', tab('Brouillons')),
      state(
        'draft deletion',
        'text=Supprimer ici',
        tab('Brouillons'),
        '[data-proposal-list] >> role=button[name="Supprimer"] >> nth=0',
      ),
      {
        name: 'refused decision',
        steps: ['[data-proposal-list] li button >> nth=0', wait(300)],
        shows: '[role=alert]',
        data: USUAL,
        answers: failedDecision,
      },
    ],
  },
  {
    route: 'LEARNINGS_PATH',
    name: 'learnings',
    address: '/learnings',

    sheets: [
      sheet('learning', OPEN_LEARNING),
      sheet('learning diff', OPEN_LEARNING, `dialog >> ${button('Diff')}`),
      sheet('learning comment', OPEN_LEARNING, `dialog >> ${button('Commenter')}`),
      sheet('row menu', longPress(PENDING_LEARNING)),
      sheet('decided', buttonLike('tranché')),
      sheet('decided learning', buttonLike('tranché'), `${DIALOG_TEXT_LINK} li button >> nth=0`),
      readAll('decided title', buttonLike('tranché'), `${DIALOG_TEXT_LINK} li button >> nth=0`),
    ],
  },
  failedScreen('proposals', '/proposals', failed('proposals', 'drafts')),
  {
    route: '`${PROPOSALS_PATH}/:slug`',
    name: 'proposal with choices',
    data: SHOWN,
    address: CHOICES_PROPOSAL,
    shows: button('Refuser'),
    sheets: [
      state('draft', button('Refuser'), button('Brouillon')),
      state('choices', 'section[aria-label="Choix"] li button', button('Choix')),
      state('comment', 'textarea', button('Commenter')),
      sheet('menu', longPress('main h1, main h2')),
      readAll('why'),
      readAll('draft viewer', button('Brouillon')),
    ],
  },
  {
    name: 'proposal without choices',
    data: SHOWN,
    address: PLAIN_PROPOSAL,
    shows: button('Accepter'),
    sheets: [state('comment', 'textarea', button('Commenter'))],
  },
  {
    name: 'proposal decided',
    data: SHOWN,
    address: '/proposals/proposition-100',
    shows: button('Revenir sur ma décision'),
  },
  {
    name: 'proposal long decision',
    address: '/proposals/proposition-100',
    data: ['extreme'],
    answers: {
      'GET /api/proposals': () =>
        PROPOSALS.filter((proposal) => proposal.slug === 'proposition-100'),
    },
  },
  {
    name: 'proposal not found',
    isFailed: true,
    address: '/proposals/absent',
    data: USUAL,
    shows: 'text=introuvable',
  },
  failedScreen('proposal', PLAIN_PROPOSAL, failed('proposals')),
];

const COMMITMENT = '/commitments/engagements/retour-acme-0';

const commitmentScreens: readonly WalkedScreen[] = [
  {
    route: 'COMMITMENT_LIST_ROUTE',
    name: 'commitments',
    address: '/commitments',

    sheets: [sheet('row menu', longPress('a[href^="/commitments/"]')), readAll('row text')],
  },
  failedScreen('commitments', '/commitments', failed('commitments')),
  {
    route: '`${COMMITMENT_LIST_ROUTE}/*`',
    name: 'commitment',
    data: SHOWN,
    address: COMMITMENT,
    shows: button('Supprimer'),
    sheets: [
      state('deletion', 'text=Supprimer cet engagement', button('Supprimer')),
      state('sources', 'role=button[name="Sources"]', button('Sources')),
      sheet('menu', longPress('main h1, main h3')),
      readAll('text'),
    ],
  },
  {
    name: 'commitment not found',
    isFailed: true,
    address: COMMITMENT,
    data: USUAL,
    answers: { 'GET /api/pages/*': () => refuse(404) },
    shows: 'text=Page introuvable',
  },
  failedScreen('commitment', COMMITMENT, failed('pages/*')),
];

const BRIEF = `/history/briefs/${TODAY}`;
const REVIEW = '/history/reviews/2026-S50';

const listScreens: readonly WalkedScreen[] = [
  {
    route: '/relations',
    name: 'relations',
    address: '/relations',
    sheets: [sheet('menu', longPress('main li a'))],
  },
  failedScreen('relations', '/relations', failed('birthdays')),
  {
    route: '/recurring',
    name: 'recurring',
    address: '/recurring',
    sheets: [sheet('menu', longPress('main li summary'))],
  },
  failedScreen('recurring', '/recurring', failed('recurring-tasks')),
  { route: 'ROUTINE_RUN_LIST_PATH', name: 'runs', address: '/runs' },
  failedScreen('runs', '/runs', failed('routine/runs')),
  {
    route: '/history',
    name: 'history',
    address: '/history',
    sheets: [sheet('menu', longPress('main li a'))],
  },
  { name: 'history reviews', address: '/history?view=reviews' },
  failedScreen('history', '/history', failed('history')),
  {
    route: '/history/briefs/:date',
    name: 'past brief',
    address: BRIEF,
    sheets: [sheet('menu', longPress('main h1'))],
  },
  {
    name: 'past brief not found',
    isFailed: true,
    address: BRIEF,
    data: USUAL,
    answers: { 'GET /api/history/briefs/:date': () => refuse(404) },
    steps: [wait(RETRY_WAIT_MS)],
    shows: 'text=Introuvable',
  },
  failedScreen('past brief', BRIEF, failed('history/briefs/:date')),
  { route: '/history/reviews/:week', name: 'weekly review', address: REVIEW },
  {
    route: '/drafts',
    name: 'drafts',
    address: '/drafts',
    sheets: [
      sheet('history', buttonLike('^Historique')),
      sheet('row menu', longPress('main ul a[href^="/drafts/"]')),
    ],
  },
  failedScreen('drafts', '/drafts', failed('drafts')),
  {
    route: '/drafts/:slug',
    name: 'draft',
    data: SHOWN,
    address: '/drafts/brouillon-1',
    shows: button('Copier'),
    sheets: [readAll('subject'), readLast('message')],
  },
  {
    name: 'draft to many',
    data: SHOWN,
    address: '/drafts/brouillon-0',
    shows: button('Copier'),
    sheets: [sheet('recipients', buttonLike('destinataires'))],
  },
  { name: 'draft sent', data: SHOWN, address: '/drafts/brouillon-9', shows: button('Copier') },
  {
    name: 'draft not found',
    isFailed: true,
    address: '/drafts/absent',
    data: USUAL,
    shows: 'text=Brouillon introuvable',
  },
];

const search: WalkStep = { field: 'role=searchbox[name="Rechercher"]', text: 'alice' };
const PAGE = `/brain/page/${PAGE_PATH}`;
const GRAPH = '/brain/graph';

const brainScreens: readonly WalkedScreen[] = [
  {
    route: 'BRAIN_ROUTE',
    name: 'brain',
    address: '/brain',
    shows: 'role=searchbox[name="Rechercher"]',
    sheets: [
      sheet('late pages', buttonLike('^En retard ·')),
      sheet('shortcut menu', longPress('nav a[href="/commitments"]')),
      state('results', 'main li a[href^="/brain/page/"]', search, wait(600)),
      sheet('result menu', search, wait(600), longPress('main li a[href^="/brain/page/"]')),
    ],
  },
  {
    name: 'brain search failed',
    isFailed: true,
    address: '/brain',
    data: USUAL,
    answers: failed('search'),
    steps: [search, wait(RETRY_WAIT_MS + 600)],
    shows: button('Réessayer'),
    conditions: ['plain'],
  },
  {
    route: '/brain/page/*',
    name: 'brain page',
    address: PAGE,

    sheets: [
      state('incoming links', 'main ul a', buttonLike('^Liens entrants')),
      state('outgoing links', 'main ul a', buttonLike('^Liens sortants')),
      sheet('link menu', buttonLike('^Liens sortants'), longPress('main ul a')),
      sheet('menu', longPress('main h1')),
      readAll('text'),
    ],
  },
  {
    name: 'brain page bare',
    address: PAGE,
    data: USUAL,
    answers: { 'GET /api/pages/*': () => NO_TEXT_PAGE },
  },
  {
    name: 'brain page not found',
    isFailed: true,
    address: PAGE,
    data: USUAL,
    answers: { 'GET /api/pages/*': () => refuse(404) },
    shows: 'text=Page introuvable',
  },
  failedScreen('brain page', PAGE, failed('pages/*')),
  {
    route: '/brain/graph',
    name: 'graph map',
    address: GRAPH,
    steps: [wait(800)],
    sheets: [
      state('list', 'main li', button('Liste')),
      state(
        'no match',
        'text=Aucune page ne correspond',
        { field: 'input[aria-label="Chercher une personne ou un projet"]', text: 'zzzz' },
        { key: 'Enter' },
      ),
      sheet('centre menu', longPress('main a[href^="/brain/page/"]')),
    ],
  },
  { name: 'graph topics', address: `${GRAPH}?view=topics` },
  {
    name: 'graph week',
    address: `${GRAPH}?view=week`,
    sheets: [state('links', 'main li', buttonLike('^Nouveaux liens'))],
  },
  failedScreen('graph', GRAPH, failed('graph')),
  failedScreen('graph topics', `${GRAPH}?view=topics`, failed('topics')),
];

const stubPasskeys = (body: string): WalkStep => ({
  run: `navigator.credentials.get = async () => { ${body} }; navigator.credentials.create = navigator.credentials.get`,
});
const stubNotifications = (permission: string, subscription: string): WalkStep => ({
  run: `Object.defineProperty(Notification, 'permission', { configurable: true, get: () => '${permission}' });
    Object.defineProperty(navigator.serviceWorker, 'ready', { configurable: true, get: () => Promise.resolve({ pushManager: { getSubscription: async () => ${subscription} } }) })`,
});
const toSettings: WalkStep = 'role=link[name="Réglages"]';
const notifications = (name: string, permission: string, subscription: string): WalkedScreen => ({
  name: `settings, notifications ${name}`,
  address: '/',
  landsOn: '/settings',
  data: USUAL,
  steps: [stubNotifications(permission, subscription), toSettings, wait(200)],
  shows: 'text=Notifications',
});
const signIn = button('Se connecter avec une passkey');

const sessionScreens: readonly WalkedScreen[] = [
  {
    route: 'FOCUS_PATH',
    name: 'focus choice',
    address: '/focus',
    shows: button('Valider le focus'),
    sheets: [
      state(
        'own subject',
        button('Valider le focus'),
        { field: 'role=textbox[name="Ton propre sujet"]', text: 'Ranger le garage' },
        button('Ajouter'),
      ),
      {
        name: 'refused validation',
        steps: [button('Valider le focus'), wait(300)],
        shows: '[role=alert]',
        data: USUAL,
        answers: { 'PUT /api/focus': () => refuse(SERVER_ERROR) },
      },
    ],
  },
  failedScreen('focus choice', '/focus', failed('focus', 'focus/candidates')),
  failedScreen('talk', '/talk', failed('messages/claude-code'), { route: 'TALK_PATH' }),
  {
    route: '/settings',
    name: 'settings',
    address: '/settings',
    sheets: [
      sheet('passkeys', buttonLike('^Passkeys')),
      sheet('last scan', button('Dernier scan')),
    ],
  },
  notifications('offered', 'default', 'null'),
  notifications('enabled', 'granted', '({ endpoint: "https://push.example.com" })'),
  failedScreen('settings', '/settings', failed('today', 'auth/passkeys')),
  {
    route: '/login',
    name: 'login',
    address: '/login',
    data: USUAL,
    answers: { 'GET /api/session': () => SIGNED_OUT },
    shows: signIn,
    sheets: [
      {
        name: 'cancelled',
        steps: [stubPasskeys(`throw new DOMException('no', 'NotAllowedError')`), signIn, wait(300)],
        shows: '[role=alert]',
        answers: {
          'POST /api/auth/login/options': () => ({ challenge: 'AAAA', rpId: 'localhost' }),
        },
      },
      {
        name: 'refused',
        steps: [signIn, wait(300)],
        shows: '[role=alert]',
        answers: { 'POST /api/auth/login/options': () => refuse(401) },
      },
    ],
  },
  {
    name: 'registration',
    address: '/login',
    data: USUAL,
    answers: { 'GET /api/session': () => UNREGISTERED },
    shows: button('Créer la passkey'),
    sheets: [
      {
        name: 'wrong code',
        steps: [
          { field: '#bootstrap-code', text: 'mauvais' },
          button('Créer la passkey'),
          wait(300),
        ],
        shows: '[role=alert]',
        answers: { 'POST /api/auth/registration/options': () => refuse(401) },
      },
    ],
  },
  {
    name: 'signed out home',
    address: '/',
    landsOn: '/login',
    data: USUAL,
    answers: { 'GET /api/session': () => SIGNED_OUT },
  },
  { route: '*', name: 'unknown address', address: '/zzz', landsOn: '/', data: USUAL },
];

// @FollowsBlueprint test-screen-walk
const NOT_FOUND_TEXTS = [
  fr['brain.page.not-found'],
  fr['todo.detail.not-found'],
  fr['drafts.not-found'],
  fr['history.not-found'],
  fr['proposals.not-found'],
];

export const screenWalk: ScreenWalk = {
  now: NOW,
  wrongScreens: [
    '[data-testid=opening]',
    '[data-load-failed]',
    ...NOT_FOUND_TEXTS.map((text) => `main >> text="${text}"`),
  ],
  leftOut: [],
  answers: ANSWERS,
  longestTexts: {
    text: TODO_TEXT,
    storedText: TODO_TEXT,
    title: SHORT_TEXT,
    subject: SHORT_TEXT,
    reason: SHORT_TEXT,
    advice: SHORT_TEXT,
    evening: SHORT_TEXT,
    sport: SHORT_TEXT,
    place: SHORT_TEXT,
    name: SHORT_TEXT,
    counterpartName: SHORT_TEXT,
    action: SHORT_TEXT,
    cadence: SHORT_TEXT,
    routine: SHORT_TEXT,
    what: SHORT_TEXT,
    role: SHORT_TEXT,
    employeur: SHORT_TEXT,
    ville: SHORT_TEXT,
    recap: SHORT_TEXT,
    excerpt: SHORT_TEXT,
    markdown: MAXIMUM_DECISION_COMMENT_LENGTH,
    body: MAXIMUM_DECISION_COMMENT_LENGTH,
    draft: MAXIMUM_DECISION_COMMENT_LENGTH,
    why: MAXIMUM_DECISION_COMMENT_LENGTH,
    options: MAXIMUM_DECISION_OPTION_LENGTH,
    decisions: MAXIMUM_DECISION_LINE_LENGTH,
    'GET /api/focus title': FOCUS_TEXT,
    'GET /api/focus why': FOCUS_TEXT,
    'GET /api/focus/candidates title': FOCUS_TEXT,
    'GET /api/focus/candidates why': FOCUS_TEXT,
  },
  screens: [
    ...todayScreens,
    ...todoScreens,
    ...proposalScreens,
    ...commitmentScreens,
    ...listScreens,
    ...brainScreens,
    ...sessionScreens,
  ].map((screen) => ({
    ...screen,
    steps: [drawn(PAGE_DRAWN), ...(screen.steps ?? [])],
    data: screen.data ?? [...SHOWN, 'none'],
  })),
};
