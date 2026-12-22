import type { CalendarDay } from '@domain/calendar-day.core';
import { type DailyGoal, readDailyGoal } from '@/ratings/daily-goal.core';
import { type LevelNameKey, projectLevel } from '@/ratings/level.core';
import type { PointsProjection } from '@/ratings/points.core';
import { countGoalDays } from '@/review/streak.core';
import type { Skill } from '@/training/training-card.types';
import type { Mission } from './mission.core';

export interface ProgressSnapshot {
  level: number;
  levelNameKey: LevelNameKey;
  goal: DailyGoal;
  streakDays: number;
  bestEarlierDayPoints: number;
  missions: readonly Mission[];
}

export type Celebration =
  | { kind: 'level-gained'; level: number; levelNameKey: LevelNameKey }
  | { kind: 'goal-reached'; points: number; streakDays: number }
  | { kind: 'all-missions-done' }
  | { kind: 'personal-best'; points: number }
  | { kind: 'mission-done'; skill: Skill };

export type BurstKind = 'none' | 'sparks' | 'confetti';

export const TITLE_KEY_BY_CELEBRATION = {
  'level-gained': 'coach.celebration.level-gained',
  'goal-reached': 'coach.celebration.goal-reached',
  'all-missions-done': 'coach.celebration.all-missions-done',
  'personal-best': 'coach.celebration.personal-best',
  'mission-done': 'coach.celebration.mission-done',
} as const satisfies Record<Celebration['kind'], string>;

export const BURST_BY_CELEBRATION = {
  'level-gained': 'confetti',
  'goal-reached': 'sparks',
  'all-missions-done': 'sparks',
  'personal-best': 'none',
  'mission-done': 'none',
} as const satisfies Record<Celebration['kind'], BurstKind>;

export function readCelebrationValues(celebration: Celebration): Record<string, string | number> {
  if (celebration.kind !== 'goal-reached') return { ...celebration };
  return { points: celebration.points, count: celebration.streakDays };
}

// @FollowsBlueprint core-projection
export function projectProgressSnapshot(
  projection: PointsProjection,
  missions: readonly Mission[],
  today: CalendarDay,
): ProgressSnapshot {
  const level = projectLevel(projection.total);
  const earlierPoints = [...projection.pointsByDay]
    .filter(([day]) => day < today)
    .map(([, points]) => points);
  return {
    level: level.level,
    levelNameKey: level.nameKey,
    goal: readDailyGoal(projection, today),
    streakDays: countGoalDays(projection, today),
    bestEarlierDayPoints: Math.max(0, ...earlierPoints),
    missions,
  };
}

function hasEveryMissionDone(snapshot: ProgressSnapshot): boolean {
  return snapshot.missions.every((mission) => mission.isDone);
}

function hasBeatenBestDay(snapshot: ProgressSnapshot): boolean {
  return snapshot.bestEarlierDayPoints > 0 && snapshot.goal.points > snapshot.bestEarlierDayPoints;
}

export function listMissionsJustDone(before: ProgressSnapshot, after: ProgressSnapshot): Mission[] {
  const doneBefore = new Set(
    before.missions.filter((mission) => mission.isDone).map((mission) => mission.skill),
  );
  return after.missions.filter((mission) => mission.isDone && !doneBefore.has(mission.skill));
}

export function selectCelebration(
  before: ProgressSnapshot,
  after: ProgressSnapshot,
): Celebration | null {
  if (after.level > before.level) {
    return { kind: 'level-gained', level: after.level, levelNameKey: after.levelNameKey };
  }
  if (after.goal.isReached && !before.goal.isReached) {
    return { kind: 'goal-reached', points: after.goal.points, streakDays: after.streakDays };
  }
  const [missionJustDone] = listMissionsJustDone(before, after);
  if (missionJustDone !== undefined && hasEveryMissionDone(after))
    return { kind: 'all-missions-done' };
  if (hasBeatenBestDay(after) && !hasBeatenBestDay(before)) {
    return { kind: 'personal-best', points: after.goal.points };
  }
  return missionJustDone === undefined
    ? null
    : { kind: 'mission-done', skill: missionJustDone.skill };
}

export function selectSummaryCelebration(
  before: ProgressSnapshot,
  after: ProgressSnapshot,
): Celebration | null {
  const goalSaidDuringTheSession = { ...before.goal, isReached: after.goal.isReached };
  return selectCelebration({ ...before, goal: goalSaidDuringTheSession }, after);
}
