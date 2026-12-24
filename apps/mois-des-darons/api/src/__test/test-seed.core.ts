import { COMPETITION_ENDS_AT, COMPETITION_STARTS_AT } from '@domain/competition-phase.core';
import type { TaskLimit, Vote } from '@domain/competition.types';
import { buildPhotoKey } from '../photos/photo-key.core';
import { planSeedBoards, type SeedBoards } from './test-seed-boards.core';
import { CLOSED_TASKS, OPEN_TASKS, type SeedTask } from './test-seed-fixture.core';
import { HABITS, type SeedHabit, type SeedProof, type SeedRefusal } from './test-seed-habits.core';
import type { SeedPhoto } from './test-seed-photos.core';

const MILLISECONDS_PER_HOUR = 3_600_000;
const HOURS_PER_DAY = 24;
const LAST_DAY = 31;
const HOURS_FROM_PROPOSAL_TO_VOTE = 3;
const HOURS_FROM_SUCCESS_TO_REFUSAL = 3;

export interface SeedMonthRequest {
  readonly now: Date;
  readonly memberIdByPseudo: ReadonlyMap<string, string>;
  readonly drawId: () => string;
}

export interface SeedTaskRow {
  readonly id: string;
  readonly title: string;
  readonly detail: string | null;
  readonly limit: TaskLimit;
  readonly proposedBy: string;
  readonly submittedAt: Date;
  readonly firstPointsAt: Date | null;
}

export interface SeedVoteRow {
  readonly taskId: string;
  readonly adminId: string;
  readonly kind: Vote['kind'];
  readonly points: number | null;
  readonly castAt: Date;
}

export interface SeedSuccessRow {
  readonly id: string;
  readonly taskId: string;
  readonly memberId: string;
  readonly declaredAt: Date;
  readonly proofKey: string | null;
  readonly isProofAdminsOnly: boolean;
  readonly refusedAt: Date | null;
  readonly refusedBy: string | null;
  readonly refusalReason: string | null;
}

export interface SeedProofPhoto {
  readonly objectKey: string;
  readonly photo: SeedPhoto;
}

export interface SeedMonth extends SeedBoards {
  readonly tasks: readonly SeedTaskRow[];
  readonly votes: readonly SeedVoteRow[];
  readonly successes: readonly SeedSuccessRow[];
  readonly photos: readonly SeedProofPhoto[];
}

interface PlannedTask {
  readonly row: SeedTaskRow;
  readonly votes: readonly SeedVoteRow[];
}

interface PlannedSuccess {
  readonly row: SeedSuccessRow;
  readonly proof: SeedProofPhoto | null;
}

function shiftHours(instant: Date, hours: number): Date {
  return new Date(instant.getTime() + hours * MILLISECONDS_PER_HOUR);
}

function selectEarliest(left: Date, right: Date): Date {
  return new Date(Math.min(left.getTime(), right.getTime()));
}

function getSeededId(idByName: ReadonlyMap<string, string>, name: string): string {
  const id = idByName.get(name);
  if (id === undefined) throw new Error(`${name} is not in the seeded month`);
  return id;
}

function getMemberId({ memberIdByPseudo }: SeedMonthRequest, pseudo: string): string {
  return getSeededId(memberIdByPseudo, pseudo);
}

function planTask(request: SeedMonthRequest, task: SeedTask, submittedAt: Date): PlannedTask {
  const id = request.drawId();
  const castAt = selectEarliest(shiftHours(submittedAt, HOURS_FROM_PROPOSAL_TO_VOTE), request.now);
  const hasStarted =
    task.isPointsVoteWithdrawn === true ||
    Object.values(task.votes).some((vote) => vote !== 'refusal');
  return {
    row: {
      id,
      title: task.title,
      detail: task.detail,
      limit: task.limit,
      proposedBy: getMemberId(request, task.proposedBy),
      submittedAt,
      firstPointsAt: hasStarted ? castAt : null,
    },
    votes: Object.entries(task.votes).map(([admin, vote]) => ({
      taskId: id,
      adminId: getMemberId(request, admin),
      kind: vote === 'refusal' ? 'refusal' : 'points',
      points: vote === 'refusal' ? null : vote,
      castAt,
    })),
  };
}

function planOpenTasks(request: SeedMonthRequest): readonly PlannedTask[] {
  const proposedBefore = selectEarliest(request.now, COMPETITION_ENDS_AT);
  return OPEN_TASKS.map((task) =>
    planTask(request, task, shiftHours(proposedBefore, -task.hoursAgo)),
  );
}

function planRefusal(
  request: SeedMonthRequest,
  refusal: SeedRefusal | undefined,
  declaredAt: Date,
): Pick<SeedSuccessRow, 'refusedAt' | 'refusedBy' | 'refusalReason'> {
  const refusedAt = shiftHours(declaredAt, HOURS_FROM_SUCCESS_TO_REFUSAL);
  if (refusal === undefined || refusedAt.getTime() > request.now.getTime()) {
    return { refusedAt: null, refusedBy: null, refusalReason: null };
  }
  return {
    refusedAt,
    refusedBy: getMemberId(request, refusal.refusedBy),
    refusalReason: refusal.reason,
  };
}

function planProof(
  request: SeedMonthRequest,
  proof: SeedProof | undefined,
  memberId: string,
): SeedProofPhoto | null {
  if (proof === undefined) return null;
  const objectKey = buildPhotoKey({ purpose: 'proof', memberId }, request.drawId());
  return { objectKey, photo: proof.photo };
}

function listHabitDays({
  firstDay,
  everyDays,
  lastDay = everyDays === undefined ? firstDay : LAST_DAY,
}: SeedHabit): readonly number[] {
  const step = everyDays ?? 1;
  const dayCount = Math.floor((lastDay - firstDay) / step) + 1;
  return Array.from({ length: dayCount }, (_, position) => firstDay + position * step);
}

function planHabit(
  request: SeedMonthRequest,
  habit: SeedHabit,
  taskId: string,
): readonly PlannedSuccess[] {
  const memberId = getMemberId(request, habit.pseudo);
  return listHabitDays(habit)
    .map((day) => shiftHours(COMPETITION_STARTS_AT, (day - 1) * HOURS_PER_DAY + habit.hour))
    .filter((declaredAt) => declaredAt.getTime() <= request.now.getTime())
    .map((declaredAt) => {
      const proof = planProof(request, habit.proof, memberId);
      return {
        row: {
          id: request.drawId(),
          taskId,
          memberId,
          declaredAt,
          proofKey: proof?.objectKey ?? null,
          isProofAdminsOnly: habit.proof?.isAdminsOnly ?? false,
          ...planRefusal(request, habit.refusal, declaredAt),
        },
        proof,
      };
    });
}

function planClosedTasks(request: SeedMonthRequest) {
  const votedBefore = selectEarliest(request.now, COMPETITION_STARTS_AT);
  return Object.entries(CLOSED_TASKS).map(([name, task]) => {
    const submittedAt = shiftHours(votedBefore, -task.daysBeforeTheMonth * HOURS_PER_DAY);
    const planned = planTask(request, task, submittedAt);
    const successes = HABITS.filter((habit) => habit.task === name).flatMap((habit) =>
      planHabit(request, habit, planned.row.id),
    );
    return { ...planned, name, successes };
  });
}

// @FollowsBlueprint test-fixtures-object-mother
export function planSeedMonth(request: SeedMonthRequest): SeedMonth {
  const closedTasks = planClosedTasks(request);
  const tasks = [...closedTasks, ...planOpenTasks(request)];
  const successes = closedTasks.flatMap((task) => task.successes);
  const taskIdByName = new Map(closedTasks.map(({ name, row }) => [name, row.id]));
  const boards = planSeedBoards({
    proposedBefore: selectEarliest(request.now, COMPETITION_ENDS_AT),
    drawId: request.drawId,
    getMemberId: (pseudo) => getMemberId(request, pseudo),
    getTaskId: (name) => getSeededId(taskIdByName, name),
  });
  return {
    ...boards,
    tasks: tasks.map(({ row }) => row),
    votes: tasks.flatMap(({ votes }) => votes),
    successes: successes.map(({ row }) => row),
    photos: successes.flatMap(({ proof }) => (proof === null ? [] : [proof])),
  };
}
