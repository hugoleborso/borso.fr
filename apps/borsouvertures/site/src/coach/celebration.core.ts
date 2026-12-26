import type { CalendarDay } from '@domain/calendar-day.core';
import { type DailyGoal, type PickedGoal, readDailyGoal } from '@/ratings/daily-goal.core';
import { type LevelNameKey, projectLevel } from '@/ratings/level.core';
import type { PointsProjection } from '@/ratings/points.core';
import { countGoalDays } from '@/review/streak.core';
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
  | { kind: 'all-missions-done' }
  | { kind: 'personal-best'; points: number }
  | { kind: 'mission-done'; count: number };

export type BurstKind = 'none' | 'sparks' | 'confetti';

export const TITLE_KEY_BY_CELEBRATION = {
  'level-gained': 'coach.celebration.level-gained',
  'all-missions-done': 'coach.celebration.all-missions-done',
  'personal-best': 'coach.celebration.personal-best',
  'mission-done': 'coach.celebration.mission-done',
} as const satisfies Record<Celebration['kind'], string>;

export const BURST_BY_CELEBRATION = {
  'level-gained': 'confetti',
  'all-missions-done': 'sparks',
  'personal-best': 'none',
  'mission-done': 'none',
} as const satisfies Record<Celebration['kind'], BurstKind>;

// @FollowsBlueprint core-projection
export function projectProgressSnapshot(
  projection: PointsProjection,
  missions: readonly Mission[],
  pickedGoals: readonly PickedGoal[],
  today: CalendarDay,
): ProgressSnapshot {
  const level = projectLevel(projection.total);
  const earlierPoints = [...projection.pointsByDay]
    .filter(([day]) => day < today)
    .map(([, points]) => points);
  return {
    level: level.level,
    levelNameKey: level.nameKey,
    goal: readDailyGoal(projection, pickedGoals, today),
    streakDays: countGoalDays(projection, pickedGoals, today),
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

function celebrateLevel(before: ProgressSnapshot, after: ProgressSnapshot): Celebration[] {
  if (after.level <= before.level) return [];
  return [{ kind: 'level-gained', level: after.level, levelNameKey: after.levelNameKey }];
}

function celebrateMissions(before: ProgressSnapshot, after: ProgressSnapshot): Celebration[] {
  const count = listMissionsJustDone(before, after).length;
  if (count === 0) return [];
  return [
    hasEveryMissionDone(after) ? { kind: 'all-missions-done' } : { kind: 'mission-done', count },
  ];
}

function celebrateBestDay(before: ProgressSnapshot, after: ProgressSnapshot): Celebration[] {
  if (hasBeatenBestDay(before) || !hasBeatenBestDay(after)) return [];
  return [{ kind: 'personal-best', points: after.goal.points }];
}

export function listSummaryCelebrations(
  before: ProgressSnapshot,
  after: ProgressSnapshot,
): Celebration[] {
  return [
    ...celebrateLevel(before, after),
    ...celebrateMissions(before, after),
    ...celebrateBestDay(before, after),
  ];
}
