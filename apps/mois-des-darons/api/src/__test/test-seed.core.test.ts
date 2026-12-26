import { describe, expect, it } from 'vitest';
import { COMPETITION_ENDS_AT } from '@domain/competition-phase.core';
import { selectParisDay } from '@domain/paris-calendar.core';
import { isLimitReached } from '@domain/task-limit.core';
import { decideTaskStatus } from '@domain/task-status.core';
import { isPhotoKeyOf } from '../photos/photo-key.core';
import { taskProposalSchema } from '../tasks/tasks.schema';
import { readVote } from '../tasks/task-view.core';
import { SEED_MEMBERS } from './test-seed-fixture.core';
import { planSeedMonth, type SeedMonth } from './test-seed.core';

const DECEMBER = new Date('2026-12-23T18:00:00+01:00');
const RUNNING = new Date('2027-01-17T12:00:00+01:00');
const FEBRUARY = new Date('2027-02-10T12:00:00+01:00');
const ID_LENGTH = 12;

function planAt(now: Date): SeedMonth {
  const memberIdByPseudo = new Map(
    SEED_MEMBERS.map(({ pseudo }) => [pseudo, `id-of-${pseudo.replace(' ', '-')}`]),
  );
  let drawn = 0;
  const drawId = () => {
    drawn += 1;
    return `0b6f3c1e-6a53-4f0e-9d57-${String(drawn).padStart(ID_LENGTH, '0')}`;
  };
  return planSeedMonth({ now, memberIdByPseudo, drawId });
}

function listStatuses(month: SeedMonth, now: Date) {
  return month.tasks.map((task) => {
    const votes = month.votes.filter((vote) => vote.taskId === task.id).map(readVote);
    return decideTaskStatus(votes, task.firstPointsAt, now);
  });
}

// @FollowsBlueprint test-pure-unit
describe('the members of the seeded month', () => {
  it('all need an account before the month is planned', () => {
    const memberIdByPseudo = new Map<string, string>();
    expect(() => planSeedMonth({ now: DECEMBER, memberIdByPseudo, drawId: () => '' })).toThrow(
      'Moustache is not in the seeded month',
    );
  });
});

describe('the tasks of the seeded month', () => {
  it('are adopted, at the vote and discarded for both reasons once the month runs', () => {
    const statuses = listStatuses(planAt(RUNNING), RUNNING);
    expect(statuses.filter(({ kind }) => kind === 'adopted')).toHaveLength(12);
    expect(statuses.filter(({ kind }) => kind === 'voting')).toHaveLength(3);
    expect(statuses.filter(({ kind }) => kind === 'discarded')).toEqual([
      { kind: 'discarded', reason: 'refused' },
      { kind: 'discarded', reason: 'no-points-vote' },
    ]);
  });

  it('are all at the vote before the month, but the one refused twice', () => {
    const statuses = listStatuses(planAt(DECEMBER), DECEMBER);
    expect(statuses.filter(({ kind }) => kind === 'voting')).toHaveLength(16);
    expect(statuses.filter(({ kind }) => kind !== 'voting')).toEqual([
      { kind: 'discarded', reason: 'refused' },
    ]);
  });

  it('hold one vote nobody gave points to yet', () => {
    for (const now of [DECEMBER, RUNNING]) {
      const waiting = listStatuses(planAt(now), now).filter(
        (status) => status.kind === 'voting' && status.closesAt === null,
      );
      expect(waiting).toHaveLength(1);
    }
  });

  it('are proposed days before the instant they are seeded in December', () => {
    const dentist = planAt(DECEMBER).tasks.find(
      ({ title }) => title === 'Prendre rendez-vous chez le dentiste',
    );
    expect(dentist?.submittedAt).toEqual(new Date('2026-12-14T18:00:00+01:00'));
  });

  it('have a first points instant only when an admin gave points', () => {
    const withoutPoints = planAt(RUNNING).tasks.filter((task) => task.firstPointsAt === null);
    expect(withoutPoints.map(({ title }) => title)).toEqual([
      'Repasser ses chaussettes',
      'Faire vérifier sa vue',
    ]);
  });

  it('are proposals the application accepts, none written after the instant', () => {
    for (const now of [DECEMBER, RUNNING, FEBRUARY]) {
      const { tasks, votes } = planAt(now);
      for (const { title, detail, limit } of tasks) {
        expect(taskProposalSchema.safeParse({ title, detail: detail ?? '', limit }).success).toBe(
          true,
        );
      }
      const writtenAt = [
        ...tasks.map(({ submittedAt }) => submittedAt),
        ...votes.map(({ castAt }) => castAt),
      ];
      expect(writtenAt.filter((instant) => instant.getTime() > now.getTime())).toEqual([]);
    }
  });

  it('carry votes of points with their points, and refusals without any', () => {
    const { votes } = planAt(RUNNING);
    const refusals = votes.filter(({ kind }) => kind === 'refusal');
    const others = votes.filter(({ kind }) => kind !== 'refusal');
    expect(new Set(refusals.map(({ points }) => points))).toEqual(new Set([null]));
    expect(new Set(others.map(({ kind }) => kind))).toEqual(new Set(['points']));
    expect(others.filter(({ points }) => !Number.isInteger(points))).toEqual([]);
  });

  it('have their last proposals before the end, once the month is over', () => {
    const { tasks } = planAt(FEBRUARY);
    expect(tasks.at(-3)?.submittedAt).toEqual(new Date('2027-01-31T23:00:00+01:00'));
  });
});

describe('the boards of the seeded month', () => {
  it('filter on tasks and members the seed creates', () => {
    const { boards, tasks } = planAt(RUNNING);
    const filters = boards
      .flatMap(({ draft }) => draft.components)
      .flatMap((component) => (component.kind === 'text' ? [] : component.filters));
    const listValues = (dimension: string) => [
      ...new Set(
        filters.flatMap((filter) => (filter.dimension === dimension ? filter.values : [])),
      ),
    ];
    expect(listValues('member')).toEqual(['id-of-Pantoufle', 'id-of-Tondeuse']);
    const bedtime = tasks.find(({ title }) => title === 'Se coucher avant 23 h');
    expect(listValues('task')).toEqual([bedtime?.id]);
  });

  it('are written before the instant, and before the end once the month is over', () => {
    for (const now of [DECEMBER, RUNNING, FEBRUARY]) {
      const { boards, boardVersions } = planAt(now);
      const writtenAt = [
        ...boards.map(({ updatedAt }) => updatedAt),
        ...boardVersions.map(({ submittedAt }) => submittedAt),
      ];
      const lastInstant = Math.min(now.getTime(), COMPETITION_ENDS_AT.getTime());
      expect(writtenAt.filter((instant) => instant.getTime() > lastInstant)).toEqual([]);
    }
  });
});

describe('the successes of the seeded month', () => {
  it('do not exist before January, nor after the instant', () => {
    expect(planAt(DECEMBER).successes).toEqual([]);
    const { successes } = planAt(RUNNING);
    expect(successes.length).toBeGreaterThan(50);
    expect(successes.filter(({ declaredAt }) => declaredAt > RUNNING)).toEqual([]);
    expect(
      successes.filter(({ declaredAt }) => selectParisDay(declaredAt) === '2027-01-17'),
    ).toHaveLength(3);
  });

  it('all belong to January, however late the month is seeded', () => {
    const days = planAt(FEBRUARY).successes.map(({ declaredAt }) => selectParisDay(declaredAt));
    expect(days.filter((day) => !day.startsWith('2027-01-'))).toEqual([]);
    expect(days).toContain('2027-01-31');
  });

  it('respect the limit of each task over the whole month', () => {
    const { tasks, successes } = planAt(FEBRUARY);
    const beyondLimit = tasks.flatMap(({ id, title, limit }) =>
      successes
        .filter((success) => success.taskId === id && success.refusedAt === null)
        .filter((success, _index, valid) => {
          const earlier = valid
            .filter((other) => other.memberId === success.memberId)
            .filter((other) => other.declaredAt < success.declaredAt)
            .map((other) => other.declaredAt);
          return isLimitReached(limit, earlier, success.declaredAt);
        })
        .map((success) => `${title}: ${success.memberId} ${success.declaredAt.toISOString()}`),
    );
    expect(beyondLimit).toEqual([]);
  });

  it('leave one day of the first weeks without a point', () => {
    const daysWithSuccess = new Set(
      planAt(RUNNING).successes.map(({ declaredAt }) => selectParisDay(declaredAt)),
    );
    expect(daysWithSuccess.size).toBe(16);
    expect(daysWithSuccess).not.toContain('2027-01-10');
  });

  it('carry visible proofs, admins-only ones and none, each a photo of its author', () => {
    const { successes, photos } = planAt(RUNNING);
    const withProof = successes.filter(({ proofKey }) => proofKey !== null);
    expect(photos.map(({ objectKey }) => objectKey)).toEqual(
      withProof.map(({ proofKey }) => proofKey),
    );
    expect(new Set(withProof.map(({ isProofAdminsOnly }) => isProofAdminsOnly)).size).toBe(2);
    expect(withProof.length).toBeLessThan(successes.length);
    expect(
      successes.some((success) => success.proofKey === null && success.isProofAdminsOnly),
    ).toBe(false);
    for (const { proofKey, memberId } of withProof) {
      expect(isPhotoKeyOf(proofKey ?? '', { purpose: 'proof', memberId })).toBe(true);
    }
  });

  it('hold one refused with a reason three hours after it was declared, and not before', () => {
    const declaredOn = '2027-01-08T15:00:00+01:00';
    const refusedOn = '2027-01-08T18:00:00+01:00';
    const refused = planAt(new Date(refusedOn)).successes.filter((row) => row.refusedAt !== null);
    expect(refused).toMatchObject([
      {
        memberId: 'id-of-Tondeuse',
        declaredAt: new Date(declaredOn),
        refusedAt: new Date(refusedOn),
        refusedBy: 'id-of-Perceuse',
        refusalReason: 'Ce sont des classeurs, pas une date de rendez-vous.',
      },
    ]);
    const atDeclaration = planAt(new Date(declaredOn)).successes;
    expect(atDeclaration.map(({ declaredAt }) => declaredAt)).toContainEqual(new Date(declaredOn));
    const justBefore = new Date(new Date(refusedOn).getTime() - 1);
    const pending = planAt(justBefore).successes;
    expect(pending.at(-1)).toBeDefined();
    expect(pending.every((row) => row.refusedBy === null && row.refusalReason === null)).toBe(true);
  });
});
