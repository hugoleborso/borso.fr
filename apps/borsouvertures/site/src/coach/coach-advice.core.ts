import type { CalendarDay } from '@domain/calendar-day.core';
import { countMissingPoints, type DailyGoal } from '@/ratings/daily-goal.core';
import type { RatingGapVerdict } from '@/ratings/rating-gap.core';
import type { WeakSkill } from '@/ratings/training-rating.core';
import type { Skill } from '@/training/training-card.types';
import type { ClockSignal } from './clock.core';
import {
  type CoachAdviceKey,
  type CoachAdviceKind,
  type CoachMood,
  MOOD_BY_ADVICE,
  WORDINGS_BY_ADVICE,
} from './coach-wording.core';
import { selectForDay } from './day-rotation.core';

const EVENING_STARTS_AT = 18;
const DAYS_AWAY_THAT_COUNT = 3;

export type CoachAction = { kind: 'skill'; skill: Skill } | { kind: 'games' } | { kind: 'none' };

export interface OpeningGapReading {
  verdict: RatingGapVerdict;
  openingName: string;
  gap: number;
}

export interface CoachSituation {
  today: CalendarDay;
  localHour: number;
  daysSinceLastAnswer: number | null;
  streakDays: number;
  goal: DailyGoal;
  waitingBlunders: number;
  hasReplayedBlunderToday: boolean;
  gap: OpeningGapReading | null;
  clockSignal: ClockSignal | null;
  weakSkill: WeakSkill | null;
  nextMissionSkill: Skill | null;
}

export interface CoachAdvice {
  kind: CoachAdviceKind;
  mood: CoachMood;
  textKey: CoachAdviceKey;
  values: Record<string, string | number>;
  action: CoachAction;
}

interface AdviceChoice {
  kind: CoachAdviceKind;
  values: Record<string, string | number>;
  action: CoachAction;
}

const NO_ACTION: CoachAction = { kind: 'none' };
const OPEN_GAMES: CoachAction = { kind: 'games' };

const ACTION_BY_GAP = {
  'training-ahead': OPEN_GAMES,
  'games-ahead': { kind: 'skill', skill: 'openings' },
  'both-high': NO_ACTION,
  'gap-closed': NO_ACTION,
} as const satisfies Record<Exclude<RatingGapVerdict, 'balanced'>, CoachAction>;

const ACTION_BY_CLOCK_SIGNAL = {
  'timeouts-in-good-positions': OPEN_GAMES,
  'many-timeouts': { kind: 'skill', skill: 'tactics' },
  'hasty-blunders': { kind: 'skill', skill: 'reflex' },
  'slow-start': { kind: 'skill', skill: 'openings' },
} as const satisfies Record<ClockSignal['kind'], CoachAction>;

function buildSkillAction(skill: Skill | null): CoachAction {
  return skill === null ? NO_ACTION : { kind: 'skill', skill };
}

function adviseOnFlame(situation: CoachSituation): AdviceChoice | null {
  const isAtRisk =
    situation.streakDays > 0 &&
    !situation.goal.isReached &&
    situation.localHour >= EVENING_STARTS_AT;
  if (!isAtRisk) return null;
  return {
    kind: 'flame-at-risk',
    values: { count: countMissingPoints(situation.goal), days: situation.streakDays },
    action: buildSkillAction(situation.nextMissionSkill),
  };
}

function adviseOnBlunders(situation: CoachSituation): AdviceChoice | null {
  if (situation.waitingBlunders === 0 || situation.hasReplayedBlunderToday) return null;
  return {
    kind: 'blunders-waiting',
    values: { count: situation.waitingBlunders },
    action: { kind: 'skill', skill: 'blunders' },
  };
}

function celebrateGoal(situation: CoachSituation): AdviceChoice | null {
  if (!situation.goal.isReached) return null;
  return {
    kind: 'goal-reached',
    values: { points: situation.goal.points, count: situation.streakDays },
    action: NO_ACTION,
  };
}

function adviseOnGap(gap: OpeningGapReading | null): AdviceChoice | null {
  if (gap === null || gap.verdict === 'balanced') return null;
  return {
    kind: gap.verdict,
    values: { opening: gap.openingName, gap: Math.abs(gap.gap) },
    action: ACTION_BY_GAP[gap.verdict],
  };
}

function adviseOnClock(signal: ClockSignal | null): AdviceChoice | null {
  if (signal === null) return null;
  return {
    kind: signal.kind,
    values: { figure: signal.figure, total: signal.total },
    action: ACTION_BY_CLOCK_SIGNAL[signal.kind],
  };
}

function adviseOnWeakSkill(weakSkill: WeakSkill | null): AdviceChoice | null {
  if (weakSkill === null) return null;
  return {
    kind: 'weak-skill',
    values: { skill: weakSkill.skill, gap: weakSkill.pointsBelow },
    action: { kind: 'skill', skill: weakSkill.skill },
  };
}

function selectInsight(situation: CoachSituation): AdviceChoice | null {
  const insights = [
    adviseOnGap(situation.gap),
    adviseOnClock(situation.clockSignal),
    adviseOnWeakSkill(situation.weakSkill),
  ].filter((insight) => insight !== null);
  return insights.length === 0 ? null : selectForDay(insights, situation.today);
}

function greet(situation: CoachSituation): AdviceChoice {
  const action = buildSkillAction(situation.nextMissionSkill);
  if (situation.daysSinceLastAnswer === null) return { kind: 'welcome', values: {}, action };
  if (situation.daysSinceLastAnswer >= DAYS_AWAY_THAT_COUNT) {
    return { kind: 'comeback', values: { count: situation.daysSinceLastAnswer }, action };
  }
  return { kind: 'greeting', values: {}, action };
}

// @FollowsBlueprint core-decision
export function composeCoachAdvice(situation: CoachSituation): CoachAdvice {
  const choice =
    adviseOnFlame(situation) ??
    adviseOnBlunders(situation) ??
    celebrateGoal(situation) ??
    selectInsight(situation) ??
    greet(situation);
  return {
    ...choice,
    mood: MOOD_BY_ADVICE[choice.kind],
    textKey: selectForDay<CoachAdviceKey>(WORDINGS_BY_ADVICE[choice.kind], situation.today),
  };
}
