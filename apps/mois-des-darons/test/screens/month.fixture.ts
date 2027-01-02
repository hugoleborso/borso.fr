import type { InferResponseType } from 'hono/client';
import type { api } from '@site/lib/api.client';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { TASK_LIMITS } from '@domain/task-limit.core';
import type { CompetitionPhase } from '@domain/competition.types';

export type Api = typeof api.api;
export type Answer<Route> = InferResponseType<Route>;

type Me = Answer<Api['me']['$get']>;
export type Member = NonNullable<Me['member']>;
export type Task = Answer<Api['tasks']['$get']>['tasks'][number];
export type Success = Answer<Api['successes']['$get']>['successes'][number];
export type Standings = Answer<Api['standings']['$get']>;

export const NOW_BY_PHASE: Readonly<Record<CompetitionPhase, string>> = {
  before: '2026-12-24T11:00:00.000Z',
  running: '2027-01-17T11:00:00.000Z',
  over: '2027-02-03T11:00:00.000Z',
};

const PSEUDOS = [
  'Grand Daron',
  'Moustache',
  'Pantoufle',
  'Charentaise',
  'Bricoleur',
  'Barbecue',
  'Tondeuse',
  'Télécommande',
  'Ronfleur',
  'Claquettes',
  'Perceuse',
  'Sudoku',
  'Chaussettes',
  'Thermostat',
];
const TITLES = [
  'Trier le garage',
  'Tondre la pelouse',
  'Vider le lave-vaisselle',
  'Cuisiner pour tout le monde',
  'Réparer la chasse d’eau',
  'Sortir les poubelles',
  'Faire les lessives',
  'Raconter l’histoire du soir',
  'Déboucher l’évier',
  'Monter un meuble',
  'Nettoyer le four',
  'Aller à la déchetterie',
  'Changer les draps',
  'Passer l’aspirateur',
];
const DETAIL =
  'Tout sortir, jeter ce qui ne sert plus, ranger le reste par étagères étiquetées.\nPhoto avant et après exigée.';
const HOUR = 3_600_000;
const BIG_POINTS = INPUT_BOUNDS.votePoints.maximum;
const DAYS_OF_JANUARY = 31;

export const times = <T>(count: number, build: (index: number) => T): readonly T[] =>
  Array.from({ length: count }, (_, index) => build(index));

export const pseudoAt = (index: number): string => PSEUDOS[index % PSEUDOS.length] ?? 'Daron';
export const titleAt = (index: number): string => TITLES[index % TITLES.length] ?? 'Tâche';
export const memberIdAt = (index: number): string => `member-${String(index + 1)}`;

export const VIEWER: Member = {
  id: memberIdAt(0),
  pseudo: pseudoAt(0),
  goalPoints: 600,
  isAdmin: true,
  photoVersion: null,
};

export function meIn(phase: CompetitionPhase, member: Member | null): Me {
  return {
    member,
    competition: {
      phase,
      now: NOW_BY_PHASE[phase],
      startsAt: '2026-12-31T23:00:00.000Z',
      endsAt: '2027-01-31T23:00:00.000Z',
    },
  };
}

const proposer = (index: number) => ({ memberId: memberIdAt(index), pseudo: pseudoAt(index) });

const factsOf = (id: string, index: number) => ({
  id,
  title: titleAt(index),
  detail: index % 3 === 2 ? null : DETAIL,
  limit: TASK_LIMITS[index % TASK_LIMITS.length] ?? 'once',
  proposedBy: proposer(index + 1),
  submittedAt: '2026-12-20T11:00:00.000Z',
});

const VOTES = times(8, (index) => ({
  adminId: memberIdAt(index),
  adminPseudo: pseudoAt(index),
  vote:
    index % 4 === 3
      ? ({ kind: 'refusal' } as const)
      : ({ kind: 'points', points: BIG_POINTS - index * 7 } as const),
}));

export const ADOPTED_ID = 'adopted-1';
export const DONE_ID = 'adopted-5';
export const BARE_ID = 'adopted-3';
export const FOUR_VOTES_ID = 'adopted-2';
export const THREE_VOTES_ID = 'adopted-4';

const VOTE_COUNT_BY_ID: Readonly<Record<string, number>> = {
  [FOUR_VOTES_ID]: 4,
  [THREE_VOTES_ID]: 3,
};

const ADOPTED: readonly Task[] = times(14, (index) => ({
  ...factsOf(`adopted-${String(index + 1)}`, index),
  status: { kind: 'adopted', points: BIG_POINTS - index * 5 },
  votes: VOTES.slice(0, VOTE_COUNT_BY_ID[`adopted-${String(index + 1)}`]),
}));

export const VOTE_ASKED_ID = 'voting-1';
export const VOTE_CAST_ID = 'voting-2';
export const VOTE_REFUSED_ID = 'voting-3';
export const OWN_TASK_ID = 'voting-4';

function votingAt(now: string, index: number): Task {
  const ownVote =
    index % 3 === 0
      ? null
      : index % 3 === 1
        ? ({ kind: 'points', points: BIG_POINTS } as const)
        : ({ kind: 'refusal' } as const);
  const facts = factsOf(`voting-${String(index + 1)}`, index);
  return {
    ...facts,
    proposedBy: facts.id === OWN_TASK_ID ? proposer(0) : facts.proposedBy,
    status: { kind: 'voting', closesAt: new Date(Date.parse(now) + 47 * HOUR).toISOString() },
    ownVote,
  };
}

const DISCARDED: readonly Task[] = times(12, (index) => ({
  ...factsOf(`discarded-${String(index + 1)}`, index),
  status: { kind: 'discarded', reason: index % 2 === 0 ? 'refused' : 'no-points-vote' },
  votes: VOTES,
}));

export const DISCARDED_ID = 'discarded-1';

export function tasksAt(now: string): Answer<Api['tasks']['$get']> {
  return { tasks: [...ADOPTED, ...times(12, (index) => votingAt(now, index)), ...DISCARDED] };
}

const WIDEST_TITLE = 'W'.repeat(INPUT_BOUNDS.taskTitleLength.maximum);

export function tasksWithWidestTitles(now: string): Answer<Api['tasks']['$get']> {
  return { tasks: tasksAt(now).tasks.map((task) => ({ ...task, title: WIDEST_TITLE })) };
}

export const OWN_SUCCESS_ID = 'success-1';
export const PHOTO_SUCCESS_ID = 'success-2';
export const PRIVATE_SUCCESS_ID = 'success-3';
export const REFUSED_OWN_SUCCESS_ID = 'success-4';

const PROOFS = ['none', 'visible', 'admins-only', 'none', 'visible'] as const;
const REASON = 'La photo montre le garage du voisin, pas le nôtre. Recommence avec le bon garage.';

function successAt(index: number): Success {
  const isOwn = index % 3 === 0;
  const memberIndex = isOwn ? 0 : index;
  const isRefused = index % 7 === 3;
  const facts: Success = {
    id: `success-${String(index + 1)}`,
    task: { id: `adopted-${String(((index + 4) % 14) + 1)}`, title: titleAt(index) },
    declaredBy: {
      memberId: memberIdAt(memberIndex),
      pseudo: pseudoAt(memberIndex),
      photoVersion: null,
    },
    declaredAt: new Date(Date.parse(NOW_BY_PHASE.running) - index * 7 * HOUR).toISOString(),
    points: BIG_POINTS - (index % 14) * 5,
    proof: PROOFS[index % PROOFS.length] ?? 'none',
    isProofAdminsOnly: index % PROOFS.length === 2,
    isRefused,
  };
  return isRefused ? { ...facts, refusalReason: REASON } : facts;
}

export const SUCCESSES: Answer<Api['successes']['$get']> = { successes: [...times(24, successAt)] };

const recordsOf = (points: number): Standings['records'] => {
  const holder = { id: memberIdAt(1), name: pseudoAt(1) };
  return [
    { kind: 'most-done-task', holder, value: points, sharedWith: 3 },
    { kind: 'rarest-task', holder, value: 1, sharedWith: 0 },
    { kind: 'best-ratio-task', holder, value: points, sharedWith: 1 },
    { kind: 'longest-streak', holder, value: DAYS_OF_JANUARY, sharedWith: 12 },
    { kind: 'most-varied-member', holder, value: 14, sharedWith: 0 },
    { kind: 'biggest-day', holder, value: points, sharedWith: 0, day: '2027-01-12' },
  ];
};

const dayKeyAt = (index: number): string => `2027-01-${String(index + 1).padStart(2, '0')}`;

export function standingsOf(dayCount: number, scale: number): Standings {
  const ranking = times(12, (index) => ({
    rank: index + 1,
    memberId: memberIdAt(index),
    pseudo: pseudoAt(index),
    photoVersion: null,
    points: (12 - index) * 95 * scale,
    goalPoints: index % 5 === 4 ? null : scale === 1 ? 600 : INPUT_BOUNDS.goalPoints.maximum,
  }));
  const days = times(dayCount, (index) => dayKeyAt(index));
  return {
    ranking: [...ranking],
    waiting: [
      ...times(2, (index) => ({
        memberId: memberIdAt(12 + index),
        pseudo: pseudoAt(12 + index),
        photoVersion: null,
        goalPoints: INPUT_BOUNDS.goalPoints.maximum,
      })),
    ],
    race: {
      days: [...days],
      lines: ranking.map((member) => ({
        memberId: member.memberId,
        pseudo: member.pseudo,
        cumulativePoints: [
          ...times(dayCount, (day) => Math.round((member.points * (day + 1)) / dayCount)),
        ],
      })),
    },
    days: days.map((dayKey, day) => ({
      dayKey,
      points: ((day * 37) % 9) * 45 * scale,
      successes: [
        ...times(14, (index) => ({
          memberId: memberIdAt(index),
          pseudo: pseudoAt(index),
          taskTitle: titleAt(index),
          points: BIG_POINTS * scale - index,
        })),
      ],
    })),
    records: recordsOf(BIG_POINTS * scale),
  };
}

export const BEFORE_STANDINGS: Standings = {
  ranking: [],
  waiting: [
    ...times(14, (index) => ({
      memberId: memberIdAt(index),
      pseudo: pseudoAt(index),
      photoVersion: null,
      goalPoints: index % 2 === 0 ? INPUT_BOUNDS.goalPoints.maximum : 600,
    })),
  ],
  race: { days: [], lines: [] },
  days: [],
  records: [],
};
