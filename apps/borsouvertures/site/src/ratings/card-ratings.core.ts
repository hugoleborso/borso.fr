import type { CardId, ReviewEvent } from '@domain/review-event.core';
import type { Skill } from '@/training/training-card.types';
import { findSessionSkill, SKILLS } from './card-skill.core';

export type CardRatings = ReadonlyMap<CardId, number>;
export type CardRatingsBySkill = ReadonlyMap<Skill, CardRatings>;

export function listAnsweredSkills(events: readonly Pick<ReviewEvent, 'cardId'>[]): Skill[] {
  const answered = new Set(events.map((event) => findSessionSkill(event.cardId)));
  return SKILLS.filter((skill) => answered.has(skill));
}

export function listSkillsToRate(
  events: readonly Pick<ReviewEvent, 'cardId'>[],
  askedSkill: Skill,
): Skill[] {
  const answered = listAnsweredSkills(events);
  return SKILLS.filter((skill) => skill === askedSkill || answered.includes(skill));
}

// @FollowsBlueprint core-projection
export function mergeCardRatings(ratingsBySkill: CardRatingsBySkill): CardRatings {
  return new Map([...ratingsBySkill.values()].flatMap((ratings) => [...ratings]));
}

const SKILLS_RATED_BY_THE_LOG: ReadonlySet<Skill> = new Set(['blunders']);

export function listSkillsToLoad(
  skills: readonly Skill[],
  ratingsBySkill: CardRatingsBySkill,
): Skill[] {
  return skills.filter(
    (skill) => !SKILLS_RATED_BY_THE_LOG.has(skill) && !ratingsBySkill.has(skill),
  );
}
