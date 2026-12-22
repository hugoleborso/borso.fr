import { type CalendarDay, countDaysBetween, deriveCalendarDay } from '@domain/calendar-day.core';
import type { CardId, ReviewEvent } from '@domain/review-event.core';
import { findCardSkill, findSessionSkill, SKILLS } from '@/ratings/card-skill.core';
import { measureSkillWeaknesses, projectSkillRatings } from '@/ratings/training-rating.core';
import type { CardState } from '@/review/scheduler.core';
import type { FoundOnReturn } from '@/state/persistedState.utils';
import type { Skill } from '@/training/training-card.types';
import { selectSeveralForDay } from './day-rotation.core';

export const MISSIONS_PER_DAY = 3;

export const MISSION_CARDS_BY_SKILL = {
  blunders: 3,
  tactics: 5,
  endgames: 5,
  strategy: 5,
  reflex: 5,
  patterns: 6,
  openings: 8,
  words: 8,
  vision: 10,
} as const satisfies Record<Skill, number>;

const ROTATING_CHOICES_BEYOND_NEED = 2;
const LONGEST_NEGLECT_DAYS = 14;
const RATING_POINTS_PER_NEGLECTED_DAY = 10;

export interface BlunderCard {
  cardId: CardId;
  foundOn: CalendarDay;
}

export interface MissionInput {
  events: readonly ReviewEvent[];
  foundOnReturn: FoundOnReturn | null;
  statesBeforeToday: ReadonlyMap<CardId, CardState>;
  ratingByCardId: ReadonlyMap<CardId, number>;
  blunderCards: readonly BlunderCard[];
  availableSkills: readonly Skill[];
  today: CalendarDay;
  utcOffsetMinutes: number;
  now: Date;
}

export interface Mission {
  skill: Skill;
  targetCount: number;
  doneCount: number;
  isDone: boolean;
}

export function selectEventsBefore(
  events: readonly ReviewEvent[],
  today: CalendarDay,
): ReviewEvent[] {
  return events.filter((event) => event.calendarDay < today);
}

function isDueToday(state: CardState, today: CalendarDay, utcOffsetMinutes: number): boolean {
  return deriveCalendarDay(new Date(state.dueAt), utcOffsetMinutes) <= today;
}

export function countWaitingBlunders(input: MissionInput): number {
  return input.blunderCards.filter((card) => {
    const state = input.statesBeforeToday.get(card.cardId);
    const isWaiting = state === undefined || isDueToday(state, input.today, input.utcOffsetMinutes);
    return card.foundOn < input.today && isWaiting;
  }).length;
}

function findSkillWithMostDueCards(input: MissionInput, skills: readonly Skill[]): Skill | null {
  const skillsWithKnownCards = new Set(
    [...input.ratingByCardId.keys()].map((cardId) => findSessionSkill(cardId)),
  );
  const isRetired = (cardId: CardId) =>
    skillsWithKnownCards.has(findSessionSkill(cardId)) && !input.ratingByCardId.has(cardId);
  const dueSkills = [...input.statesBeforeToday.values()]
    .filter((state) => isDueToday(state, input.today, input.utcOffsetMinutes))
    .filter((state) => !isRetired(state.cardId))
    .map((state) => findSessionSkill(state.cardId));
  const [mostDue] = skills
    .map((skill) => ({ skill, count: dueSkills.filter((dueSkill) => dueSkill === skill).length }))
    .filter((due) => due.count > 0)
    .toSorted((left, right) => right.count - left.count);
  return mostDue?.skill ?? null;
}

function countNeglectedDays(
  pastEvents: readonly ReviewEvent[],
  skill: Skill,
  today: CalendarDay,
): number {
  const days = pastEvents
    .filter((event) => findCardSkill(event.cardId) === skill)
    .map((event) => countDaysBetween(event.calendarDay, today));
  return Math.min(LONGEST_NEGLECT_DAYS, ...days);
}

function listSkillsByNeed(input: MissionInput, skills: readonly Skill[]): Skill[] {
  const pastEvents = selectEventsBefore(input.events, input.today);
  const weaknesses = measureSkillWeaknesses(
    projectSkillRatings(pastEvents, input.ratingByCardId, input.now),
  );
  return skills
    .map((skill) => ({
      skill,
      need:
        countNeglectedDays(pastEvents, skill, input.today) * RATING_POINTS_PER_NEGLECTED_DAY +
        (weaknesses.get(skill) ?? 0),
    }))
    .toSorted((left, right) => right.need - left.need)
    .map((ranked) => ranked.skill);
}

export function selectMissionSkills(input: MissionInput): Skill[] {
  const hasBlunderMission =
    input.availableSkills.includes('blunders') &&
    countWaitingBlunders(input) >= MISSION_CARDS_BY_SKILL.blunders;
  const otherSkills = SKILLS.filter(
    (skill) => skill !== 'blunders' && input.availableSkills.includes(skill),
  );
  const mostDue = findSkillWithMostDueCards(input, otherSkills);
  const blunderMission: Skill | null = hasBlunderMission ? 'blunders' : null;
  const first = [blunderMission, mostDue].filter((skill) => skill !== null);
  const openPlaces = MISSIONS_PER_DAY - first.length;
  const mostNeeded = listSkillsByNeed(
    input,
    otherSkills.filter((skill) => skill !== mostDue),
  ).slice(0, openPlaces + ROTATING_CHOICES_BEYOND_NEED);
  return [...first, ...selectSeveralForDay(mostNeeded, openPlaces, input.today)];
}

function countCardsRecalledToday(input: MissionInput, skill: Skill): number {
  const recalledToday = input.events
    .filter((event) => event.calendarDay === input.today && event.outcome === 'recalled')
    .map((event) => event.cardId);
  const cardIds = new Set(recalledToday);
  if (input.foundOnReturn?.day === input.today) {
    for (const cardId of input.foundOnReturn.cardIds) cardIds.add(cardId);
  }
  return [...cardIds].filter((cardId) => findCardSkill(cardId) === skill).length;
}

// @FollowsBlueprint core-projection
export function projectMissions(input: MissionInput): Mission[] {
  return selectMissionSkills(input).map((skill) => {
    const targetCount = MISSION_CARDS_BY_SKILL[skill];
    const doneCount = Math.min(targetCount, countCardsRecalledToday(input, skill));
    return { skill, targetCount, doneCount, isDone: doneCount === targetCount };
  });
}

export function findNextMission(missions: readonly Mission[]): Mission | null {
  return missions.find((mission) => !mission.isDone) ?? null;
}
