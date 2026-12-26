import type { InferResponseType } from 'hono/client';
import type { api } from '../../site/src/lib/api.client';

type Client = typeof api.api;

export type Today = InferResponseType<Client['today']['$get'], 200>;
export type DayPlanAnswer = InferResponseType<Client['day-plan']['$get'], 200>;
export type WeekLoadAnswer = InferResponseType<Client['week-load']['$get'], 200>;
export type TopicsAnswer = InferResponseType<Client['topics']['$get'], 200>;
export type FocusAnswer = InferResponseType<Client['focus']['$get'], 200>;
export type CandidatesAnswer = InferResponseType<Client['focus']['candidates']['$get'], 200>;
export type TodosAnswer = InferResponseType<Client['todos']['$get'], 200>;
export type ProposalsAnswer = InferResponseType<Client['proposals']['$get'], 200>;
export type CommitmentsAnswer = InferResponseType<Client['commitments']['$get'], 200>;
export type DraftsAnswer = InferResponseType<Client['drafts']['$get'], 200>;

export const TODAY = '2026-12-23';
export const NOW = `${TODAY}T08:15:00+01:00`;
export const LONG_LIST = 14;

export const rows = <Row>(build: (index: number) => Row, count = LONG_LIST): Row[] =>
  Array.from({ length: count }, (_unused, index) => build(index));

export function pick<Item>(items: readonly [Item, ...Item[]], index: number): Item {
  return items[index % items.length] ?? items[0];
}

export const day = (offset: number): string =>
  new Date(Date.parse(`${TODAY}T12:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);

const PEOPLE = [
  'Alice Martin',
  'Bruno Lefèvre',
  'Camille Durand',
  'David Moreau',
  'Élise Garnier',
  'Farid Benali',
  'Gaëlle Rousseau',
] as const;

export const person = (index: number): string => pick(PEOPLE, index);
export const personPage = (index: number): string =>
  `second-brain/personnes/personne-${String(index)}`;

const TASKS = [
  'Relancer Alice sur le devis Acme',
  'Préparer la revue trimestrielle Atlas',
  'Réserver le train pour Lyon',
  'Envoyer les chiffres du trimestre à Bruno',
  'Appeler le plombier',
  'Relire la proposition de partenariat',
  'Déclarer la TVA',
] as const;

export const task = (index: number): string => pick(TASKS, index);

export const TOPIC_PAGES = [
  'second-brain/projets/revue-atlas',
  'second-brain/projets/refonte-site',
  'second-brain/domaines/finances',
] as const;

export const TODOS: TodosAnswer = {
  items: rows((index) => ({
    id: `todo${String(index)}`,
    text: task(index),
    done: index === 9,
    ...(index % 4 === 3 ? {} : { dueDate: day(index - 3) }),
    ...(index === 1 ? { commitment: 'engagements/chiffres-atlas' } : {}),
    ...(index <= 2 ? { source: `[[${personPage(index)}]]` } : {}),
    ...(index % 3 === 0 ? {} : { topic: pick(TOPIC_PAGES, index) }),
    ...(index === 0
      ? { ready: { link: 'https://example.com/demarche', recap: 'Brouillon prêt dans Gmail' } }
      : {}),
    addedOn: day(-10),
  })),
};

export const WORK_TODOS: TodosAnswer = {
  items: rows(
    (index) => ({
      id: `work${String(index)}`,
      text: task(index + 2),
      done: false,
      dueDate: day(index),
      addedOn: day(-3),
    }),
    4,
  ),
};

export const TODAY_OVERVIEW: Today = {
  pendingProposalCount: 14,
  pendingLearningCount: 3,
  commitmentCounts: { owed: 7, awaited: 7 },
  readyDraftCount: 12,
  lastRuns: {
    scan: { at: '2026-12-23T02:00:00+01:00', trigger: 'nuit', failedSources: ['gmail', 'slack'] },
    macCollection: { at: '2026-12-22T23:00:00+01:00', failedSources: [] },
  },
};

export const DAY_PLAN: DayPlanAnswer = {
  plan: {
    generatedAt: '2026-12-23T06:00:00+01:00',
    date: TODAY,
    place: 'Bureau de Paris',
    meetings: rows(
      (index) => ({
        startsAt: `${TODAY}T${String(9 + index)}:30:00+01:00`,
        title: 'Revue trimestrielle Atlas',
        prepPage: 'second-brain/reunions/revue-atlas',
        matters: true,
      }),
      3,
    ),
    todoIds: rows((index) => `todo${String(index)}`, 8),
  },
};

export const WEEK_LOAD: WeekLoadAnswer = {
  week: {
    generatedAt: '2026-12-21T06:00:00+01:00',
    from: day(-2),
    to: day(4),
    score: 4,
    verdict: 'busy',
    advice: 'Garde le jeudi soir libre et déplace la séance de course',
    deadlineCount: 3,
    days: rows(
      (index) => ({
        date: day(index - 2),
        meetingHours: index % 3 === 2 ? 0 : 3.5,
        hoursToConfirm: index % 2 === 0 ? 1 : 0,
        evening: index % 2 === 0 ? 'Dîner avec Camille' : null,
        eveningKind: index % 2 === 0 ? (index % 4 === 0 ? 'meeting' : 'block') : null,
        load: index % 3 === 0 ? 'red' : 'orange',
        sport: index % 2 === 1 ? 'course' : null,
      }),
      7,
    ),
  },
};

export const TOPICS: TopicsAnswer = {
  generatedAt: '2026-12-23T06:00:00+01:00',
  topics: rows((index) => ({
    page: TOPIC_PAGES[index] ?? `second-brain/projets/sujet-${String(index)}`,
    title: pick(['Revue Atlas', 'Refonte du site', 'Finances du foyer'], index),
    weather: pick(['green', 'orange', 'red'], index),
    reason: 'Deux réponses attendues depuis lundi',
    commitmentPaths: index === 0 ? ['engagements/retour-acme-0'] : [],
  })),
};

export const FOCUS: FocusAnswer = {
  updatedOn: day(-2),
  items: rows(
    (index) => ({
      title: pick(
        ['Boucler la revue Atlas', 'Signer le devis Acme', 'Préparer les vacances'],
        index,
      ),
      why: 'La date approche et rien n’est posé',
      horizon: day(5 + index),
      ...(index < 3 ? { topic: TOPIC_PAGES[index] } : {}),
    }),
    8,
  ).map((item, index) => ({ ...item, title: index < 3 ? item.title : `${item.title} ${index}` })),
};

export const CANDIDATES: CandidatesAnswer = {
  generatedAt: '2026-12-21T06:00:00+01:00',
  candidates: rows((index) => ({
    title: `${task(index)} (${String(index + 1)})`,
    why: 'Talos le voit revenir trois semaines de suite sans avancer',
    horizon: day(index),
    topic: null,
  })),
};

const PRIORITIES = ['haute', 'normale', 'basse'] as const;
const CATEGORIES = ['action', 'initiative', 'idee', 'logistique', 'construction'] as const;
const WHY =
  'Le devis est parti il y a huit jours sans réponse.\n\n- Acme clôt son budget vendredi\n- Alice est absente lundi';
const DRAFT =
  'Bonjour Alice,\n\nAvez-vous pu regarder le devis envoyé la semaine dernière ?\n\nBonne journée';

type Proposal = ProposalsAnswer[number];

const proposal = (index: number, rest: Partial<Proposal> = {}): Proposal => ({
  slug: `proposition-${String(index)}`,
  category: pick(CATEGORIES, index),
  status: 'proposee',
  title: task(index),
  priority: pick(PRIORITIES, index),
  createdOn: day(-1),
  expiresOn: day(5),
  why: WHY,
  draft: DRAFT,
  options: index % 3 === 1 ? ['mardi soir', 'jeudi soir', 'pas cette semaine'] : [],
  decisions: [],
  ...rest,
});

const learning = (index: number, status: string): Proposal =>
  proposal(index, {
    slug: `2026-12-20-appris-${String(index)}`,
    category: 'apprentissage',
    status,
    title: 'Vérifier la date avant de proposer une relance',
    options: [],
    decisions: status === 'proposee' ? [] : ['2026-12-21 09:12 : acceptée'],
    learning: {
      destination: pick(['controle', 'skill', 'regle', 'exemple'], index),
      branch: `apprentissage/verifier-la-date-${String(index)}`,
      commit: 'a1b2c3d',
      diff: [
        'diff --git a/skills/relance.md b/skills/relance.md',
        '--- a/skills/relance.md',
        '+++ b/skills/relance.md',
        '@@ -1,3 +1,4 @@',
        ' # Relance',
        ...rows((line) => `+- Vérifier la date du dernier message, cas ${String(line)}`, 20),
      ].join('\n'),
    },
  });

export const PROPOSALS: ProposalsAnswer = [
  ...rows((index) => proposal(index)),
  ...rows((index) =>
    proposal(index + 100, {
      status: pick(['acceptee', 'refusee', 'faite'], index),
      decisions: ['2026-12-21 09:12 : acceptée (mardi soir) — après le déjeuner'],
    }),
  ),
  ...rows((index) => learning(index, 'proposee')),
  ...rows((index) => learning(index + 100, 'acceptee')),
];

export const COMMITMENTS: CommitmentsAnswer = {
  items: rows((index) => ({
    path: `engagements/retour-acme-${String(index)}`,
    title: 'Retour du devis signé par Acme',
    direction: index % 2 === 0 ? 'awaited' : 'owed',
    counterpart: personPage(index),
    action: 'Renvoyer le devis signé',
    dueDate: day(index - 3),
    pageTitles: { [personPage(index)]: person(index) },
  })),
};

export const DRAFTS: DraftsAnswer = {
  items: rows((index) => ({
    slug: `brouillon-${String(index)}`,
    channel: pick(['gmail', 'slack', 'linkedin', 'whatsapp', 'imessage'], index),
    recipients:
      index === 0
        ? rows((rank) => ({ name: `${person(rank)} ${String(rank)}` }))
        : [{ name: person(index), page: personPage(index) }],
    subject: 'Devis Acme : avez-vous pu regarder ?',
    link: 'https://mail.google.com/mail/u/0',
    status: index < 7 ? 'pret' : 'envoye',
    createdOn: day(-index),
    ...(index < 7 ? {} : { sentOn: day(-1) }),
    body: DRAFT,
  })),
};
