import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import type { CompetitionPhase } from '@domain/competition.types';
import {
  type Answers,
  refuse,
  type ScreenData,
  type ScreenWalk,
  type WalkedScreen,
  type WalkedSheet,
  type WalkStep,
} from '../../../../scripts/screens/screen-walk.types';
import common from '@site/i18n/fr/common.json';
import {
  BOARDS,
  CHARTS_ID,
  CROSSED_ID,
  FRESH_BOARD,
  OWN_BOARD,
  OWN_ID,
  SMALL_ID,
  WAITING_ID,
  WIDE_BOARD,
} from './boards.fixture';
import {
  ADOPTED_ID,
  BARE_ID,
  BEFORE_STANDINGS,
  DISCARDED_ID,
  DONE_ID,
  type Member,
  meIn,
  NOW_BY_PHASE,
  OWN_SUCCESS_ID,
  OWN_TASK_ID,
  PHOTO_SUCCESS_ID,
  PRIVATE_SUCCESS_ID,
  standingsOf,
  SUCCESSES,
  tasksAt,
  VIEWER,
  VOTE_ASKED_ID,
  VOTE_CAST_ID,
  VOTE_REFUSED_ID,
} from './month.fixture';
import type { ScreenName } from '@site/lib/navigation.core';
import { CLIENT_NAME_LENGTH, CONSENT, GRANTS, TEAM, TEAM_MEMBER_NAME } from './team.fixture';

const AFTER_RETRY: WalkStep = { run: 'new Promise((done) => setTimeout(done, 2500))' };
const ONCE_QUIET: WalkStep = {
  run: 'new Promise((done) => { let quiet = 0; new MutationObserver(() => { quiet = 0; }).observe(document.body, { subtree: true, childList: true, attributes: true }); const look = () => (++quiet > 8 ? done() : setTimeout(look, 50)); look(); })',
};
const WITH_ROWS: readonly ScreenData[] = ['usual', 'extreme'];
const EMPTY_ONLY: readonly ScreenData[] = ['none'];
const DIALOG = '[role=dialog], [role=alertdialog], dialog[open]';
const LOAD_FAILED = `text=${common['load-failure']}`;
const DAYS_SO_FAR = 17;
const DAYS_OF_JANUARY = 31;
const BIG_SCALE = 100;

const button = (name: string): string => `role=button[name="${name}"]`;
const buttonLike = (name: string): string => `role=button[name=/${name}/]`;
const radio = (name: string): string => `label:has-text("${name}")`;
const heading = (name: string): string => `role=heading[name=/${name}/]`;

const MEMBER_ONLY: Member = { ...VIEWER, isAdmin: false };
const NO_GOAL: Member = { ...VIEWER, goalPoints: null };
const BIG_GOAL: Member = { ...VIEWER, goalPoints: INPUT_BOUNDS.goalPoints.maximum };
const WIDE: Member = { ...VIEWER, pseudo: 'W'.repeat(INPUT_BOUNDS.pseudoLength.maximum) };

function answersFor(phase: CompetitionPhase, member: Member | null = VIEWER): Answers {
  return {
    'GET /api/me': ({ data }) =>
      meIn(phase, data === 'extreme' && member === VIEWER ? BIG_GOAL : member),
    'GET /api/tasks': () => tasksAt(NOW_BY_PHASE[phase]),
  };
}

const dayCountOf = (phase: CompetitionPhase): number =>
  phase === 'over' ? DAYS_OF_JANUARY : DAYS_SO_FAR;

function standingsIn(phase: CompetitionPhase): Answers {
  return {
    'GET /api/standings': ({ data }) =>
      phase === 'before'
        ? BEFORE_STANDINGS
        : standingsOf(dayCountOf(phase), data === 'extreme' ? BIG_SCALE : 1),
  };
}

interface Opening {
  readonly name: string;
  readonly address: string;
  readonly shows: string;
  readonly isFailed?: boolean;
  readonly phase?: CompetitionPhase;
  readonly member?: Member | null;
  readonly steps?: readonly WalkStep[];
  readonly answers?: Answers;
  readonly data?: readonly ScreenData[];
  readonly keptFull?: readonly string[];
  readonly sheets?: readonly WalkedSheet[];
}

function screen({ phase = 'running', member = VIEWER, ...opening }: Opening): WalkedScreen {
  const isUnreadable = opening.shows === LOAD_FAILED;
  return {
    data: WITH_ROWS,
    isFailed: isUnreadable,
    ...opening,
    steps: [ONCE_QUIET, ...(opening.steps ?? []), ...(isUnreadable ? [AFTER_RETRY] : [])],
    now: NOW_BY_PHASE[phase],
    answers: { ...answersFor(phase, member), ...standingsIn(phase), ...opening.answers },
  };
}

const sheet = (
  name: string,
  steps: readonly WalkStep[],
  options: Omit<WalkedSheet, 'name' | 'steps'> = {},
): WalkedSheet => ({ name, steps, ...options });

const refusedRead = (path: string): Answers => ({ [`GET ${path}`]: () => refuse(500) });

const type = (field: string, text: string): WalkStep => ({ field, text });

const picture = (width: number, height: number): WalkStep => ({
  run: `document.querySelectorAll('dialog img').forEach((image) => { image.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}"><rect width="100%" height="100%" fill="gray"/></svg>'; })`,
});

const pickFile = (selector: string, width: number, height: number): WalkStep => ({
  run: `(async () => { const canvas = document.createElement('canvas'); canvas.width = ${String(width)}; canvas.height = ${String(height)}; canvas.getContext('2d').fillRect(0, 0, ${String(width)}, ${String(height)}); const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg')); const input = document.querySelector('${selector}'); const transfer = new DataTransfer(); transfer.items.add(new File([blob], 'photo.jpg', { type: 'image/jpeg' })); input.files = transfer.files; input.dispatchEvent(new Event('change', { bubbles: true })); })()`,
});

const AS_IPHONE: WalkStep = {
  run: "Object.defineProperty(navigator, 'userAgent', { configurable: true, get: () => 'Mozilla/5.0 (iPhone)' }); dispatchEvent(new PopStateEvent('popstate'))",
};

const SIGN_UP: readonly WalkStep[] = [
  type('input[name=pseudo]', 'Pantoufle'),
  type('input[name=password]', 'motdepasse'),
  button('Rejoindre le défi'),
];

const signedOut = (
  name: string,
  shows: string,
  steps: readonly WalkStep[] = [],
  answers: Answers = {},
): WalkedScreen =>
  screen({ name, address: '/', shows, member: null, steps, answers, data: ['usual'] });

const ENTRANCE_SCREENS: readonly WalkedScreen[] = [
  signedOut('entrance', button('Rejoindre le défi')),
  signedOut('entrance, missing fields', 'role=textbox[name=/Pseudo/] >> nth=0', [
    button('Rejoindre le défi'),
  ]),
  signedOut('entrance, sign in', button('Entrer'), [radio('Se connecter')]),
  signedOut(
    'entrance, refused',
    'role=alert',
    [
      radio('Se connecter'),
      type('input[name=pseudo]', 'Pantoufle'),
      type('input[name=password]', 'motdepasse'),
      button('Entrer'),
    ],
    { 'POST /api/accounts/sign-in': () => refuse(429, { error: 'too-many-attempts' }) },
  ),
  signedOut('entrance, unreadable session', LOAD_FAILED, [], refusedRead('/api/me')),
  ...(['before', 'running'] as const).flatMap((phase) => {
    const goal = (name: string, shows: string, steps: readonly WalkStep[]): WalkedScreen =>
      screen({
        name: `goal invitation ${phase}${name}`,
        address: '/',
        shows,
        phase,
        member: null,
        steps: [...SIGN_UP, ...steps],
        answers: { 'POST /api/accounts/sign-up': () => ({ member: NO_GOAL }) },
        data: ['usual'],
      });
    return [
      goal('', button('Plus tard'), []),
      goal(', refused', 'text=Un nombre entier', [button('Valider')]),
    ];
  }),
];

const CONSENT_ADDRESS =
  '/?client_id=assistant&sig=signature&exp=4102444800&redirect_uri=https%3A%2F%2Fclaude.ai%2Fapi%2Fmcp%2Fcallback';

const CONSENT_SCREENS: readonly WalkedScreen[] = [
  screen({ name: 'consent', address: CONSENT_ADDRESS, shows: button('Autoriser') }),
  screen({
    name: 'consent, refused answer',
    address: CONSENT_ADDRESS,
    shows: 'role=alert',
    steps: [button('Autoriser')],
    answers: { 'POST /api/oauth/consent': () => refuse(500) },
  }),
  screen({
    name: 'consent, expired',
    address: '/?client_id=assistant&sig=signature&exp=1',
    shows: 'text=Demande expirée',
    data: ['usual'],
  }),
  screen({
    name: 'consent, unreachable',
    address: CONSENT_ADDRESS,
    shows: LOAD_FAILED,
    answers: refusedRead('/api/oauth/consent'),
    data: ['usual'],
  }),
];

const GOAL_SHEET = sheet('goal', [button('Choisir mon objectif')]);

const COUNTDOWN_SCREENS: readonly WalkedScreen[] = [
  screen({
    name: 'countdown',
    address: '/',
    phase: 'before',
    shows: heading('Début dans'),
    data: ['usual', 'extreme', 'none'],
  }),
  screen({
    name: 'countdown, wide pseudo',
    address: '/',
    phase: 'before',
    member: WIDE,
    shows: heading('Début dans'),
    data: ['usual'],
  }),
  screen({
    name: 'countdown, no goal',
    address: '/',
    phase: 'before',
    member: NO_GOAL,
    shows: heading('Début dans'),
    sheets: [
      GOAL_SHEET,
      sheet('goal refused', [button('Choisir mon objectif'), button('Valider')]),
    ],
  }),
];

const STANDINGS_VIEWS = ['jours', 'course', 'records', 'tableaux'] as const;

const STANDINGS_SCREENS: readonly WalkedScreen[] = [
  ...(['running', 'over'] as const).flatMap((phase) => [
    screen({ name: `standings ${phase}`, address: '/', phase, shows: 'role=list >> nth=0' }),
    ...STANDINGS_VIEWS.map((view) =>
      screen({
        name: `standings ${phase}, ${view}`,
        address: `/?ecran=classement&vue=${view}`,
        phase,
        shows: 'main section >> nth=1',
      }),
    ),
    screen({
      name: `standings ${phase}, nobody scored`,
      address: '/',
      phase,
      data: EMPTY_ONLY,
      shows: phase === 'over' ? 'text=/Personne n.a marqué/ >> nth=0' : 'text=Tout reste à faire',
    }),
    screen({
      name: `standings ${phase}, empty course`,
      address: '/?ecran=classement&vue=course',
      phase,
      data: EMPTY_ONLY,
      shows: 'main section >> nth=1',
    }),
  ]),
  screen({
    name: 'standings running, wide pseudo',
    address: '/',
    member: WIDE,
    shows: 'role=list >> nth=0',
    data: ['usual'],
  }),
  screen({
    name: 'standings running, no goal',
    address: '/',
    member: NO_GOAL,
    shows: button('Choisir mon objectif'),
    sheets: [GOAL_SHEET],
  }),
  screen({
    name: 'standings, unreadable',
    address: '/',
    shows: LOAD_FAILED,
    answers: refusedRead('/api/standings'),
    data: ['usual'],
  }),
];

const PROPOSE = 'Proposer une tâche';

const PROPOSAL_SHEETS: readonly WalkedSheet[] = [
  sheet('proposal', [button(PROPOSE)]),
  sheet('proposal, no title', [button(PROPOSE), 'dialog >> role=button[name="Proposer"]']),
  sheet(
    'proposal, refused',
    [
      button(PROPOSE),
      type('dialog input[name=title]', 'Ranger'),
      'dialog >> role=button[name="Proposer"]',
    ],
    { answers: { 'POST /api/tasks': () => refuse(500) } },
  ),
];

interface TaskOpening {
  readonly name: string;
  readonly id: string;
  readonly view?: string;
  readonly phase?: CompetitionPhase;
  readonly member?: Member;
  readonly steps?: readonly WalkStep[];
  readonly answers?: Answers;
  readonly data?: readonly ScreenData[];
}

function task({ name, id, view = '', ...opening }: TaskOpening): WalkedScreen {
  return screen({
    ...opening,
    name: `task, ${name}`,
    address: `/?ecran=taches${view}&tache=${id}`,
    shows: DIALOG,
    keptFull: ['GET /api/tasks'],
  });
}

const VOTING = '&vue=au-vote';

const TASK_DETAILS: readonly WalkedScreen[] = [
  task({ name: 'to declare', id: ADOPTED_ID }),
  task({
    name: 'to declare, detail',
    id: ADOPTED_ID,
    steps: [button('Tout lire')],
    data: ['extreme'],
  }),
  task({ name: 'limit change', id: ADOPTED_ID, steps: [button('Changer la limite')] }),
  task({
    name: 'limit change, detail',
    id: ADOPTED_ID,
    steps: [button('Changer la limite'), button('Tout lire')],
    data: ['extreme'],
  }),
  task({ name: 'done', id: DONE_ID }),
  task({ name: 'without detail', id: BARE_ID }),
  task({ name: 'member', id: ADOPTED_ID, member: MEMBER_ONLY }),
  task({ name: 'before', id: ADOPTED_ID, phase: 'before' }),
  task({ name: 'discarded', id: DISCARDED_ID, view: '&vue=ecartees' }),
  task({ name: 'vote asked', id: VOTE_ASKED_ID, view: VOTING }),
  task({ name: 'vote out of bounds', id: VOTE_ASKED_ID, view: VOTING, steps: [button('Voter')] }),
  task({
    name: 'vote refused by the server',
    id: VOTE_ASKED_ID,
    view: VOTING,
    steps: [button('Refuser')],
    answers: { 'PUT /api/tasks/:id/vote': () => refuse(409, { error: 'vote-closed' }) },
  }),
  task({ name: 'vote cast', id: VOTE_CAST_ID, view: VOTING }),
  task({
    name: 'vote changed',
    id: VOTE_CAST_ID,
    view: VOTING,
    steps: [button('Changer mon vote')],
  }),
  task({ name: 'own', id: OWN_TASK_ID, view: VOTING }),
  task({
    name: 'own, asks before the deletion',
    id: OWN_TASK_ID,
    view: VOTING,
    steps: [button('Supprimer cette tâche')],
  }),
  task({
    name: 'own, deletion refused by the server',
    id: OWN_TASK_ID,
    view: VOTING,
    steps: [button('Supprimer cette tâche'), 'role=button[name="Supprimer"]'],
    answers: { 'DELETE /api/tasks/:id': () => refuse(409, { error: 'vote-closed' }) },
  }),
  task({ name: 'vote refusal cast', id: VOTE_REFUSED_ID, view: VOTING }),
  task({ name: 'vote, member', id: VOTE_ASKED_ID, view: VOTING, member: MEMBER_ONLY }),
];

const TASK_VIEWS = [
  { name: 'to do', view: '', empty: 'text=Aucune tâche prête >> visible=true >> nth=0' },
  { name: 'voting', view: VOTING, empty: 'text=Aucun vote en cours >> visible=true' },
  { name: 'discarded', view: '&vue=ecartees', empty: 'text=/Rien d.écarté/ >> visible=true' },
] as const;

const TASK_SCREENS: readonly WalkedScreen[] = [
  ...(['before', 'running', 'over'] as const).flatMap((phase) =>
    TASK_VIEWS.flatMap(({ name, view, empty }) => [
      screen({
        name: `tasks ${phase}, ${name}`,
        address: `/?ecran=taches${view}`,
        phase,
        shows: 'main li >> visible=true >> nth=0',
        ...(phase === 'running' && name === 'to do' ? { sheets: PROPOSAL_SHEETS } : {}),
      }),
      screen({
        name: `tasks ${phase}, ${name}, empty`,
        address: `/?ecran=taches${view}`,
        phase,
        data: EMPTY_ONLY,
        shows: empty,
      }),
    ]),
  ),
  ...TASK_DETAILS,
  screen({
    name: 'tasks, unreadable',
    address: '/?ecran=taches',
    shows: LOAD_FAILED,
    answers: refusedRead('/api/tasks'),
    data: ['usual'],
  }),
];

const DECLARE = '/?ecran=cest-fait';
const PICKED = `${DECLARE}&tache=${ADOPTED_ID}`;
const ALBUM = 'input[type=file]:not([capture])';
const PICK_WIDE = pickFile(ALBUM, 3000, 1000);
const PICK_TALL = pickFile(ALBUM, 1000, 3000);
const SUBMIT = 'main button[type=submit]';

const DECLARE_SCREENS: readonly WalkedScreen[] = [
  screen({ name: 'declare, choice', address: DECLARE, shows: 'main form >> visible=true' }),
  screen({ name: 'declare, picked', address: PICKED, shows: SUBMIT }),
  screen({
    name: 'declare, wide photo',
    address: PICKED,
    shows: 'img[alt=Photo]',
    steps: [PICK_WIDE],
  }),
  screen({
    name: 'declare, tall photo',
    address: PICKED,
    shows: 'img[alt=Photo]',
    steps: [PICK_TALL],
  }),
  screen({
    name: 'declare, refused',
    address: PICKED,
    shows: 'role=alert',
    steps: [SUBMIT],
    answers: { 'POST /api/successes': () => refuse(409, { error: 'limit-reached' }) },
  }),
  screen({
    name: 'declare, refused with a photo',
    address: PICKED,
    shows: 'role=alert',
    steps: [PICK_TALL, SUBMIT, AFTER_RETRY],
    answers: { 'POST /api/photos/sign': () => refuse(500) },
  }),
  screen({
    name: 'declare, won',
    address: `${DECLARE}&succes=${OWN_SUCCESS_ID}`,
    shows: 'role=status',
    keptFull: ['GET /api/successes'],
  }),
  screen({
    name: 'declare, nothing ready',
    address: DECLARE,
    shows: button('Voir les tâches'),
    data: EMPTY_ONLY,
  }),
  screen({
    name: 'declare, before the month',
    address: DECLARE,
    phase: 'before',
    shows: button('Voir les tâches'),
    data: ['usual'],
  }),
  screen({
    name: 'declare, after the month',
    address: DECLARE,
    phase: 'over',
    shows: button('Voir le palmarès'),
    data: ['usual'],
  }),
  screen({
    name: 'declare, unreadable',
    address: DECLARE,
    shows: LOAD_FAILED,
    answers: refusedRead('/api/successes'),
    data: ['usual'],
  }),
];

const FEED = '/?ecran=fil';
const proof = (id: string): string => `${FEED}&succes=${id}`;
const refusal = (id: string): string => `${FEED}&vue=refus&succes=${id}`;
const FEED_KEPT = ['GET /api/successes'];

function opened(
  name: string,
  address: string,
  steps: readonly WalkStep[] = [],
  answers: Answers = {},
): WalkedScreen {
  return screen({
    name: `feed, ${name}`,
    address,
    shows: DIALOG,
    steps,
    answers,
    keptFull: FEED_KEPT,
  });
}

const SEND_REFUSAL = 'dialog button[type=submit]';

const FEED_SCREENS: readonly WalkedScreen[] = [
  screen({ name: 'feed', address: FEED, shows: 'main li >> nth=0' }),
  screen({ name: 'feed, member', address: FEED, member: MEMBER_ONLY, shows: 'main li >> nth=0' }),
  screen({
    name: 'feed, refusal reason',
    address: FEED,
    member: MEMBER_ONLY,
    shows: DIALOG,
    steps: [`${button('Tout lire')} >> nth=0`],
    data: ['extreme'],
  }),
  screen({
    name: 'feed, after the month',
    address: FEED,
    phase: 'over',
    shows: 'main li >> nth=0',
  }),
  ...(['before', 'running', 'over'] as const).map((phase) =>
    screen({
      name: `feed ${phase}, empty`,
      address: FEED,
      phase,
      data: EMPTY_ONLY,
      shows: 'text=/Dès le|Tout reste|Personne/ >> nth=0',
    }),
  ),
  opened('wide proof', proof(PHOTO_SUCCESS_ID), [picture(3000, 1000)]),
  opened('tall proof', proof(PHOTO_SUCCESS_ID), [picture(1000, 3000)]),
  opened('private proof', proof(PRIVATE_SUCCESS_ID)),
  opened('refusal', refusal(PHOTO_SUCCESS_ID), [picture(1000, 3000)]),
  opened('refusal without reason', refusal(PHOTO_SUCCESS_ID), [picture(1000, 3000), SEND_REFUSAL]),
  opened('refusal without photo', refusal(PRIVATE_SUCCESS_ID)),
  opened(
    'refusal refused',
    refusal(PHOTO_SUCCESS_ID),
    [picture(1000, 3000), type('dialog textarea', 'Ce n’est pas fait'), SEND_REFUSAL],
    {
      'POST /api/successes/:id/refusal': () => refuse(409, { error: 'success-already-refused' }),
    },
  ),
  screen({
    name: 'feed, unreadable',
    address: FEED,
    shows: LOAD_FAILED,
    answers: refusedRead('/api/successes'),
    data: ['usual'],
  }),
];

const ME_ADDRESS = '/?ecran=moi';
const TEAM_ADDRESS = `${ME_ADDRESS}&vue=equipe`;
const ASSISTANT = '/?ecran=assistant';
const TEAM_ROW = `main li >> ${buttonLike(TEAM_MEMBER_NAME)}`;
const TEAM_ROW_EXTREME = 'main li button >> visible=true >> nth=6';
const PORTRAIT_INPUT = 'input[aria-label="Choisir une photo"]';

const teamSheets = (row: string, data: readonly ScreenData[]): readonly WalkedSheet[] => [
  sheet('member', [row], { data }),
  sheet('new password', [row, button('Nouveau mot de passe')], { data }),
  sheet('password given', [row, button('Nouveau mot de passe'), button('Donner')], { data }),
  sheet(
    'password copied',
    [row, button('Nouveau mot de passe'), button('Donner'), button('Copier')],
    {
      data,
    },
  ),
  sheet('admin refused', [row, buttonLike('Nommer admin|Retirer des admins')], {
    data,
    answers: { 'PUT /api/members/:id/admin': () => refuse(403, { error: 'own-admin-rights' }) },
  }),
];

const ME_SCREENS: readonly WalkedScreen[] = [
  ...(['before', 'running', 'over'] as const).map((phase) =>
    screen({ name: `me ${phase}`, address: ME_ADDRESS, phase, shows: button('Se déconnecter') }),
  ),
  screen({
    name: 'me, member',
    address: ME_ADDRESS,
    member: MEMBER_ONLY,
    shows: button('Se déconnecter'),
  }),
  screen({
    name: 'me, no goal',
    address: ME_ADDRESS,
    phase: 'before',
    member: NO_GOAL,
    shows: button('Choisir mon objectif'),
    sheets: [GOAL_SHEET],
  }),
  screen({
    name: 'me, goal change',
    address: ME_ADDRESS,
    phase: 'before',
    shows: buttonLike('Changer mon objectif'),
    sheets: [sheet('goal', [buttonLike('Changer mon objectif')])],
  }),
  screen({
    name: 'me, wide pseudo',
    address: ME_ADDRESS,
    member: WIDE,
    shows: button('Se déconnecter'),
    data: ['usual'],
  }),
  screen({
    name: 'me, portrait refused',
    address: ME_ADDRESS,
    shows: 'role=alert',
    steps: [pickFile(PORTRAIT_INPUT, 1000, 1000), AFTER_RETRY],
    answers: { 'POST /api/photos/sign': () => refuse(500) },
  }),
  screen({
    name: 'me, sign out refused',
    address: ME_ADDRESS,
    shows: 'role=alert',
    steps: [button('Se déconnecter')],
    answers: { 'POST /api/accounts/sign-out': () => refuse(500) },
  }),
  screen({
    name: 'me, install for alerts',
    address: ME_ADDRESS,
    shows: DIALOG,
    steps: [AS_IPHONE, 'role=switch'],
  }),
  screen({
    name: 'team',
    address: TEAM_ADDRESS,
    shows: TEAM_ROW_EXTREME,
    sheets: [...teamSheets(TEAM_ROW, ['usual']), ...teamSheets(TEAM_ROW_EXTREME, ['extreme'])],
  }),
  screen({
    name: 'team, unreadable',
    address: TEAM_ADDRESS,
    shows: LOAD_FAILED,
    answers: refusedRead('/api/members'),
    data: ['usual'],
  }),
  screen({
    name: 'assistant',
    address: ASSISTANT,
    shows: 'main li >> visible=true >> nth=0',
    sheets: [
      sheet('disconnect', [`${buttonLike('Déconnecter')} >> nth=0`]),
      sheet(
        'disconnect refused',
        [`${buttonLike('Déconnecter')} >> nth=0`, 'dialog >> role=button[name="Déconnecter"]'],
        { answers: { 'DELETE /api/assistant-grants/:id': () => refuse(500) } },
      ),
    ],
  }),
  screen({
    name: 'assistant, address copied',
    address: ASSISTANT,
    shows: 'main li >> visible=true >> nth=0',
    steps: [button('Copier')],
  }),
  screen({
    name: 'assistant, none',
    address: ASSISTANT,
    member: MEMBER_ONLY,
    shows: 'text=Aucun assistant connecté >> visible=true',
    data: EMPTY_ONLY,
  }),
  screen({
    name: 'assistant, unreadable',
    address: ASSISTANT,
    shows: LOAD_FAILED,
    answers: refusedRead('/api/assistant-grants'),
    data: ['usual'],
  }),
];

const BOARD_LIST = '/?ecran=tableaux';
const board = (id: string): string => `${BOARD_LIST}&tableau=${id}`;
const DRAFT = `${board(OWN_ID)}&version=brouillon`;
const BOARD_KEPT = ['GET /api/boards', 'GET /api/successes', 'GET /api/tasks'];
const OWN_ONLY: Answers = {
  'GET /api/boards': () => ({ boards: [OWN_BOARD], members: BOARDS.members }),
};
const FRESH_ONLY: Answers = {
  'GET /api/boards': () => ({ boards: [FRESH_BOARD], members: BOARDS.members }),
};
const FIRST_FREE = `${button('Ajouter un composant')} >> nth=0`;

interface BoardOpening {
  readonly name: string;
  readonly address: string;
  readonly shows?: string;
  readonly phase?: CompetitionPhase;
  readonly steps?: readonly WalkStep[];
  readonly answers?: Answers;
  readonly sheets?: readonly WalkedSheet[];
}

function onBoard({ name, shows = 'main', ...opening }: BoardOpening): WalkedScreen {
  return screen({
    ...opening,
    name: `board, ${name}`,
    shows,
    keptFull: BOARD_KEPT,
  });
}

const ENLARGED = [
  { board: SMALL_ID, components: ['text', 'number', 'light', 'shares', 'bars', 'line'] },
  { board: CHARTS_ID, components: ['bubbles'] },
  { board: CROSSED_ID, components: ['heat', 'relief'] },
] as const;

const EDITED = ['text', 'number', 'light', 'shares', 'bars', 'line'] as const;
const editor = (id: string): string => `${DRAFT}&composant=${id}`;

const BOARD_SCREENS: readonly WalkedScreen[] = [
  ...(['running', 'over'] as const).map((phase) =>
    screen({
      name: `boards ${phase}`,
      address: BOARD_LIST,
      phase,
      shows: 'main li >> nth=0',
      ...(phase === 'running'
        ? {
            sheets: [
              sheet('creation', [button('Créer')]),
              sheet('creation without name', [button('Créer'), 'dialog button[type=submit]']),
              sheet(
                'creation refused',
                [button('Créer'), type('dialog input', 'Lève-tôt'), 'dialog button[type=submit]'],
                {
                  answers: { 'POST /api/boards': () => refuse(409, { error: 'competition-over' }) },
                },
              ),
            ],
          }
        : {}),
    }),
  ),
  screen({
    name: 'boards, none',
    address: BOARD_LIST,
    shows: 'text=Aucun tableau',
    data: EMPTY_ONLY,
  }),
  screen({
    name: 'boards, unreadable',
    address: BOARD_LIST,
    shows: LOAD_FAILED,
    answers: refusedRead('/api/boards'),
    data: ['usual'],
  }),
  ...[SMALL_ID, CHARTS_ID, CROSSED_ID].map((id) =>
    onBoard({ name: id, address: board(id), shows: 'main section >> nth=0' }),
  ),
  onBoard({ name: 'before the month', address: board(CHARTS_ID), phase: 'before' }),
  onBoard({
    name: 'successes unreadable',
    address: board(SMALL_ID),
    shows: LOAD_FAILED,
    answers: refusedRead('/api/successes'),
  }),
  ...ENLARGED.flatMap(({ board: id, components }) =>
    components.map((component) =>
      onBoard({
        name: `${id} enlarged ${component}`,
        address: `${board(id)}&composant=${component}`,
        shows: DIALOG,
      }),
    ),
  ),
  onBoard({
    name: 'enlarged bars, one series opened',
    address: `${board(SMALL_ID)}&composant=bars`,
    shows: DIALOG,
    steps: ['dialog tbody button >> nth=0'],
  }),
  onBoard({
    name: 'to decide',
    address: `${board(WAITING_ID)}&version=attente`,
    shows: button('Accepter'),
  }),
  onBoard({
    name: 'decision refused',
    address: `${board(WAITING_ID)}&version=attente`,
    shows: 'role=alert',
    steps: [button('Accepter')],
    answers: {
      'POST /api/board-versions/:id/decision': () =>
        refuse(409, { error: 'board-version-decided' }),
    },
  }),
  onBoard({ name: 'own published', address: `${board(OWN_ID)}&version=publie` }),
  onBoard({
    name: 'draft',
    address: DRAFT,
    shows: button('Proposer'),
    sheets: [sheet('propose refused', [button('Proposer')], { shows: 'role=alert' })].map(
      (one) => ({ ...one, answers: { 'POST /api/boards/:id/versions': () => refuse(500) } }),
    ),
  }),
  onBoard({
    name: 'draft, only version',
    address: DRAFT,
    answers: OWN_ONLY,
    sheets: [
      sheet('deletion', [button('Supprimer ce tableau')]),
      sheet(
        'deletion refused',
        [button('Supprimer ce tableau'), 'dialog >> text=Supprimer >> nth=-1'],
        {
          answers: { 'DELETE /api/boards/:id': () => refuse(409, { error: 'board-published' }) },
        },
      ),
    ],
  }),
  onBoard({
    name: 'draft, save refused',
    address: DRAFT,
    shows: 'role=alert',
    steps: [
      type('input[aria-label=Nom]', 'W'.repeat(INPUT_BOUNDS.boardNameLength.maximum)),
      AFTER_RETRY,
    ],
    answers: { 'PUT /api/boards/:id': () => refuse(500) },
  }),
  onBoard({
    name: 'empty draft',
    address: DRAFT,
    answers: FRESH_ONLY,
    sheets: [sheet('component kinds', [FIRST_FREE])],
  }),
  ...EDITED.flatMap((component) => {
    const tabs = component === 'text' ? ['Type'] : ['Type', 'Filtres', 'Curseur'];
    return [
      onBoard({
        name: `editor of ${component}`,
        address: editor(component),
        shows: button('Supprimer ce composant'),
        sheets: [sheet('removal', [button('Supprimer ce composant')])],
      }),
      ...tabs.map((name) =>
        onBoard({
          name: `editor of ${component}, ${name}`,
          address: editor(component),
          shows: button('Supprimer ce composant'),
          steps: [radio(name)],
        }),
      ),
    ];
  }),
  ...['bubbles', 'heat', 'relief'].flatMap((component) =>
    ['Type', 'Données', 'Filtres', 'Curseur'].map((name) =>
      onBoard({
        name: `editor of ${component}, ${name}`,
        address: editor(component),
        shows: button('Supprimer ce composant'),
        steps: [radio(name)],
        answers: { 'GET /api/boards': () => ({ boards: [WIDE_BOARD], members: BOARDS.members }) },
      }),
    ),
  ),
  onBoard({
    name: 'editor, filtered by member',
    address: editor('number'),
    shows: 'main li >> nth=0',
    steps: [
      radio('Filtres'),
      {
        run: "const select = document.querySelector('select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'member'); select.dispatchEvent(new Event('change', { bubbles: true }))",
      },
    ],
  }),
  onBoard({
    name: 'editor, slider on',
    address: editor('line'),
    shows: button('Supprimer ce composant'),
    steps: [radio('Curseur')],
  }),
  onBoard({
    name: 'editor, save refused',
    address: editor('light'),
    shows: 'role=alert',
    steps: [type('input[aria-label=Allumé]', 'Au travail tout le monde'), AFTER_RETRY],
    answers: { 'PUT /api/boards/:id': () => refuse(500) },
  }),
];

const CRASH_SCREEN = screen({
  name: 'crash',
  isFailed: true,
  address: '/?ecran=taches',
  shows: 'text=Recharger',
  answers: { 'GET /api/tasks': () => ({ tasks: [{ id: 'unreadable' }] }) },
  data: ['usual'],
});

const accept = () => ({});

/** @FollowsBlueprint test-screen-walk */
export const screenWalk: ScreenWalk = {
  now: NOW_BY_PHASE.running,
  screens: [
    ...ENTRANCE_SCREENS,
    ...CONSENT_SCREENS,
    ...COUNTDOWN_SCREENS,
    ...STANDINGS_SCREENS,
    ...TASK_SCREENS,
    ...DECLARE_SCREENS,
    ...FEED_SCREENS,
    ...ME_SCREENS,
    ...BOARD_SCREENS,
    CRASH_SCREEN,
  ],
  routes: {
    standings: 'standings running',
    tasks: 'tasks running, to do',
    declare: 'declare, choice',
    feed: 'feed',
    me: 'me running',
    assistant: 'assistant',
    boards: 'boards running',
  } satisfies Record<ScreenName, string>,
  leftOut: [],
  answers: {
    'GET /api/successes': () => SUCCESSES,
    'GET /api/boards': () => BOARDS,
    'GET /api/members': () => TEAM,
    'GET /api/assistant-grants': () => GRANTS,
    'GET /api/oauth/consent': () => CONSENT,
    'GET /api/members/:id/photo': accept,
    'GET /api/successes/:id/proof': accept,
    'GET /api/notifications/public-key': () => ({ publicKey: 'public-key' }),
    'PUT /api/boards/:id': () => ({ board: OWN_BOARD }),
    'POST /api/members/:id/password': () => ({ password: 'Vf4k-92Lm-Qa7x' }),
  },
  banner: { steps: [AS_IPHONE], shows: '[data-install-invitation]' },
  longestTexts: {
    pseudo: INPUT_BOUNDS.pseudoLength.maximum,
    adminPseudo: INPUT_BOUNDS.pseudoLength.maximum,
    'GET /api/standings name': INPUT_BOUNDS.pseudoLength.maximum,
    name: INPUT_BOUNDS.boardNameLength.maximum,
    title: INPUT_BOUNDS.taskTitleLength.maximum,
    'GET /api/boards title': INPUT_BOUNDS.componentTitleLength.maximum,
    taskTitle: INPUT_BOUNDS.taskTitleLength.maximum,
    detail: INPUT_BOUNDS.taskDetailLength.maximum,
    refusalReason: INPUT_BOUNDS.refusalReasonLength.maximum,
    text: INPUT_BOUNDS.componentTextLength.maximum,
    onText: INPUT_BOUNDS.lightTextLength.maximum,
    offText: INPUT_BOUNDS.lightTextLength.maximum,
    clientName: CLIENT_NAME_LENGTH,
  },
  wrongScreens: [LOAD_FAILED, `text=${common.crash.title}`],
};
