import { type CalendarDay, selectNextDay } from '@domain/paris-calendar.core';
import {
  compareInFrenchOrder,
  groupSuccesses,
  type ScoredSuccess,
  type SuccessGroup,
  sumPoints,
} from './scored-success.core';

interface Candidate {
  readonly holder: { readonly id: string; readonly name: string };
  readonly value: number;
}

interface DayCandidate extends Candidate {
  readonly day: CalendarDay;
}

type CountedRecordKind =
  | 'most-done-task'
  | 'rarest-task'
  | 'best-ratio-task'
  | 'longest-streak'
  | 'most-varied-member';

interface CountedRecord extends Candidate {
  readonly kind: CountedRecordKind;
  readonly sharedWith: number;
}

interface BiggestDayRecord extends DayCandidate {
  readonly kind: 'biggest-day';
  readonly sharedWith: number;
}

export type StandingsRecord = CountedRecord | BiggestDayRecord;

function countDistinct(values: readonly string[]): number {
  return new Set(values).size;
}

function buildTaskCandidates(
  groups: readonly SuccessGroup[],
  measure: (group: SuccessGroup) => number,
): readonly Candidate[] {
  return groups.map((group) => {
    const { id, title } = group[0].task;
    return { holder: { id, name: title }, value: measure(group) };
  });
}

function buildMemberCandidates(
  groups: readonly SuccessGroup[],
  measure: (group: SuccessGroup) => number,
): readonly Candidate[] {
  return groups.map((group) => {
    const { id, pseudo } = group[0].member;
    return { holder: { id, name: pseudo }, value: measure(group) };
  });
}

function measureRatio(group: SuccessGroup): number {
  return group[0].points / countDistinct(group.map((success) => success.member.id));
}

function countStreakFrom(day: CalendarDay, daysWithSuccess: ReadonlySet<CalendarDay>): number {
  if (!daysWithSuccess.has(day)) return 0;
  return countStreakFrom(selectNextDay(day), daysWithSuccess) + 1;
}

function measureLongestStreak(group: SuccessGroup): number {
  const daysWithSuccess = new Set(group.map((success) => success.day));
  return Math.max(...[...daysWithSuccess].map((day) => countStreakFrom(day, daysWithSuccess)));
}

function listDayCandidates(group: SuccessGroup): readonly DayCandidate[] {
  const { id, pseudo } = group[0].member;
  return groupSuccesses(group, (success) => success.day).map((successesOfDay) => ({
    holder: { id, name: pseudo },
    value: sumPoints(successesOfDay),
    day: successesOfDay[0].day,
  }));
}

function listValues(candidates: readonly Candidate[]): readonly number[] {
  return candidates.map((candidate) => candidate.value);
}

function nameHolder<AnyCandidate extends Candidate>(
  candidates: readonly AnyCandidate[],
  recordValue: number,
): readonly (AnyCandidate & { readonly sharedWith: number })[] {
  const tied = candidates.filter((candidate) => candidate.value === recordValue);
  const sharedWith = countDistinct(tied.map((candidate) => candidate.holder.id)) - 1;
  return tied
    .toSorted(
      (left, right) =>
        compareInFrenchOrder(left.holder.name, right.holder.name) ||
        left.holder.id.localeCompare(right.holder.id),
    )
    .slice(0, 1)
    .map((candidate) => ({ ...candidate, sharedWith }));
}

function buildCountedRecord(
  kind: CountedRecordKind,
  candidates: readonly Candidate[],
  selectRecordValue: (...values: readonly number[]) => number,
): readonly CountedRecord[] {
  return nameHolder(candidates, selectRecordValue(...listValues(candidates))).map((record) => ({
    kind,
    ...record,
  }));
}

function buildBiggestDayRecord(memberGroups: readonly SuccessGroup[]): readonly BiggestDayRecord[] {
  const candidates = memberGroups
    .flatMap(listDayCandidates)
    .toSorted((left, right) => left.day.localeCompare(right.day));
  return nameHolder(candidates, Math.max(...listValues(candidates))).map((record) => ({
    kind: 'biggest-day',
    ...record,
  }));
}

// @FollowsBlueprint core-decision
export function selectRecords(successes: readonly ScoredSuccess[]): readonly StandingsRecord[] {
  const taskGroups = groupSuccesses(successes, (success) => success.task.id);
  const memberGroups = groupSuccesses(successes, (success) => success.member.id);
  const timesDone = buildTaskCandidates(taskGroups, (group) => group.length);
  const ratios = buildTaskCandidates(taskGroups, measureRatio);
  const streaks = buildMemberCandidates(memberGroups, measureLongestStreak);
  const varieties = buildMemberCandidates(memberGroups, (group) =>
    countDistinct(group.map((success) => success.task.id)),
  );
  return [
    ...buildCountedRecord('most-done-task', timesDone, Math.max),
    ...buildCountedRecord('rarest-task', timesDone, Math.min),
    ...buildCountedRecord('best-ratio-task', ratios, Math.max),
    ...buildCountedRecord('longest-streak', streaks, Math.max),
    ...buildCountedRecord('most-varied-member', varieties, Math.max),
    ...buildBiggestDayRecord(memberGroups),
  ];
}
