import type { InferResponseType } from 'hono/client';
import type { Answers } from '../../../../scripts/screens/screen-walk.types';
import type { api } from '../../site/src/lib/api.client';
import * as band from './band.fixture';
import { day, person, personPage, pick, rows, task } from './band.fixture';

type Client = typeof api.api;
type PageAnswer = InferResponseType<Client['pages'][':path{.+}']['$get'], 200>;
type Birthdays = InferResponseType<Client['birthdays']['$get'], 200>;
type Recurring = InferResponseType<Client['recurring-tasks']['$get'], 200>;
type Freshness = InferResponseType<Client['freshness']['$get'], 200>;
type History = InferResponseType<Client['history']['$get'], 200>;
type Brief = InferResponseType<Client['history']['briefs'][':date']['$get'], 200>;
type Review = InferResponseType<Client['history']['reviews'][':week']['$get'], 200>;
type Graph = InferResponseType<Client['graph']['$get'], 200>;
type Search = InferResponseType<Client['search']['$get'], 200>;
type ClaudeCode = InferResponseType<Client['messages']['claude-code']['$get'], 200>;
type Runs = InferResponseType<Client['routine']['runs']['$get'], 200>;
type PushKey = InferResponseType<Client['push']['public-key']['$get'], 200>;
type Passkeys = InferResponseType<Client['auth']['passkeys']['$get'], 200>;
type Session = InferResponseType<Client['session']['$get'], 200>;

export const PAGE_PATH = 'second-brain/personnes/alice-martin';

const MARKDOWN = [
  '## Faits',
  '',
  ...rows((index) => `- Préfère les réunions le matin, vu le ${day(-index)}`, 16),
  '',
  '| Sujet | État |',
  '| --- | --- |',
  '| Devis | attendu |',
].join('\n');

const PAGE: PageAnswer = {
  path: PAGE_PATH,
  title: 'Alice Martin',
  type: 'personne',
  frontMatter: {
    type: 'personne',
    role: 'Directrice des achats',
    employeur: 'Acme',
    ville: 'Lyon',
    proximite: '4',
    sources: `[[${PAGE_PATH}]], https://example.com/compte-rendu`,
  },
  markdown: `# Alice Martin\n\n${MARKDOWN}`,
  outgoingLinks: rows((index) => personPage(index)),
  incomingLinks: rows((index) => `second-brain/projets/projet-${String(index)}`),
  summarizedOn: day(-4),
  pageTitles: {},
};

const BIRTHDAYS: Birthdays = {
  generatedAt: band.TODAY,
  birthdays: rows((index) => ({
    page: personPage(index),
    title: person(index),
    date: day(index),
    daysUntil: index,
    age: index % 3 === 0 ? null : 30 + index,
  })),
};

const RECURRING: Recurring = {
  generatedAt: band.TODAY,
  tasks: rows((index) => ({
    id: `recurring-${String(index)}`,
    title: 'Revue des abonnements du foyer',
    cadence: 'chaque mois',
    routine: 'scan',
    what: 'Lister les prélèvements du mois et signaler les nouveaux',
    lastRunOn: index % 4 === 0 ? null : day(-index),
    nextRunOn: day(index),
    isDue: index < 4,
  })),
};

const FRESHNESS: Freshness = {
  generatedAt: band.TODAY,
  lateCount: band.LONG_LIST,
  pages: rows((index) => ({
    slug: index === 0 ? PAGE_PATH : personPage(index),
    title: person(index),
    kind: 'personne',
    closeness: index % 6,
    summarizedOn: day(-30 - index),
    factCount: 12,
    containedFactCount: 4,
    lateness: index,
  })),
};

const HISTORY: History = {
  briefs: rows((index) => ({ date: day(-index) })),
  reviews: rows((index) => ({
    week: `2026-S${String(50 - index)}`,
    title: `Revue de la semaine ${String(50 - index)} : la revue Atlas avance`,
  })),
};

const BRIEF: Brief = { date: day(-1), markdown: MARKDOWN };
const REVIEW: Review = {
  week: '2026-S50',
  title: 'Revue de la semaine 50 : la revue Atlas avance',
  markdown: `# Revue de la semaine 50\n\n${MARKDOWN}`,
};

const KINDS = ['personne', 'organisation', 'projet', 'concept', 'reunion'] as const;
const VERBS = [
  'travaille_chez',
  'travaille_sur',
  'ami_de',
  'participe_a',
  'responsable_de',
] as const;
const OWNER_ID = 'second-brain/moi';

const GRAPH: Graph = {
  nodes: [
    { id: OWNER_ID, title: 'Hugo', type: 'moi', createdOn: day(-100) },
    ...band.TOPIC_PAGES.map((id, index) => ({
      id,
      title: pick(['Revue Atlas', 'Refonte du site', 'Finances du foyer'], index),
      type: 'projet',
      createdOn: day(-index),
    })),
    ...rows((index) => ({
      id: personPage(index),
      title: `${person(index)} ${String(index)}`,
      type: pick(KINDS, index),
      proximity: index % 6,
      createdOn: day(-(index % 7)),
    })),
  ],
  edges: rows((index) => ({
    source: OWNER_ID,
    target: index < 3 ? (band.TOPIC_PAGES[index] ?? OWNER_ID) : personPage(index - 3),
    relation: pick(VERBS, index),
    since: '2024',
    ...(index % 5 === 4 ? { until: '2025' } : {}),
    createdOn: day(-(index % 7)),
    isClosed: index % 5 === 4,
  })),
};

const SEARCH: Search = rows((index) => ({
  path: personPage(index),
  title: person(index),
  excerpt: '…préfère les réunions le matin et répond vite aux messages courts…',
}));

const CLAUDE_CODE: ClaudeCode = {
  repository: 'hugoleborso/talos',
  environments: { talos: 'env_talos', build: 'env_build' },
};

const RUNS: Runs = {
  items: rows((index) => ({
    id: `run-${String(index)}`,
    trigger: index % 2 === 0 ? 'proposition' : 'message',
    subject: `etat/propositions/${day(-index)}-relance-acme-sur-le-devis-signe`,
    sessionUrl: 'https://claude.ai/code/session_demo',
    firedAt: `${day(-index)}T07:00:00+01:00`,
  })),
};

const PUSH_KEY: PushKey = { key: 'BEl62iUYgUivxIkv69yViEuiBIa40HI' };

const PASSKEYS: Passkeys = {
  items: rows((index) => ({
    id: `passkey-${String(index)}`,
    createdAt: `${day(-index)}T09:00:00Z`,
  })),
};

export const SIGNED_IN: Session = { signedIn: true, registered: true };
export const SIGNED_OUT: Session = { signedIn: false, registered: true };
export const UNREGISTERED: Session = { signedIn: false, registered: false };

export const ANSWERS: Answers = {
  'GET /api/session': () => SIGNED_IN,
  'GET /api/today': () => band.TODAY_OVERVIEW,
  'GET /api/day-plan': () => band.DAY_PLAN,
  'GET /api/week-load': () => band.WEEK_LOAD,
  'GET /api/topics': () => band.TOPICS,
  'GET /api/focus': () => band.FOCUS,
  'GET /api/focus/candidates': () => band.CANDIDATES,
  'GET /api/todos': () => band.TODOS,
  'GET /api/work-todos': () => band.WORK_TODOS,
  'GET /api/proposals': () => band.PROPOSALS,
  'GET /api/commitments': () => band.COMMITMENTS,
  'GET /api/drafts': () => band.DRAFTS,
  'GET /api/birthdays': () => BIRTHDAYS,
  'GET /api/recurring-tasks': () => RECURRING,
  'GET /api/freshness': () => FRESHNESS,
  'GET /api/history': () => HISTORY,
  'GET /api/history/briefs/:date': () => BRIEF,
  'GET /api/history/reviews/:week': () => REVIEW,
  'GET /api/graph': () => GRAPH,
  'GET /api/search': () => SEARCH,
  'GET /api/messages/claude-code': () => CLAUDE_CODE,
  'GET /api/routine/runs': () => RUNS,
  'GET /api/push/public-key': () => PUSH_KEY,
  'GET /api/auth/passkeys': () => PASSKEYS,
  'GET /api/pages/.+': () => PAGE,
};

export const NO_TEXT_PAGE: PageAnswer = {
  ...PAGE,
  title: task(0),
  markdown: '',
  outgoingLinks: [],
  incomingLinks: [],
  summarizedOn: null,
};
